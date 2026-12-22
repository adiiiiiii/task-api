const pool = require("../db");
const ALLOWED_LEVELS = new Set([
  "READ COMMITTED",
  "REPEATABLE READ",
  "SERIALIZABLE",
]);

const RETRYABLE_CODES = new Set(["40001", "40P01"]);
const BASE_DELAY_MS = 20;
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function withTransaction(
  fn,
  { isolationLevel = "READ COMMITTED", maxRetries = 3 } = {},
) {
  // ① Check the level once, before touching the database
  if (!ALLOWED_LEVELS.has(isolationLevel)) {
    throw new Error(`Invalid isolation level: ${isolationLevel}`);
  }

  // ② No end condition: we leave only by `return` (success) or `throw` (give up)
  for (let attempt = 0; ; attempt++) {
    const client = await pool.connect(); // ③ fresh client every attempt
    let destroyClient = false;

    try {
      await client.query(`BEGIN ISOLATION LEVEL ${isolationLevel}`);
      const result = await fn(client);
      await client.query("COMMIT");
      return result; // ④ success: finally still runs
    } catch (error) {
      try {
        await client.query("ROLLBACK");
      } catch (rollbackError) {
        console.error("Rollback failed:", rollbackError.message);
        destroyClient = true;
      }

      // ⑤ Not retryable, or out of attempts → give up with the ORIGINAL error
      if (!RETRYABLE_CODES.has(error.code) || attempt >= maxRetries) {
        throw error;
      }
      // Retryable with attempts left → don't throw; fall through to the sleep below
    } finally {
      client.release(destroyClient); // ⑥ exactly once per attempt
    }

    // ⑦ Only reached after a retryable failure; the client is already released
    const delay = BASE_DELAY_MS * 2 ** attempt + Math.random() * BASE_DELAY_MS;
    console.warn(
      `Retrying transaction (${attempt + 1}/${maxRetries}) in ${Math.round(delay)}ms`,
    );
    await sleep(delay);
  }
}

module.exports = { withTransaction, RETRYABLE_CODES };
