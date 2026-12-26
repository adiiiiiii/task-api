const pool = require("../db");

const findAll = async () => {
  const result = await pool.query("SELECT * FROM tasks ORDER BY id");
  return result.rows;
};

const findById = async (taskId, connection = pool) => {
  const result = await connection.query("SELECT * FROM tasks WHERE id=$1", [
    taskId,
  ]);
  return result.rows[0] ?? null;
};

const create = async (title, connection = pool) => {
  const result = await connection.query(
    "INSERT INTO tasks (title) VALUES ($1) RETURNING *",
    [title],
  );
  return result.rows[0];
};

const update = async (taskId, changes, connection = pool) => {
  const updates = [];
  const values = [];

  if (changes.title !== undefined) {
    values.push(changes.title);
    updates.push(`title = $${values.length}`);
  }

  if (changes.completed !== undefined) {
    values.push(changes.completed);
    updates.push(`completed = $${values.length}`);
  }
  if (updates.length === 0) {
    throw new Error("No valid fields to update");
  }

  values.push(taskId);
  const query = `UPDATE tasks SET ${updates.join(", ")} WHERE id=$${values.length} RETURNING *`;
  const result = await connection.query(query, values);
  return result.rows[0] ?? null;
};

const remove = async (taskId) => {
  const result = await pool.query("DELETE FROM tasks WHERE id = $1", [taskId]);
  return result.rowCount === 0 ? false : true;
};

const countIncomplete = async (connection = pool) => {
  const result = await connection.query(
    "SELECT COUNT(*) FROM tasks WHERE completed=false",
  );
  const incompleteTaskCount = Number(result.rows[0].count);
  return incompleteTaskCount;
};

const findByIdForUpdate = async (taskId, connection) => {
  const result = await connection.query(
    "SELECT * FROM tasks WHERE id = $1 FOR UPDATE;",
    [taskId],
  );

  return result.rows[0] ?? null;
};

module.exports = {
  findAll,
  findById,
  create,
  update,
  remove,
  countIncomplete,
  findByIdForUpdate,
};
