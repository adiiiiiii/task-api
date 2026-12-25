const express = require("express");
const {
  getAllTasks,
  getTaskById,
  createTask,
  updateTask,
  deleteTask,
} = require("../controllers/task.controller");
const {
  validateTaskId,
  validateCreateTask,
  validateUpdateTask,
} = require("../middleware/validate");

const appRouter = express.Router();

appRouter.get("/", getAllTasks);

appRouter.get("/:id", validateTaskId, getTaskById);

appRouter.post("/", validateCreateTask, createTask);

appRouter.patch("/:id", validateTaskId, validateUpdateTask, updateTask);

appRouter.delete("/:id", validateTaskId, deleteTask);

module.exports = appRouter;
