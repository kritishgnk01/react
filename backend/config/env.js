import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const backendEnvPath = path.resolve(__dirname, '../.env');
const rootEnvPath = path.resolve(__dirname, '../../.env');

// Load from backend/.env and root .env without letting empty entries shadow populated values
for (const envPath of [backendEnvPath, rootEnvPath]) {
  if (fs.existsSync(envPath)) {
    const parsed = dotenv.parse(fs.readFileSync(envPath));
    for (const [key, value] of Object.entries(parsed)) {
      if (!process.env[key] || !process.env[key].trim()) {
        process.env[key] = value;
      }
    }
  }
}

const PLACEHOLDER_MARKERS = [
  '<username>',
  '<password>',
  '<cluster>',
  'your_mongodb',
  'your_gemini',
  'example',
];

function hasPlaceholder(val) {
  if (!val || typeof val !== 'string') return true;
  const trimmed = val.trim();
  if (!trimmed) return true;
  const lower = trimmed.toLowerCase();
  return PLACEHOLDER_MARKERS.some((marker) => lower.includes(marker));
}

export function getEnv() {
  return {
    port: Number(process.env.PORT || 5000),
    nodeEnv: process.env.NODE_ENV || 'development',
    clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
    mongodbUri: (process.env.MONGODB_URI || '').trim(),
    geminiApiKey: (process.env.GEMINI_API_KEY || '').trim(),
    geminiModel: (process.env.GEMINI_MODEL || 'gemini-2.5-flash').trim(),
    jwtSecret: (process.env.JWT_SECRET || 'queuewise_dev_secret_change_me').trim(),
    jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
    initialAdminEmail: (process.env.INITIAL_ADMIN_EMAIL || 'admin@queuewise.app').trim().toLowerCase(),
    initialAdminPassword: process.env.INITIAL_ADMIN_PASSWORD || 'Admin@QueueWise2026',
    initialAdminName: process.env.INITIAL_ADMIN_NAME || 'QueueWise Administrator',
    demoUserEmail: (process.env.DEMO_USER_EMAIL || 'user@queuewise.app').trim().toLowerCase(),
    demoUserPassword: process.env.DEMO_USER_PASSWORD || 'User@QueueWise2026',
    demoUserName: process.env.DEMO_USER_NAME || 'Alex Morgan',
  };
}

export function isMongoConfigured() {
  const { mongodbUri } = getEnv();
  if (hasPlaceholder(mongodbUri)) return false;
  return mongodbUri.startsWith('mongodb://') || mongodbUri.startsWith('mongodb+srv://');
}

export function isGeminiConfigured() {
  const { geminiApiKey } = getEnv();
  return !hasPlaceholder(geminiApiKey) && geminiApiKey.length >= 10;
}
