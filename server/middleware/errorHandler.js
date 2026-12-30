'use strict';

class ApiError extends Error {
  constructor(status, message, details = []) {
    super(message);
    if (status === 400) this.name = 'ValidationError';
    else if (status === 401) this.name = 'Unauthorized';
    else if (status === 404) this.name = 'NotFound';
    else if (status === 409) this.name = 'Conflict';
    else this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }
}

function notFoundHandler(req, res) {
  res.status(404).json({
    success: false,
    error: 'NotFound',
    message: `Route ${req.method} ${req.originalUrl} was not found.`,
  });
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);

  if (err && err.type === 'entity.parse.failed') {
    return res.status(400).json({ success: false, error: 'InvalidJson', message: 'Request body is not valid JSON.' });
  }
  if (err && err.type === 'entity.too.large') {
    return res.status(413).json({ success: false, error: 'PayloadTooLarge', message: 'Request body is too large.' });
  }

  const status = Number.isInteger(err && err.status) && err.status >= 400 && err.status < 600 ? err.status : 500;
  const isServerError = status >= 500;

  if (isServerError) {
    // Log only the message and stack; never log request bodies or credentials.
    console.error('[error]', err && err.message ? err.message : 'Unknown error');
    if (err && err.stack) console.error(err.stack.split('\n').slice(0, 4).join('\n'));
  }

  const body = {
    success: false,
    error: isServerError ? 'InternalServerError' : err.name || 'Error',
    message: isServerError ? 'Something went wrong on the server. Please try again.' : err.message,
  };
  if (!isServerError && Array.isArray(err.details) && err.details.length > 0) {
    body.details = err.details;
  }
  return res.status(status).json(body);
}

module.exports = { ApiError, notFoundHandler, errorHandler };
