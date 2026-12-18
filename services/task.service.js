const pool = require("../db");
const {
  countIncomplete,
  create,
  update,
  findByIdForUpdate,
} = require("../repositories/task.repository");

const MAX_INCOMPLETE_TASK = 10;
const INCOMPLETE_TASK_LIMIT_LOCK = 1001;

const createTask = async (title) => {
  const client = await pool.connect();
  let destroyClient = false;

  try {
    await client.query("BEGIN;");
    await client.query("SELECT pg_advisory_xact_lock($1::bigint)", [
      INCOMPLETE_TASK_LIMIT_LOCK,
    ]);

    const incompleteTaskCount = await countIncomplete(client);
    if (incompleteTaskCount >= MAX_INCOMPLETE_TASK) {
      const error = new Error("Incomplete task limit reached");
      error.code = "TASK_LIMIT_REACHED";
      throw error;
    }
    const createdTask = await create(title, client);
    await client.query("COMMIT;");
    return createdTask;
  } catch (error) {
    try {
      await client.query("ROLLBACK;");
    } catch (rollbackError) {
      console.error("Transaction rollback failed:", rollbackError.message);
      destroyClient = true;
    }
    throw error;
  } finally {
    client.release(destroyClient);
  }
};

const updateTask = async (taskId, changes) => {
  const client = await pool.connect();
  let destroyClient = false;
  try {
    await client.query("BEGIN;");
    if (changes.completed === false) {
      await client.query("SELECT pg_advisory_xact_lock($1:: bigint)", [
        INCOMPLETE_TASK_LIMIT_LOCK,
      ]);
    }
    const existingTask = await findByIdForUpdate(taskId, client);
    if (existingTask === null) {
      const error = new Error("Task not found");
      error.code = "TASK_NOT_FOUND";
      throw error;
    }

    if (existingTask.completed !== false && changes.completed === false) {
      const incompleteTaskCount = await countIncomplete(client);
      if (incompleteTaskCount >= MAX_INCOMPLETE_TASK) {
        const error = new Error("Incomplete task limit reached");
        error.code = "TASK_LIMIT_REACHED";
        throw error;
      }
    }
    const updatedTask = await update(taskId, changes, client);
    await client.query("COMMIT;");
    return updatedTask;
  } catch (error) {
    try {
      await client.query("ROLLBACK;");
    } catch (rollbackError) {
      console.error("Transaction rollback failed:", rollbackError.message);
      destroyClient = true;
    }
    throw error;
  } finally {
    client.release(destroyClient);
  }
};

module.exports = { createTask, updateTask };
