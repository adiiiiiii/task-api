const express = require("express");
const {
  getAllTasks,
  getTaskById,
  createTask,
  updateTask,
  deleteTask,
} = require("../controllers/task.controller");

const appRouter = express.Router();

appRouter.get("/", getAllTasks);

appRouter.get("/:id", getTaskById);

appRouter.post("/", createTask);

appRouter.patch("/:id", updateTask);

appRouter.delete("/:id", deleteTask);

module.exports = appRouter;
