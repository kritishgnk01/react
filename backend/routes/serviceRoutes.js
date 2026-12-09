import { Router } from 'express';
import { z } from 'zod';
import { Service } from '../models/Service.js';
import { requireDatabase } from '../middleware/dbCheck.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { computeServiceMetrics, getDayKey } from '../services/queueEngine.js';
import { broadcastEvent } from '../services/sseService.js';

const router = Router();

const serviceSchema = z.object({
  name: z.string().trim().min(2).max(120),
  code: z.string().trim().min(1).max(6).toUpperCase(),
  category: z.string().trim().min(1).max(50).optional().default('General'),
  description: z.string().trim().min(4).max(500),
  avgServiceMinutes: z.coerce.number().int().min(1).max(180).optional().default(10),
  slotDurationMinutes: z.coerce.number().int().min(5).max(180).optional().default(20),
  countersCount: z.coerce.number().int().min(1).max(20).optional().default(2),
  dailyCapacity: z.coerce.number().int().min(1).max(2000).optional().default(120),
  operatingHours: z
    .object({
      start: z.string().regex(/^\d{2}:\d{2}$/),
      end: z.string().regex(/^\d{2}:\d{2}$/),
      workingDays: z.array(z.number().int().min(0).max(6)).optional(),
    })
    .optional(),
  colorAccent: z.string().trim().optional().default('#2563EB'),
  icon: z.string().trim().optional().default('Layers'),
  isActive: z.boolean().optional().default(true),
});

router.get('/', requireDatabase, async (req, res, next) => {
  try {
    const includeInactive = req.query.all === 'true';
    const filter = includeInactive ? {} : { isActive: true };
    const services = await Service.find(filter).sort({ name: 1 }).lean();
    const dayKey = getDayKey();

    const enriched = await Promise.all(
      services.map(async (service) => {
        const metrics = await computeServiceMetrics(service, dayKey);
        return {
          ...service,
          metrics,
        };
      })
    );

    res.json({ services: enriched });
  } catch (err) {
    next(err);
  }
});

router.post('/', requireDatabase, requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    const data = serviceSchema.parse(req.body);
    const created = await Service.create(data);
    broadcastEvent('queue:updated', { action: 'service_created', serviceId: created._id.toString() });
    res.status(201).json({ service: created });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id', requireDatabase, requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    const data = serviceSchema.partial().parse(req.body);
    const updated = await Service.findByIdAndUpdate(req.params.id, data, {
      new: true,
      runValidators: true,
    });
    if (!updated) {
      return res.status(404).json({ error: 'Service not found.' });
    }
    broadcastEvent('queue:updated', { action: 'service_updated', serviceId: updated._id.toString() });
    return res.json({ service: updated });
  } catch (err) {
    return next(err);
  }
});

router.delete('/:id', requireDatabase, requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    const updated = await Service.findByIdAndUpdate(
      req.params.id,
      { isActive: false },
      { new: true }
    );
    if (!updated) {
      return res.status(404).json({ error: 'Service not found.' });
    }
    broadcastEvent('queue:updated', { action: 'service_deactivated', serviceId: updated._id.toString() });
    return res.json({ service: updated });
  } catch (err) {
    return next(err);
  }
});

export default router;
