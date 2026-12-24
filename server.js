const express = require("express");
const appRouter = require("./routes/task.routes");
const { errorHandler } = require("./middleware/errorHandler");

const app = express();
const PORT = 3000;

app.use(express.json());

app.use("/api/tasks", appRouter);
app.use(errorHandler);

app.listen(PORT, "0.0.0.0", () => {
  console.log(`Server running on port: ${PORT}`);
});
