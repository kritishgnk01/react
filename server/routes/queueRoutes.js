import { Router } from 'express';
import { z } from 'zod';
import { QueueTicket } from '../models/QueueTicket.js';
import { Counter } from '../models/Counter.js';
import { Service } from '../models/Service.js';
import { requireDatabase } from '../middleware/dbCheck.js';
import { optionalAuth, requireAuth, requireRole } from '../middleware/auth.js';
import { addSseClient, broadcastEvent } from '../services/sseService.js';
import {
  callNextTicketForCounter,
  computeServiceMetrics,
  computeTicketPositionAndWait,
  getDayKey,
  issueQueueTicket,
  updateTicketLifecycle,
} from '../services/queueEngine.js';

const router = Router();

const joinQueueSchema = z.object({
  serviceId: z.string().min(1, 'Please select a service'),
  customerName: z.string().trim().min(2).max(100).optional(),
  customerEmail: z.string().trim().email().optional().or(z.literal('')),
  customerPhone: z.string().trim().max(30).optional().default(''),
  priority: z.enum(['standard', 'priority', 'urgent']).optional().default('standard'),
  notes: z.string().trim().max(300).optional().default(''),
});

// Real-time Server-Sent Events stream
router.get('/stream', (req, res) => {
  const cleanup = addSseClient(res);
  req.on('close', cleanup);
});

// Public Live Display Board data (Now Serving + Up Next + Service Wait Summary)
router.get('/display', requireDatabase, async (_req, res, next) => {
  try {
    const dayKey = getDayKey();
    const [services, counters, activeTickets] = await Promise.all([
      Service.find({ isActive: true }).sort({ name: 1 }).lean(),
      Counter.find({ status: 'open' })
        .populate('serviceIds', 'name code colorAccent')
        .populate({
          path: 'currentTicketId',
          populate: { path: 'serviceId', select: 'name code colorAccent' },
        })
        .sort({ code: 1 })
        .lean(),
      QueueTicket.find({
        dayKey,
        status: { $in: ['waiting', 'called', 'serving'] },
      })
        .populate('serviceId', 'name code colorAccent avgServiceMinutes')
        .sort({ priorityWeight: -1, sequenceNumber: 1 })
        .lean(),
    ]);

    const serviceSummaries = await Promise.all(
      services.map(async (s) => ({
        ...s,
        metrics: await computeServiceMetrics(s, dayKey),
      }))
    );

    const nowServing = activeTickets.filter((t) => ['called', 'serving'].includes(t.status));
    const upNext = activeTickets.filter((t) => t.status === 'waiting').slice(0, 12);

    res.json({
      dayKey,
      nowServing,
      upNext,
      counters,
      services: serviceSummaries,
    });
  } catch (err) {
    next(err);
  }
});

// Track a specific ticket or confirmation code publicly
router.get('/track/:code', requireDatabase, async (req, res, next) => {
  try {
    const code = req.params.code.trim().toUpperCase();
    const dayKey = getDayKey();
    const ticket = await QueueTicket.findOne({ ticketNumber: code, dayKey })
      .populate('serviceId', 'name code colorAccent avgServiceMinutes')
      .populate('counterId', 'name code location')
      .lean();

    if (!ticket) {
      return res.status(404).json({ error: `No active queue ticket found today for "${code}".` });
    }

    const position = await computeTicketPositionAndWait(ticket);
    return res.json({
      ticket,
      ...position,
    });
  } catch (err) {
    return next(err);
  }
});

// Join virtual queue (works for signed-in users and guest kiosk walk-ins)
router.post('/join', requireDatabase, optionalAuth, async (req, res, next) => {
  try {
    const data = joinQueueSchema.parse(req.body);
    const customerName = data.customerName || req.user?.name;
    if (!customerName) {
      return res.status(400).json({ error: 'Customer name is required to join the queue.' });
    }

    const allowedPriority =
      req.user && ['admin', 'staff'].includes(req.user.role)
        ? data.priority
        : data.priority === 'urgent'
          ? 'priority'
          : data.priority;

    const result = await issueQueueTicket({
      serviceId: data.serviceId,
      userId: req.user?._id || null,
      customerName,
      customerEmail: data.customerEmail || req.user?.email || '',
      customerPhone: data.customerPhone || req.user?.phone || '',
      priority: allowedPriority,
      notes: data.notes,
    });

    return res.status(201).json(result);
  } catch (err) {
    return next(err);
  }
});

