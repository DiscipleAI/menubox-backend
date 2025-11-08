// Global error handler middleware
const errorHandler = (err, _req, res, _next) => {
  console.error("Error:", err);

  // Default error
  let error = {
    success: false,
    message: err.message || "Internal Server Error",
    status: err.status || 500,
  };

  if (err.code) {
    switch (err.code) {
      case "auth/id-token-expired":
        error.status = 401;
        error.message = "Token expired";
        break;
      case "auth/id-token-revoked":
        error.status = 401;
        error.message = "Token revoked";
        break;
      case "auth/invalid-id-token":
        error.status = 401;
        error.message = "Invalid token";
        break;
      case "auth/user-not-found":
        error.status = 404;
        error.message = "User not found";
        break;
      case "permission-denied":
        error.status = 403;
        error.message = "Permission denied";
        break;
      case "not-found":
        error.status = 404;
        error.message = "Resource not found";
        break;
      case "already-exists":
        error.status = 409;
        error.message = "Resource already exists";
        break;
      case "invalid-argument":
        error.status = 400;
        error.message = "Invalid argument provided";
        break;
      case "resource-exhausted":
        error.status = 429;
        error.message = "Resource exhausted, please try again later";
        break;
      default:
        error.message = err.message;
    }
  }

  // Validation errors
  if (err.name === "ValidationError") {
    error.status = 400;
    error.message = "Validation failed";
    error.details = err.details;
  }

  // Multer errors (file upload)
  if (err.code === "LIMIT_FILE_SIZE") {
    error.status = 400;
    error.message = "File too large";
  }

  if (err.code === "LIMIT_UNEXPECTED_FILE") {
    error.status = 400;
    error.message = "Unexpected file field";
  }

  // JWT errors
  if (err.name === "JsonWebTokenError") {
    error.status = 401;
    error.message = "Invalid token";
  }

  if (err.name === "TokenExpiredError") {
    error.status = 401;
    error.message = "Token expired";
  }

  // Don't leak error details in production
  if (process.env.NODE_ENV === "production") {
    delete error.stack;
  } else {
    error.stack = err.stack;
  }

  res.status(error.status).json(error);
};

// Async error wrapper
const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

export { errorHandler, asyncHandler };
