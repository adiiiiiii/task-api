const notFound = (req, res, next) => {
  const err = new Error("Route not found");
  err.code = "ROUTE_NOT_FOUND";
  next(err);
};

module.exports = {
  notFound,
};
