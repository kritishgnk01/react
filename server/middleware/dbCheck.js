import { getDbStatus } from '../config/db.js';

export function requireDatabase(req, res, next) {
  const status = getDbStatus();
  if (!status.connected) {
    return res.status(503).json({
      error: status.configured
        ? 'Database connection is currently unavailable. Check your MONGODB_URI and network access.'
        : 'MongoDB is not connected yet. Add your MONGODB_URI in the .env file and restart the backend.',
      code: 'DB_UNAVAILABLE',
      dbStatus: status,
    });
  }
  return next();
}
