import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import mongoose from 'mongoose';

// Mock DB status so we can verify both unconfigured 503 guards and connected routes cleanly
const mockDbState = {
  connected: false,
  readyState: 0,
  configured: false,
  status: 'not_configured',
  lastError: 'MONGODB_URI is not configured in .env yet.',
  connectedAt: null,
  dbName: null,
};

vi.mock('../config/db.js', () => ({
  getDbStatus: () => mockDbState,
  connectDatabase: vi.fn(async () => false),
}));

import { createApp } from '../app.js';
import { User } from '../models/User.js';
import { Service } from '../models/Service.js';
import { Counter } from '../models/Counter.js';
import { QueueTicket } from '../models/QueueTicket.js';
import { Appointment } from '../models/Appointment.js';
import { Notification } from '../models/Notification.js';

describe('QueueWise Express API Routes', () => {
  let app;

  beforeEach(() => {
    vi.clearAllMocks();
    mockDbState.connected = false;
    mockDbState.readyState = 0;
    mockDbState.status = 'not_configured';
    app = createApp();
  });

  it('GET /api/health returns service diagnostics cleanly even before MongoDB is configured', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
    expect(res.body.service).toBe('QueueWise API');
    expect(res.body.database.connected).toBe(false);
    expect(res.body.gemini.configured).toBe(false);
  });

  it('GET /api/services returns structured 503 DB_UNAVAILABLE when MongoDB is not connected', async () => {
    const res = await request(app).get('/api/services');
    expect(res.status).toBe(503);
    expect(res.body.code).toBe('DB_UNAVAILABLE');
  });

  it('GET /api/chat/status & POST /api/chat return setup_required preview when GEMINI_API_KEY is missing', async () => {
    const statusRes = await request(app).get('/api/chat/status');
    expect(statusRes.status).toBe(200);
    expect(statusRes.body.configured).toBe(false);

    const chatRes = await request(app)
      .post('/api/chat')
      .send({ message: 'Which service has the shortest wait?' });

    expect(chatRes.status).toBe(200);
    expect(chatRes.body.configured).toBe(false);
    expect(chatRes.body.mode).toBe('setup_required');
    expect(chatRes.body.reply).toContain('GEMINI_API_KEY');
  });

  it('POST /api/auth/admin/login rejects standard customer accounts with 403', async () => {
    mockDbState.connected = true;
    mockDbState.readyState = 1;
    mockDbState.status = 'connected';

    const fakeCustomer = {
      _id: new mongoose.Types.ObjectId(),
      name: 'Regular Customer',
      email: 'customer@queuewise.app',
      role: 'customer',
      isActive: true,
      comparePassword: vi.fn(async () => true),
      save: vi.fn(async () => {}),
    };

    vi.spyOn(User, 'findOne').mockReturnValue({
      select: vi.fn().mockResolvedValue(fakeCustomer),
    });

    const res = await request(app)
      .post('/api/auth/admin/login')
      .send({ email: 'customer@queuewise.app', password: 'Password123' });

    expect(res.status).toBe(403);
    expect(res.body.error).toContain('Admin & Staff');
  });

  it('POST /api/auth/admin/login issues JWT for valid admin user and grants /api/auth/me', async () => {
    mockDbState.connected = true;
    mockDbState.readyState = 1;
    mockDbState.status = 'connected';

    const adminId = new mongoose.Types.ObjectId();
    const fakeAdmin = {
      _id: adminId,
      name: 'Admin Lead',
      email: 'admin@queuewise.app',
      role: 'admin',
      assignedServiceIds: [],
      isActive: true,
      comparePassword: vi.fn(async () => true),
      save: vi.fn(async () => {}),
    };

    vi.spyOn(User, 'findOne').mockReturnValue({
      select: vi.fn().mockResolvedValue(fakeAdmin),
    });
    vi.spyOn(User, 'findById').mockResolvedValue(fakeAdmin);
    vi.spyOn(Notification, 'find').mockReturnValue({
      sort: () => ({ limit: () => ({ lean: async () => [] }) }),
    });

    const loginRes = await request(app)
      .post('/api/auth/admin/login')
      .send({ email: 'admin@queuewise.app', password: 'AdminPassword123' });

    expect(loginRes.status).toBe(200);
    expect(loginRes.body.token).toBeTruthy();
    expect(loginRes.body.user.role).toBe('admin');

    const meRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${loginRes.body.token}`);

    expect(meRes.status).toBe(200);
    expect(meRes.body.user.email).toBe('admin@queuewise.app');
  });

  it('POST /api/auth/login authenticates normal customer and GET /api/appointments/slots returns dynamic slots', async () => {
    mockDbState.connected = true;
    mockDbState.readyState = 1;
    mockDbState.status = 'connected';

    const custId = new mongoose.Types.ObjectId();
    const fakeUser = {
      _id: custId,
      name: 'Alex Morgan',
      email: 'user@queuewise.app',
      role: 'customer',
      assignedServiceIds: [],
      isActive: true,
      comparePassword: vi.fn(async () => true),
      save: vi.fn(async () => {}),
    };

    vi.spyOn(User, 'findOne').mockReturnValue({
      select: vi.fn().mockResolvedValue(fakeUser),
    });

    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'user@queuewise.app', password: 'UserPassword123' });

    expect(loginRes.status).toBe(200);
    expect(loginRes.body.user.role).toBe('customer');

    const serviceId = new mongoose.Types.ObjectId();
    vi.spyOn(Service, 'findById').mockReturnValue({
      lean: async () => ({
        _id: serviceId,
        name: 'General Consultation',
        code: 'GC',
        slotDurationMinutes: 30,
        countersCount: 2,
        isActive: true,
        operatingHours: { start: '09:00', end: '11:00', workingDays: [0, 1, 2, 3, 4, 5, 6] },
      }),
    });
    vi.spyOn(Appointment, 'find').mockReturnValue({
      select: () => ({ lean: async () => [{ startTime: '09:00' }] }),
    });

    const slotsRes = await request(app).get(
      `/api/appointments/slots?serviceId=${serviceId.toString()}&date=2099-05-10`
    );

    expect(slotsRes.status).toBe(200);
    expect(slotsRes.body.slots).toHaveLength(4);
    expect(slotsRes.body.slots[0].bookedCount).toBe(1);
    expect(slotsRes.body.slots[0].remainingCapacity).toBe(1);
    expect(slotsRes.body.slots[0].available).toBe(true);
  });

  it('GET /api/queue/display aggregates counters, serving, and waiting queues cleanly', async () => {
    mockDbState.connected = true;
    mockDbState.readyState = 1;

    vi.spyOn(Service, 'find').mockReturnValue({
      sort: () => ({ lean: async () => [] }),
    });
    vi.spyOn(Counter, 'find').mockReturnValue({
      populate: () => ({
        populate: () => ({
          sort: () => ({ lean: async () => [] }),
        }),
      }),
    });
    vi.spyOn(QueueTicket, 'find').mockReturnValue({
      populate: () => ({
        sort: () => ({ lean: async () => [] }),
      }),
    });

    const res = await request(app).get('/api/queue/display');
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('nowServing');
    expect(res.body).toHaveProperty('upNext');
    expect(res.body).toHaveProperty('counters');
  });
});