// Signed-in customer's today's and recent tickets
router.get('/my', requireDatabase, requireAuth, async (req, res, next) => {
  try {
    const dayKey = getDayKey();
    const tickets = await QueueTicket.find({ userId: req.user._id })
      .populate('serviceId', 'name code colorAccent avgServiceMinutes')
      .populate('counterId', 'name code location')
      .sort({ createdAt: -1 })
      .limit(25)
      .lean();

    const enriched = await Promise.all(
      tickets.map(async (ticket) => {
        if (ticket.dayKey === dayKey && ticket.status === 'waiting') {
          const pos = await computeTicketPositionAndWait(ticket);
          return { ...ticket, ...pos };
        }
        return { ...ticket, positionAhead: 0, queueRank: null };
      })
    );

    res.json({ tickets: enriched });
  } catch (err) {
    next(err);
  }
});

// Admin / Staff full live queue list
router.get('/active', requireDatabase, requireAuth, requireRole('admin', 'staff'), async (req, res, next) => {
  try {
    const dayKey = req.query.dayKey || getDayKey();
    const filter = { dayKey };
    if (req.query.serviceId) filter.serviceId = req.query.serviceId;
    if (req.query.status) filter.status = req.query.status;

    const tickets = await QueueTicket.find(filter)
      .populate('serviceId', 'name code colorAccent avgServiceMinutes')
      .populate('counterId', 'name code location')
      .sort({ priorityWeight: -1, sequenceNumber: 1 })
      .lean();

    res.json({ tickets, dayKey });
  } catch (err) {
    next(err);
  }
});

// Admin / Staff calls next ticket on a counter
router.post('/call-next', requireDatabase, requireAuth, requireRole('admin', 'staff'), async (req, res, next) => {
  try {
    const schema = z.object({
      counterId: z.string().min(1),
      serviceId: z.string().optional().nullable(),
    });
    const { counterId, serviceId } = schema.parse(req.body);
    const ticket = await callNextTicketForCounter({
      counterId,
      serviceId: serviceId || null,
      actorUserId: req.user._id,
    });
    res.json({ ticket });
  } catch (err) {
    next(err);
  }
});

// Recall a called ticket (rings display announcement again)
router.post('/:id/recall', requireDatabase, requireAuth, requireRole('admin', 'staff'), async (req, res, next) => {
  try {
    const ticket = await QueueTicket.findById(req.params.id)
      .populate('serviceId', 'name code')
      .populate('counterId', 'name location');

    if (!ticket || !['called', 'serving'].includes(ticket.status)) {
      return res.status(400).json({ error: 'Only called or serving tickets can be recalled.' });
    }

    ticket.recallCount = (ticket.recallCount || 0) + 1;
    ticket.calledAt = new Date();
    await ticket.save();

    broadcastEvent('ticket:called', {
      ticketNumber: ticket.ticketNumber,
      counterName: ticket.counterName || ticket.counterId?.name || 'Service Counter',
      location: ticket.counterId?.location || '',
      recall: true,
    });

    return res.json({ ticket });
  } catch (err) {
    return next(err);
  }
});

// Update ticket lifecycle status (admin/staff OR owner cancelling their own waiting ticket)
router.patch('/:id/status', requireDatabase, requireAuth, async (req, res, next) => {
  try {
    const schema = z.object({
      status: z.enum(['waiting', 'called', 'serving', 'completed', 'skipped', 'no_show', 'cancelled']),
    });
    const { status } = schema.parse(req.body);

    const existing = await QueueTicket.findById(req.params.id);
    if (!existing) {
      return res.status(404).json({ error: 'Queue ticket not found.' });
    }

    const isOperator = ['admin', 'staff'].includes(req.user.role);
    const isOwner = existing.userId && existing.userId.toString() === req.user._id.toString();

    if (!isOperator) {
      if (!isOwner || status !== 'cancelled') {
        return res.status(403).json({ error: 'Only staff or the ticket owner (for cancellation) can update status.' });
      }
    }

    const updated = await updateTicketLifecycle({
      ticketId: existing._id,
      nextStatus: status,
      actorUserId: req.user._id,
    });

    return res.json({ ticket: updated });
  } catch (err) {
    return next(err);
  }
});

export default router;
