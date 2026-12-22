const { RETRYABLE_CODES } = require("../db/transaction");
const {
  findAll,
  findById,
  remove,
} = require("../repositories/task.repository");

const {
  createTask: createTaskService,
  updateTask: updateTaskService,
} = require("../services/task.service");

const getAllTasks = async (req, res) => {
  try {
    const tasks = await findAll();
    res.status(200).json(tasks);
  } catch (error) {
    console.error(error.message);
    res.status(500).json({
      message: "Internal server error!",
    });
  }
};

const getTaskById = async (req, res) => {
  try {
    const { id } = req.params;
    const taskId = Number(id);

    if (!Number.isInteger(taskId) || taskId <= 0 || taskId > 2147483647) {
      return res.status(400).json({
        message: "Invalid Task id!",
      });
    }

    const task = await findById(taskId);
    if (task === null) {
      return res.status(404).json({
        message: "Task not found!",
      });
    }
    return res.status(200).json({
      task,
    });
  } catch (error) {
    console.error(error.message);
    return res.status(500).json({ message: "Internal server error" });
  }
};

const createTask = async (req, res) => {
  try {
    const { title } = req.body ?? {};
    if (typeof title !== "string") {
      return res.status(400).json({
        message: "Invalid title!",
      });
    }

    const trimmedTitle = title.trim();
    if (trimmedTitle === "" || trimmedTitle.length > 255) {
      return res.status(400).json({
        message: "Invalid title!",
      });
    }
    const createdTask = await createTaskService(trimmedTitle);
    return res.status(201).json(createdTask);
  } catch (error) {
    if (error.code === "TASK_LIMIT_REACHED") {
      console.info("POST /tasks: task limit reached");
      return res
        .status(409)
        .json({ code: error.code, message: "Incomplete task limit reached" });
    }
    if (RETRYABLE_CODES.has(error.code)) {
      console.warn("Service busy, please try again");
      return res.status(503).json({ message: "Retry failed" });
    }
    console.error("Something is broken; alert on this", error);
    return res.status(500).json({ message: "Internal server error" });
  }
};

const updateTask = async (req, res) => {
  try {
    const { id } = req.params;
    const taskId = Number(id);

    if (!Number.isInteger(taskId) || taskId <= 0 || taskId > 2147483647) {
      return res.status(400).json({
        message: "Invalid task id",
      });
    }
    const { title, completed } = req.body ?? {};

    const changes = {};

    if (title !== undefined) {
      if (typeof title !== "string") {
        return res.status(400).json({
          message: "Invalid title!",
        });
      }

      const trimmedTitle = title.trim();
      if (trimmedTitle === "" || trimmedTitle.length > 255) {
        return res.status(400).json({
          message: "Invalid title!",
        });
      }
      changes.title = trimmedTitle;
    }

    if (completed !== undefined) {
      if (typeof completed !== "boolean") {
        return res.status(400).json({
          message: "Invalid status!",
        });
      }
      changes.completed = completed;
    }

    if (Object.keys(changes).length === 0) {
      return res.status(400).json({
        message: "nothing to be updated!",
      });
    }
    const updatedTask = await updateTaskService(taskId, changes);

    return res.status(200).json(updatedTask);
  } catch (error) {
    if (error.code === "TASK_NOT_FOUND") {
      console.error("Task not found");
      return res.status(404).json({
        code: error.code,
        message: "Task not found!",
      });
    }

    if (error.code === "TASK_LIMIT_REACHED") {
      console.info("PATCH /tasks: task limit reached");
      return res
        .status(409)
        .json({ code: error.code, message: "Incomplete task limit reached" });
    }
    if (RETRYABLE_CODES.has(error.code)) {
      console.warn("Service busy, please try again");
      return res.status(503).json({ message: "Retry failed" });
    }
    console.error("Something is broken; alert on this", error);
    return res.status(500).json({ message: "Internal server error" });
  }
};

const deleteTask = async (req, res) => {
  try {
    const { id } = req.params ?? {};
    const taskId = Number(id);
    if (!Number.isInteger(taskId) || taskId <= 0 || taskId > 2147483647) {
      return res.status(400).json({ message: "Invalid task id!" });
    }

    const isTaskDeleted = await remove(taskId);

    if (!isTaskDeleted) {
      return res.status(404).json({
        message: "Task not found!",
      });
    }

    return res.status(204).end();
  } catch (error) {
    console.error(error.message);
    res.status(500).json({ message: "Internal server error" });
  }
};
module.exports = {
  getAllTasks,
  getTaskById,
  createTask,
  updateTask,
  deleteTask,
};
