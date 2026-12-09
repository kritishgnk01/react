import { Router } from 'express';
import { z } from 'zod';
import { User } from '../models/User.js';
import { Service } from '../models/Service.js';
import { Counter } from '../models/Counter.js';
import { QueueTicket } from '../models/QueueTicket.js';
import { Appointment } from '../models/Appointment.js';
import { requireDatabase } from '../middleware/dbCheck.js';
import { requireAuth, requireRole, sanitizeUser } from '../middleware/auth.js';
import { getDayKey } from '../services/queueEngine.js';
import { seedDatabase } from '../services/seedService.js';

const router = Router();

// Admin Analytics Summary
router.get('/analytics', requireDatabase, requireAuth, requireRole('admin', 'staff'), async (req, res, next) => {
  try {
    const dayKey = req.query.dayKey || getDayKey();

    const [
      todayTickets,
      todayAppointments,
      totalServices,
      openCounters,
      totalCounters,
    ] = await Promise.all([
      QueueTicket.find({ dayKey }).populate('serviceId', 'name code colorAccent').lean(),
      Appointment.find({ date: dayKey }).lean(),
      Service.countDocuments({ isActive: true }),
      Counter.countDocuments({ status: 'open' }),
      Counter.countDocuments(),
    ]);

    const waitingCount = todayTickets.filter((t) => t.status === 'waiting').length;
    const servingCount = todayTickets.filter((t) => ['called', 'serving'].includes(t.status)).length;
    const completedTickets = todayTickets.filter((t) => t.status === 'completed');
    const noShowCount = todayTickets.filter((t) => t.status === 'no_show').length;

    const waitSamples = todayTickets.filter((t) => typeof t.actualWaitMinutes === 'number');
    const avgActualWaitMinutes = waitSamples.length
      ? Math.round(waitSamples.reduce((sum, t) => sum + t.actualWaitMinutes, 0) / waitSamples.length)
      : 0;

    const serviceSamples = completedTickets.filter((t) => typeof t.actualServiceMinutes === 'number');
    const avgServiceDurationMinutes = serviceSamples.length
      ? Math.round(
          serviceSamples.reduce((sum, t) => sum + t.actualServiceMinutes, 0) / serviceSamples.length
        )
      : 0;

    // Hourly distribution for chart (08:00 to 20:00)
    const hourlyMap = new Map();
    for (let h = 8; h <= 20; h++) {
      hourlyMap.set(h, { hour: `${String(h).padStart(2, '0')}:00`, tickets: 0, appointments: 0 });
    }
    for (const t of todayTickets) {
      const hr = new Date(t.joinedAt).getHours();
      if (hourlyMap.has(hr)) {
        hourlyMap.get(hr).tickets += 1;
      }
    }
    for (const a of todayAppointments) {
      const hr = Number(a.startTime.split(':')[0]);
      if (hourlyMap.has(hr)) {
        hourlyMap.get(hr).appointments += 1;
      }
    }

    // Breakdown by service
    const byServiceMap = new Map();
    for (const t of todayTickets) {
      const s = t.serviceId;
      if (!s) continue;
      const key = s._id.toString();
      if (!byServiceMap.has(key)) {
        byServiceMap.set(key, {
          serviceId: key,
          name: s.name,
          code: s.code,
          colorAccent: s.colorAccent,
          total: 0,
          waiting: 0,
          completed: 0,
        });
      }
      const entry = byServiceMap.get(key);
      entry.total += 1;
      if (t.status === 'waiting') entry.waiting += 1;
      if (t.status === 'completed') entry.completed += 1;
    }

    res.json({
      dayKey,
      kpis: {
        totalTicketsToday: todayTickets.length,
        waitingCount,
        servingCount,
        completedCount: completedTickets.length,
        noShowCount,
        appointmentsToday: todayAppointments.length,
        checkedInAppointments: todayAppointments.filter((a) =>
          ['checked_in', 'completed'].includes(a.status)
        ).length,
        avgActualWaitMinutes,
        avgServiceDurationMinutes,
        activeServices: totalServices,
        openCounters,
        totalCounters,
      },
      hourlyTraffic: Array.from(hourlyMap.values()),
      serviceBreakdown: Array.from(byServiceMap.values()),
    });
  } catch (err) {
    next(err);
  }
});

// List users (admin only)
router.get('/users', requireDatabase, requireAuth, requireRole('admin'), async (_req, res, next) => {
  try {
    const users = await User.find().sort({ createdAt: -1 }).lean();
    res.json({ users: users.map(sanitizeUser) });
  } catch (err) {
    next(err);
  }
});

// Create staff/admin user (admin only)
router.post('/users', requireDatabase, requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    const schema = z.object({
      name: z.string().trim().min(2).max(100),
      email: z.string().trim().email().toLowerCase(),
      phone: z.string().trim().max(30).optional().default(''),
      password: z.string().min(6).max(100),
      role: z.enum(['customer', 'staff', 'admin']).default('staff'),
    });
    const data = schema.parse(req.body);
    const existing = await User.findOne({ email: data.email });
    if (existing) {
      return res.status(409).json({ error: 'A user with this email already exists.' });
    }
    const user = await User.create({
      name: data.name,
      email: data.email,
      phone: data.phone,
      passwordHash: await User.hashPassword(data.password),
      role: data.role,
    });
    return res.status(201).json({ user: sanitizeUser(user) });
  } catch (err) {
    return next(err);
  }
});

// Update user role / active state
router.patch('/users/:id', requireDatabase, requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    const schema = z.object({
      role: z.enum(['customer', 'staff', 'admin']).optional(),
      isActive: z.boolean().optional(),
    });
    const data = schema.parse(req.body);
    const updated = await User.findByIdAndUpdate(req.params.id, data, { new: true });
    if (!updated) {
      return res.status(404).json({ error: 'User not found.' });
    }
    return res.json({ user: sanitizeUser(updated) });
  } catch (err) {
    return next(err);
  }
});

// Idempotent manual seed trigger
router.post('/seed', requireDatabase, requireAuth, requireRole('admin'), async (_req, res, next) => {
  try {
    const summary = await seedDatabase();
    res.json({ ok: true, summary });
  } catch (err) {
    next(err);
  }
});

export default router;
