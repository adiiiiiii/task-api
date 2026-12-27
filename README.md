# Task API

A REST API for managing tasks, built with **Node.js, Express 5 and PostgreSQL**, running in Docker.

The interesting part is not the CRUD. It's keeping a business rule correct under concurrent requests:

> **No more than 10 incomplete tasks may exist at any time.**

Every request that can increase that count (creating a task, or reopening a completed one) checks the rule inside a `SERIALIZABLE` transaction, with automatic retries when PostgreSQL detects a conflict.

---

## Tech stack

| Layer          | Technology                            |
| -------------- | ------------------------------------- |
| Runtime        | Node.js 22                            |
| Framework      | Express 5                             |
| Database       | PostgreSQL 17 (`pg` connection pool)  |
| Reverse proxy  | Nginx                                 |
| Infrastructure | Docker, Docker Compose, Ubuntu Server |

## Architecture

```
client → Nginx (:8080) → Express (api:3000) → PostgreSQL (task-db:5432)
```

Only Nginx publishes a port, and only on `127.0.0.1`. Express and PostgreSQL are reachable only inside the Compose network.

Inside Express:

```
router → validation middleware → controller → service → repository → PostgreSQL
                                        ↓ (any error, or no route matched)
                                  error handler
```

| Layer                        | Responsibility                                                                           |
| ---------------------------- | ---------------------------------------------------------------------------------------- |
| `nginx/default.conf`         | Forward `/api/` to Express, add `X-Forwarded-*` headers, answer everything else with 404 |
| `routes/`                    | Map method + path to a validator chain and a controller                                  |
| `middleware/validate.js`     | Check and normalise input; store clean values on `req.validated`                         |
| `controllers/`               | Translate between HTTP and the service layer                                             |
| `services/`                  | Business rules and transactions                                                          |
| `repositories/`              | SQL only; return data, `null` or a boolean                                               |
| `db/transaction.js`          | `withTransaction()` helper with retries                                                  |
| `middleware/errorHandler.js` | One place that turns errors into HTTP responses                                          |

---

## Getting started

### Prerequisites

- Docker with the Compose plugin (`docker compose version`)

### Setup

```bash
# 1. Create your environment file and set a password
cp .env.db.example .env.db

# 2. Create the database volume (compose.yaml expects it to already exist)
docker volume create task-db-data

# 3. Install dependencies inside the Node container
docker compose run --rm api npm ci

# 4. Start Nginx, the API and the database
docker compose up -d
```

On the first start, PostgreSQL runs `db/init/001_create_tasks.sql` to create the `tasks` table. This happens only when the database volume is empty.

The API is available at `http://localhost:8080/api/tasks`, through Nginx. Port 8080 is bound to `127.0.0.1` only, so it is not reachable from other machines. Express has no published port, so it cannot be reached directly.

### Useful commands

```bash
docker compose ps                    # status (task-db should show "healthy")
docker compose logs -f api           # follow API logs
docker compose logs -f nginx         # follow Nginx access and error logs
docker compose exec task-db psql -U taskuser -d taskdb   # open psql
docker compose down                  # stop and remove containers (data is kept)
```

### Changing the Nginx config

Nginx reads `nginx/default.conf` only when it starts or reloads. `docker compose up -d` does not apply edits to this file, because `compose.yaml` itself has not changed.

```bash
docker compose exec nginx nginx -t          # test the config first
docker compose exec nginx nginx -s reload   # apply it without downtime
```

If the reload fails, Nginx keeps running with the previous config.

---

## API

Base URL: `http://localhost:8080/api/tasks`

| Method   | Path   | Body                                          | Success             | Possible errors            |
| -------- | ------ | --------------------------------------------- | ------------------- | -------------------------- |
| `GET`    | `/`    | —                                             | `200` list of tasks | `500`                      |
| `GET`    | `/:id` | —                                             | `200` task          | `400`, `404`               |
| `POST`   | `/`    | `{ "title": string }`                         | `201` created task  | `400`, `409`, `503`        |
| `PATCH`  | `/:id` | `{ "title"?: string, "completed"?: boolean }` | `200` updated task  | `400`, `404`, `409`, `503` |
| `DELETE` | `/:id` | —                                             | `204`               | `400`, `404`               |

