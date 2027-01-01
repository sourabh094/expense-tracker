export class AppError extends Error {
  constructor(message, statusCode = 400) {
    super(message);
    this.statusCode = statusCode;
    this.isOperational = true;
  }
}

export function notFoundHandler(req, res) {
  res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, _next) {
  let statusCode = err.statusCode || 500;
  let message = err.message || 'Internal server error';

  // PostgreSQL constraint violations
  if (err.code === '23514' || err.code === '23503') {
    statusCode = 400;
    message = 'The submitted data does not satisfy the required constraints.';
  }

  // PostgreSQL duplicate key
  if (err.code === '23505') {
    statusCode = 409;
    const field = Object.keys(err.keyPattern || {})[0] || (err.constraint === 'users_email_key' ? 'email' : 'field');
    message =
      field === 'email'
        ? 'An account with this email already exists.'
        : `Duplicate value for ${field}.`;
  }

  if (err.code === '22P02' || err.code === '22007') {
    statusCode = 400;
    message = 'Invalid ID or date value.';
  }

  // JSON parse error
  if (err.type === 'entity.parse.failed') {
    statusCode = 400;
    message = 'Invalid JSON payload.';
  }

  if (statusCode >= 500 && process.env.NODE_ENV !== 'test') {
    console.error('[Server Error]', err);
  }

  res.status(statusCode).json({
    success: false,
    message,
    ...(process.env.NODE_ENV === 'development' && statusCode >= 500
      ? { stack: err.stack }
      : {}),
  });
}
