import { ZodError } from 'zod';

export function notFoundHandler(_req, res) {
  res.status(404).json({ error: 'Requested API endpoint was not found.' });
}

export function errorHandler(err, _req, res, _next) {
  if (err instanceof ZodError) {
    return res.status(400).json({
      error: err.issues[0]?.message || 'Validation failed.',
      issues: err.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
    });
  }

  if (err?.code === 11000) {
    const field = Object.keys(err.keyPattern || {})[0] || 'record';
    return res.status(409).json({
      error: `A record with that ${field} already exists.`,
    });
  }

  if (err?.name === 'CastError') {
    return res.status(400).json({ error: 'Invalid identifier format provided.' });
  }

  if (err?.statusCode) {
    return res.status(err.statusCode).json({ error: err.message });
  }

  console.error('[QueueWise Error]', err);
  return res.status(500).json({
    error: err?.message || 'Internal server error.',
  });
}

export function createHttpError(statusCode, message) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}
