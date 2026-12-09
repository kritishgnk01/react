import { describe, expect, it, vi, beforeEach } from 'vitest';
import {
  getDayKey,
  minutesToTimeString,
  PRIORITY_WEIGHTS,
  timeStringToMinutes,
} from '../services/queueEngine.js';
import { isGeminiConfigured, isMongoConfigured } from '../config/env.js';

describe('QueueWise Core Helpers & Env Validation', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('converts HH:mm strings and minutes symmetrically', () => {
    expect(timeStringToMinutes('09:30')).toBe(570);
    expect(timeStringToMinutes('00:05')).toBe(5);
    expect(minutesToTimeString(570)).toBe('09:30');
    expect(minutesToTimeString(5)).toBe('00:05');
  });

  it('formats dayKey consistently as YYYY-MM-DD', () => {
    const sampleDate = new Date(2026, 11, 9, 14, 30, 0);
    expect(getDayKey(sampleDate)).toBe('2026-12-09');
  });

  it('orders priority weights strictly from urgent down to standard', () => {
    expect(PRIORITY_WEIGHTS.urgent).toBeGreaterThan(PRIORITY_WEIGHTS.priority);
    expect(PRIORITY_WEIGHTS.priority).toBeGreaterThan(PRIORITY_WEIGHTS.appointment);
    expect(PRIORITY_WEIGHTS.appointment).toBeGreaterThan(PRIORITY_WEIGHTS.standard);
  });

  it('rejects empty or placeholder MONGODB_URI and GEMINI_API_KEY values', () => {
    const prevMongo = process.env.MONGODB_URI;
    const prevGemini = process.env.GEMINI_API_KEY;

    process.env.MONGODB_URI = '';
    process.env.GEMINI_API_KEY = 'your_gemini_api_key_here';
    expect(isMongoConfigured()).toBe(false);
    expect(isGeminiConfigured()).toBe(false);

    process.env.MONGODB_URI = 'mongodb+srv://<username>:<password>@<cluster>.mongodb.net/queuewise';
    expect(isMongoConfigured()).toBe(false);

    process.env.MONGODB_URI = 'mongodb+srv://realuser:realpass@cluster0.abcd.mongodb.net/queuewise';
    process.env.GEMINI_API_KEY = 'AIzaSyRealLookingSampleKey12345';
    expect(isMongoConfigured()).toBe(true);
    expect(isGeminiConfigured()).toBe(true);

    process.env.MONGODB_URI = prevMongo;
    process.env.GEMINI_API_KEY = prevGemini;
  });
});
