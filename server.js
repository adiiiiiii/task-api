const express = require("express");
const appRouter = require("./routes/task.routes");
const { errorHandler } = require("./middleware/errorHandler");
const { notFound } = require("./middleware/notFound");

const app = express();
const PORT = 3000;

app.disable("x-powered-by");
app.use(express.json());

app.use("/api/tasks", appRouter);
app.use(notFound);
app.use(errorHandler);

app.listen(PORT, "0.0.0.0", () => {
  console.log(`Server running on port: ${PORT}`);
});
