const badRequest = (message) => {
  const err = new Error(message);
  err.status = 400;
  err.expose = true;
  return err;
};
// in a validator:  return next(badRequest("Invalid task id"));

const validateTaskId = (req, res, next) => {
  const { id } = req.params ?? {};
  const taskId = Number(id);
  if (!Number.isInteger(taskId) || taskId <= 0 || taskId > 2147483647) {
    return next(badRequest("Invalid task id"));
  }
  req.validated = { ...req.validated, taskId };
  next();
};

const validateCreateTask = (req, res, next) => {
  const { title } = req.body ?? {};
  if (typeof title !== "string") {
    return next(badRequest("Invalid title"));
  }

  const trimmedTitle = title.trim();
  if (trimmedTitle === "" || trimmedTitle.length > 255) {
    return next(badRequest("Title must be 1–255 characters"));
  }
  req.validated = { ...req.validated, trimmedTitle };
  return next();
};

const validateUpdateTask = (req, res, next) => {
  const { title, completed } = req.body ?? {};
  const changes = {};
  if (title !== undefined) {
    if (typeof title !== "string") {
      return next(badRequest("Invalid title"));
    }

    const trimmedTitle = title.trim();
    if (trimmedTitle === "" || trimmedTitle.length > 255) {
      return next(badRequest("Invalid title"));
    }
    changes.title = trimmedTitle;
  }

  if (completed !== undefined) {
    if (typeof completed !== "boolean") {
      return next(badRequest("Invalid status!"));
    }
    changes.completed = completed;
  }

  if (Object.keys(changes).length === 0) {
    return next(badRequest("nothing to be updated"));
  }

  req.validated = { ...req.validated, changes };
  return next();
};

module.exports = {
  validateTaskId,
  validateCreateTask,
  validateUpdateTask,
};
