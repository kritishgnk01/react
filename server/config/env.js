import path from 'node:path';
import dotenv from 'dotenv';

const rootEnvPath = path.resolve(process.cwd(), '.env');
dotenv.config({ path: rootEnvPath });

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
