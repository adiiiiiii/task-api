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
  const { taskId } = req.validated;

  const task = await findById(taskId);
  if (task === null) {
    return res.status(404).json({
      message: "Task not found!",
    });
  }
  return res.status(200).json(task);
};

const createTask = async (req, res) => {
  const { trimmedTitle } = req.validated;
  const createdTask = await createTaskService(trimmedTitle);
  return res.status(201).json(createdTask);
};

const updateTask = async (req, res) => {
  const { taskId, changes } = req.validated;

  const updatedTask = await updateTaskService(taskId, changes);

  return res.status(200).json(updatedTask);
};

const deleteTask = async (req, res) => {
  const { taskId } = req.validated;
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
