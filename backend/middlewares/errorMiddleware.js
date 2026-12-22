const isProduction = () => process.env.NODE_ENV === "production";

// 404 for unknown API routes (always JSON, never Express' HTML page)
export const notFound = (req, res, next) => {
  res.status(404);
  next(new Error(`Not found: ${req.method} ${req.originalUrl}`));
};

// Single place that turns any thrown error into a consistent JSON response:
//   { message: string }   (+ stack outside production)
// eslint-disable-next-line no-unused-vars
export const errorHandler = (err, req, res, next) => {
  let status = err.status || err.statusCode || (res.statusCode >= 400 ? res.statusCode : 500);
  let message = err.message || "Something went wrong";

  if (err.name === "CastError") {
    status = 400;
    message = `Invalid ${err.path || "value"}`;
  } else if (err.name === "ValidationError") {
    status = 400;
    message = Object.values(err.errors || {})
      .map((e) => e.message)
      .join(", ");
  } else if (err.code === 11000) {
    status = 400;
    message = `${Object.keys(err.keyValue || {})[0] || "Value"} already exists`;
  } else if (err.type === "entity.parse.failed") {
    status = 400;
    message = "Invalid JSON body";
  } else if (err.type === "entity.too.large") {
    status = 413;
    message = "Request body is too large";
  } else if (err.message === "Not allowed by CORS") {
    status = 403;
  }

  if (status >= 500) {
    console.error(`[${new Date().toISOString()}] ${req.method} ${req.originalUrl}`, err);
    if (isProduction()) message = "Something went wrong. Please try again.";
  }

  // Stack traces only for unexpected (5xx) errors, and never in production
  res.status(status).json({
    message,
    ...(status >= 500 && !isProduction() ? { stack: err.stack } : {}),
  });
};
