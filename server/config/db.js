import mongoose from 'mongoose';
import { getEnv, isMongoConfigured } from './env.js';

mongoose.set('strictQuery', true);

const dbState = {
  status: 'disconnected', // 'not_configured' | 'connecting' | 'connected' | 'disconnected' | 'error'
  lastError: null,
  connectedAt: null,
};

export function getDbStatus() {
  const readyState = mongoose.connection.readyState;
  const connected = readyState === 1;
  return {
    connected,
    readyState,
    configured: isMongoConfigured(),
    status: connected ? 'connected' : dbState.status,
    lastError: dbState.lastError,
    connectedAt: dbState.connectedAt,
    dbName: connected ? mongoose.connection.name : null,
  };
}

export async function connectDatabase({ onConnected } = {}) {
  const { mongodbUri } = getEnv();

  if (!isMongoConfigured()) {
    dbState.status = 'not_configured';
    dbState.lastError =
      'MONGODB_URI is not configured in .env yet. Add your MongoDB connection string and restart the server.';
    console.warn(`[QueueWise DB] ${dbState.lastError}`);
    return false;
  }

  if (mongoose.connection.readyState === 1) {
    dbState.status = 'connected';
    return true;
  }

  dbState.status = 'connecting';
  dbState.lastError = null;

  try {
    await mongoose.connect(mongodbUri, {
      serverSelectionTimeoutMS: 8000,
    });
    dbState.status = 'connected';
    dbState.connectedAt = new Date().toISOString();
    console.log(`[QueueWise DB] Connected cleanly to MongoDB (${mongoose.connection.name})`);
    if (typeof onConnected === 'function') {
      await onConnected();
    }
    return true;
  } catch (err) {
    dbState.status = 'error';
    dbState.lastError = err?.message || 'Failed to connect to MongoDB';
    console.error(`[QueueWise DB] Connection error: ${dbState.lastError}`);
    return false;
  }
}
