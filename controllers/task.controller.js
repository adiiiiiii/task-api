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
  const tasks = await findAll();
  res.status(200).json(tasks);
};

const getTaskById = async (req, res) => {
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
};

const createTask = async (req, res) => {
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
};

const updateTask = async (req, res) => {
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
};

const deleteTask = async (req, res) => {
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
};
module.exports = {
  getAllTasks,
  getTaskById,
  createTask,
  updateTask,
  deleteTask,
};
