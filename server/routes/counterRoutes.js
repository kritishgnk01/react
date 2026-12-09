import { Router } from 'express';
import { z } from 'zod';
import { Counter } from '../models/Counter.js';
import { requireDatabase } from '../middleware/dbCheck.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { broadcastEvent } from '../services/sseService.js';

const router = Router();

const counterSchema = z.object({
  name: z.string().trim().min(2).max(80),
  code: z.string().trim().min(1).max(12).toUpperCase(),
  location: z.string().trim().max(120).optional().default('Main Hall'),
  serviceIds: z.array(z.string()).optional().default([]),
  status: z.enum(['open', 'paused', 'closed']).optional().default('open'),
});

router.get('/', requireDatabase, async (_req, res, next) => {
  try {
    const counters = await Counter.find()
      .populate('serviceIds', 'name code colorAccent')
      .populate({
        path: 'currentTicketId',
        populate: { path: 'serviceId', select: 'name code colorAccent' },
      })
      .sort({ code: 1 })
      .lean();

    res.json({ counters });
  } catch (err) {
    next(err);
  }
});

router.post('/', requireDatabase, requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    const data = counterSchema.parse(req.body);
    const created = await Counter.create(data);
    const populated = await Counter.findById(created._id).populate('serviceIds', 'name code colorAccent');
    broadcastEvent('counter:updated', { action: 'created', counterId: created._id.toString() });
    res.status(201).json({ counter: populated });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id', requireDatabase, requireAuth, requireRole('admin', 'staff'), async (req, res, next) => {
  try {
    const data = counterSchema.partial().parse(req.body);
    const updated = await Counter.findByIdAndUpdate(req.params.id, data, {
      new: true,
      runValidators: true,
    })
      .populate('serviceIds', 'name code colorAccent')
      .populate({
        path: 'currentTicketId',
        populate: { path: 'serviceId', select: 'name code colorAccent' },
      });

    if (!updated) {
      return res.status(404).json({ error: 'Counter not found.' });
    }
    broadcastEvent('counter:updated', { action: 'updated', counterId: updated._id.toString() });
    return res.json({ counter: updated });
  } catch (err) {
    return next(err);
  }
});

export default router;
