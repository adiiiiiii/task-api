const ERROR_MAP = {
  TASK_NOT_FOUND: { status: 404, level: "info", message: "Task not found" },
  TASK_LIMIT_REACHED: {
    status: 409,
    level: "info",
    message: "Incomplete task limit reached",
  },
  40001: {
    status: 503,
    level: "warn",
    message: "Service busy, please try again",
  },
  "40P01": {
    status: 503,
    level: "warn",
    message: "Service busy, please try again",
  },
  ROUTE_NOT_FOUND: {
    status: 404,
    level: "info",
    message: "Route not found",
  },
};

const INTERNAL_ERROR = {
  status: 500,
  level: "error",
  message: "Internal server error",
};

const errorHandler = (err, req, res, next) => {
  // ① A response already started → let Express close the connection
  if (res.headersSent) return next(err);

  // ② Did we plan for this error?
  const known = ERROR_MAP[err.code]; // a table entry, or undefined

  const isClientError =
    !known && err.expose === true && err.status >= 400 && err.status < 500;

  const entry = isClientError
    ? {
        status: err.status,
        level: "info",
        message:
          err.type === "entity.parse.failed"
            ? "Incorrect JSON request"
            : err.message,
      }
    : (known ?? INTERNAL_ERROR);
  // ③ Log for YOU: always method + URL + message; full error (with stack) only for 500s
  const logLine = `${req.method} ${req.originalUrl}: ${entry.message}`;
  if (known || isClientError) {
    console[entry.level](logLine);
  } else {
    console.error(logLine, err);
  }

  // ④ Respond to the CLIENT: code only for errors we planned for
  return res.status(entry.status).json({
    code: known ? err.code : undefined, // undefined keys are dropped from JSON
    message: entry.message,
  });
};

module.exports = { errorHandler };