### Validation rules

- `id`: an integer from 1 to 2,147,483,647 (PostgreSQL `INTEGER` range)
- `title`: a string, trimmed, 1–255 characters
- `completed`: a boolean
- `PATCH` must include at least one of `title` or `completed`

### Error responses

```json
{ "code": "TASK_LIMIT_REACHED", "message": "Incomplete task limit reached" }
```

| Status | When                                                                 |
| ------ | -------------------------------------------------------------------- |
| `400`  | Invalid input or malformed JSON                                      |
| `404`  | Task does not exist, or no route matches the URL                     |
| `409`  | The request would exceed 10 incomplete tasks                         |
| `503`  | The transaction still conflicted after all retries. Retry later      |
| `500`  | Unexpected server error. Internal details are logged, never returned |
| `502`  | Returned by Nginx when the API container is not reachable            |

### Examples

```bash
# Create a task
curl -X POST http://localhost:8080/api/tasks \
  -H "Content-Type: application/json" \
  -d '{"title":"Learn Docker Compose"}'

# Complete a task
curl -X PATCH http://localhost:8080/api/tasks/1 \
  -H "Content-Type: application/json" \
  -d '{"completed":true}'
```

---

## Reverse proxy notes

- `proxy_pass http://api:3000;` has **no trailing slash**, so Express receives the full original path (`/api/tasks`). With a trailing slash, Nginx would strip the `/api/` prefix and Express would receive `/tasks`.
- Nginx reaches Express by its Compose **service name**. `localhost` inside the Nginx container would mean the Nginx container itself.
- Nginx looks up `api` when it loads its config. If the `api` container is recreated with a new internal IP, reload Nginx to avoid 502 responses.
- `server_tokens off` hides the Nginx version, and Express's `X-Powered-By` header is disabled, so responses do not reveal software versions.

---

## Concurrency design

### The problem

A naive "count, then insert" lets two simultaneous requests both see 9 incomplete tasks, both insert, and end with 11. Reopening a completed task through `PATCH` has the same race.

### The solution

`db/transaction.js` exports `withTransaction(fn, { isolationLevel, maxRetries })`:

- runs `fn(client)` inside `BEGIN ISOLATION LEVEL …` / `COMMIT` on a dedicated pooled connection
- on serialization failure (`40001`) or deadlock (`40P01`), rolls back and retries the **whole** transaction with exponential backoff and jitter (up to 3 retries)
- rethrows any other error unchanged, so business errors like `TASK_LIMIT_REACHED` reach the error handler
- releases the connection exactly once per attempt, and destroys it if rollback fails

Both `createTask` and `updateTask` run at `SERIALIZABLE`. Every read that a decision depends on (the existing task, the incomplete count) happens inside the same transaction as the write.

### Verified behaviour

- 10 concurrent `POST`s starting at 9 incomplete tasks: exactly **1 × 201, 9 × 409, 0 × 500**. Logs show 9 retries, each resolved in one attempt.
- Concurrent `POST` + reopening `PATCH` at 9 incomplete tasks: one succeeds, one gets `409`; final count is 10.
- Renaming an incomplete task while at the limit succeeds (the count does not change).

### Trade-off

Under heavy contention on a single rule, `SERIALIZABLE` discards work: the 10-request test ran 19 transactions. An earlier version used a PostgreSQL advisory lock, which makes requests wait instead (tag `v1-advisory-lock`).

---

## Project history

| Tag                | Milestone                                                             |
| ------------------ | --------------------------------------------------------------------- |
| `v1-advisory-lock` | Task limit enforced on `POST` with a transaction-scoped advisory lock |
| `v2-serializable`  | `SERIALIZABLE` + retries; limit also enforced on `PATCH` reopen       |
| `v3-error-handler` | Centralised error handling                                            |
| `v4-validation`    | Validation middleware                                                 |
| `v5-compose`       | Docker Compose setup, database init script                            |
| `v6-nginx`         | Nginx reverse proxy in front of Express; JSON 404 for unknown routes  |

## Roadmap

- [x] Nginx reverse proxy
- [ ] Database migrations
- [ ] CI with GitHub Actions
- [ ] Deployment to AWS
- [ ] Zod schemas for validation
