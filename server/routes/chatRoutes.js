import { Router } from 'express';
import { z } from 'zod';
import { getEnv, isGeminiConfigured } from '../config/env.js';
import { optionalAuth } from '../middleware/auth.js';
import { generateChatResponse } from '../services/geminiService.js';

const router = Router();

const chatSchema = z.object({
  message: z.string().trim().min(1, 'Message cannot be empty').max(1500),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string(),
      })
    )
    .optional()
    .default([]),
});

router.get('/status', (_req, res) => {
  const { geminiModel } = getEnv();
  res.json({
    configured: isGeminiConfigured(),
    model: geminiModel,
  });
});

router.post('/', optionalAuth, async (req, res, next) => {
  try {
    const { message, history } = chatSchema.parse(req.body);
    const result = await generateChatResponse({
      message,
      history,
      user: req.user || null,
    });
    res.json(result);
  } catch (err) {
    next(err);
  }
});

export default router;
