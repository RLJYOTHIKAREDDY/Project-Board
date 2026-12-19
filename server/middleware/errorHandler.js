// Unknown route
export const notFound = (req, res) => {
  res.status(404).json({ message: `Route not found: ${req.method} ${req.originalUrl}` });
};

// Any error that reaches Express (bad JSON, unexpected crashes)
// The 4 parameters are required: that is how Express recognises an error handler
export const errorHandler = (err, req, res, next) => {
  console.error(err);
  const status = err.status || 500;
  res.status(status).json({
    message: status < 500 ? err.message : "Server error",
  });
};