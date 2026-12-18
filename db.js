const { Pool } = require("pg");
const pool = new Pool({
  host: "task-db",
  port: 5432,
  user: "taskuser",
  database: "taskdb",
  password: process.env.POSTGRES_PASSWORD,
  max: 5,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000,
});

module.exports = pool;
