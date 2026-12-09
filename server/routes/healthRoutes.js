import { Router } from 'express';
import { getDbStatus } from '../config/db.js';
import { isGeminiConfigured, getEnv } from '../config/env.js';
import { getSseClientCount } from '../services/sseService.js';

const router = Router();

router.get('/', (_req, res) => {
  const db = getDbStatus();
  const { geminiModel } = getEnv();
  res.json({
    ok: true,
    service: 'QueueWise API',
    timestamp: new Date().toISOString(),
    database: db,
    gemini: {
      configured: isGeminiConfigured(),
      model: geminiModel,
    },
    realtimeClients: getSseClientCount(),
  });
});

export default router;
