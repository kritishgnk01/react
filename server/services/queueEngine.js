import crypto from 'node:crypto';
import { Service } from '../models/Service.js';
import { Counter } from '../models/Counter.js';
import { QueueTicket } from '../models/QueueTicket.js';
import { Appointment } from '../models/Appointment.js';
import { Notification } from '../models/Notification.js';
import { createHttpError } from '../middleware/errorHandler.js';
import { broadcastEvent } from './sseService.js';

export const PRIORITY_WEIGHTS = {
  standard: 0,
  appointment: 15,
  priority: 20,
  urgent: 30,
};

export function getDayKey(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function timeStringToMinutes(hhmm) {
  const [h, m] = String(hhmm).split(':').map(Number);
  return h * 60 + m;
}

export function minutesToTimeString(totalMinutes) {
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export async function createUserNotification({ userId, title, message, type = 'system', relatedCode = '' }) {
  if (!userId) return null;
  try {
    return await Notification.create({
      userId,
      title,
      message,
      type,
      relatedCode,
    });
  } catch {
    return null;
  }
}

export async function computeServiceMetrics(service, dayKey = getDayKey()) {
  const serviceId = service._id || service;
  const serviceDoc = service.avgServiceMinutes ? service : await Service.findById(serviceId);
  if (!serviceDoc) return null;

  const [waitingCount, servingCount, openCounters, completedToday] = await Promise.all([
    QueueTicket.countDocuments({ serviceId: serviceDoc._id, dayKey, status: 'waiting' }),
    QueueTicket.countDocuments({
      serviceId: serviceDoc._id,
      dayKey,
      status: { $in: ['called', 'serving'] },
    }),
    Counter.countDocuments({ serviceIds: serviceDoc._id, status: 'open' }),
    QueueTicket.find({
      serviceId: serviceDoc._id,
      dayKey,
      status: 'completed',
      actualServiceMinutes: { $gt: 0 },
    })
      .select('actualServiceMinutes')
      .sort({ completedAt: -1 })
      .limit(15)
      .lean(),
  ]);

  const effectiveCounters = Math.max(1, openCounters || serviceDoc.countersCount || 1);
  let dynamicAvgMinutes = serviceDoc.avgServiceMinutes;
  if (completedToday.length >= 3) {
    const sum = completedToday.reduce((acc, item) => acc + item.actualServiceMinutes, 0);
    dynamicAvgMinutes = Math.max(2, Math.round((sum / completedToday.length) * 0.7 + serviceDoc.avgServiceMinutes * 0.3));
  }

  const estimatedWaitMinutes = Math.round((waitingCount * dynamicAvgMinutes) / effectiveCounters);

  return {
    waitingCount,
    servingCount,
    openCounters,
    effectiveCounters,
    dynamicAvgMinutes,
    estimatedWaitMinutes,
  };
}

export async function computeTicketPositionAndWait(ticket) {
  if (!ticket) return { positionAhead: 0, estimatedWaitMinutes: 0 };
  if (ticket.status !== 'waiting') {
    return { positionAhead: 0, estimatedWaitMinutes: 0 };
  }

  const aheadCount = await QueueTicket.countDocuments({
    serviceId: ticket.serviceId,
    dayKey: ticket.dayKey,
    status: 'waiting',
    $or: [
      { priorityWeight: { $gt: ticket.priorityWeight } },
      { priorityWeight: ticket.priorityWeight, sequenceNumber: { $lt: ticket.sequenceNumber } },
    ],
  });

  const service = await Service.findById(ticket.serviceId).lean();
  const metrics = service ? await computeServiceMetrics(service, ticket.dayKey) : null;
  const avgMins = metrics?.dynamicAvgMinutes || service?.avgServiceMinutes || 10;
  const counters = metrics?.effectiveCounters || service?.countersCount || 1;

  const estimatedWaitMinutes = Math.max(1, Math.round(((aheadCount + 1) * avgMins) / counters));

  return {
    positionAhead: aheadCount,
    queueRank: aheadCount + 1,
    estimatedWaitMinutes,
  };
}

export async function issueQueueTicket({
  serviceId,
  userId = null,
  appointmentId = null,
  customerName,
  customerEmail = '',
  customerPhone = '',
  priority = 'standard',
  notes = '',
}) {
  const service = await Service.findById(serviceId);
  if (!service || !service.isActive) {
    throw createHttpError(404, 'Selected service is not available or currently paused.');
  }

  const dayKey = getDayKey();
  const todayCount = await QueueTicket.countDocuments({ serviceId: service._id, dayKey });
  if (todayCount >= service.dailyCapacity) {
    throw createHttpError(409, `${service.name} has reached today's queue capacity.`);
  }

  const metrics = await computeServiceMetrics(service, dayKey);
  const priorityWeight = PRIORITY_WEIGHTS[priority] ?? 0;

  let created = null;
  for (let attempt = 0; attempt < 5; attempt++) {
    const latest = await QueueTicket.findOne({ serviceId: service._id, dayKey })
      .sort({ sequenceNumber: -1 })
      .select('sequenceNumber')
      .lean();

    const nextSeq = (latest?.sequenceNumber || 0) + 1 + attempt;
    const ticketNumber = `${service.code}-${String(nextSeq).padStart(3, '0')}`;

    try {
      created = await QueueTicket.create({
        ticketNumber,
        dayKey,
        sequenceNumber: nextSeq,
        serviceId: service._id,
        userId,
        appointmentId,
        customerName,
        customerEmail,
        customerPhone,
        notes,
        priority,
        priorityWeight,
        status: 'waiting',
        estimatedWaitMinutes: metrics?.estimatedWaitMinutes || service.avgServiceMinutes,
      });
      break;
    } catch (err) {
      if (err?.code !== 11000 || attempt === 4) {
        throw err;
      }
    }
  }

  const position = await computeTicketPositionAndWait(created);
  created.estimatedWaitMinutes = position.estimatedWaitMinutes;
  await created.save();

  await createUserNotification({
    userId,
    title: `Queue Token ${created.ticketNumber} Issued`,
    message: `You joined ${service.name}. Current queue rank: #${position.queueRank} (est. ${position.estimatedWaitMinutes} min).`,
    type: 'queue_joined',
    relatedCode: created.ticketNumber,
  });

  const populated = await QueueTicket.findById(created._id).populate('serviceId').lean();
  broadcastEvent('queue:updated', {
    action: 'joined',
    serviceId: service._id.toString(),
    ticketNumber: created.ticketNumber,
  });

  return {
    ticket: populated,
    ...position,
  };
}

export async function generateTimeSlots(service, dateStr, now = new Date()) {
  if (!service || !service.isActive) return [];

  const targetDate = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(targetDate.getTime())) {
    throw createHttpError(400, 'Invalid date format. Use YYYY-MM-DD.');
  }

  const dayOfWeek = targetDate.getDay();
  const workingDays = service.operatingHours?.workingDays || [1, 2, 3, 4, 5, 6];
  if (!workingDays.includes(dayOfWeek)) {
    return [];
  }

  const startMins = timeStringToMinutes(service.operatingHours?.start || '09:00');
  const endMins = timeStringToMinutes(service.operatingHours?.end || '18:00');
  const duration = Math.max(5, service.slotDurationMinutes || 20);
  const totalCapacity = Math.max(1, service.countersCount || 1);

  const existingBookings = await Appointment.find({
    serviceId: service._id,
    date: dateStr,
    status: { $in: ['confirmed', 'checked_in'] },
  })
    .select('startTime')
    .lean();

  const bookedCountByStart = new Map();
  for (const booking of existingBookings) {
    bookedCountByStart.set(booking.startTime, (bookedCountByStart.get(booking.startTime) || 0) + 1);
  }

  const todayKey = getDayKey(now);
  const currentMinutesToday = now.getHours() * 60 + now.getMinutes();

  const slots = [];
  for (let mins = startMins; mins + duration <= endMins; mins += duration) {
    const startTime = minutesToTimeString(mins);
    const endTime = minutesToTimeString(mins + duration);
    const bookedCount = bookedCountByStart.get(startTime) || 0;
    const remainingCapacity = Math.max(0, totalCapacity - bookedCount);
    const isPastSlot = dateStr < todayKey || (dateStr === todayKey && mins <= currentMinutesToday + 5);

    slots.push({
      startTime,
      endTime,
      bookedCount,
      totalCapacity,
      remainingCapacity,
      isPast: isPastSlot,
      available: !isPastSlot && remainingCapacity > 0,
    });
  }

  return slots;
}

export async function generateConfirmationCode() {
  for (let i = 0; i < 6; i++) {
    const code = `QW-${crypto.randomBytes(3).toString('hex').toUpperCase().slice(0, 5)}`;
    const exists = await Appointment.exists({ confirmationCode: code });
    if (!exists) return code;
  }
  return `QW-${Date.now().toString(36).toUpperCase().slice(-5)}`;
}

export async function callNextTicketForCounter({ counterId, serviceId = null, actorUserId = null }) {
  const counter = await Counter.findById(counterId);
  if (!counter) {
    throw createHttpError(404, 'Counter not found.');
  }
  if (counter.status !== 'open') {
    throw createHttpError(409, `${counter.name} is currently ${counter.status}. Open the counter first.`);
  }

  if (counter.currentTicketId) {
    const activeTicket = await QueueTicket.findById(counter.currentTicketId);
    if (activeTicket && ['called', 'serving'].includes(activeTicket.status)) {
      throw createHttpError(
        409,
        `${counter.name} is still handling ${activeTicket.ticketNumber}. Complete or release it before calling the next ticket.`
      );
    }
  }

  const allowedServiceIds = serviceId
    ? [serviceId]
    : counter.serviceIds.map((id) => id.toString());

  if (allowedServiceIds.length === 0) {
    throw createHttpError(400, `${counter.name} has no assigned services.`);
  }

  const dayKey = getDayKey();
  const nextTicket = await QueueTicket.findOne({
    dayKey,
    status: 'waiting',
    serviceId: { $in: allowedServiceIds },
  }).sort({ priorityWeight: -1, sequenceNumber: 1 });

  if (!nextTicket) {
    throw createHttpError(404, 'No waiting tickets found for this counter.');
  }

  const now = new Date();
  const actualWaitMinutes = Math.max(0, Math.round((now.getTime() - nextTicket.joinedAt.getTime()) / 60000));

  nextTicket.status = 'called';
  nextTicket.counterId = counter._id;
  nextTicket.counterName = counter.name;
  nextTicket.calledByUserId = actorUserId;
  nextTicket.calledAt = now;
  nextTicket.actualWaitMinutes = actualWaitMinutes;
  await nextTicket.save();

  counter.currentTicketId = nextTicket._id;
  counter.lastCalledAt = now;
  await counter.save();

  await createUserNotification({
    userId: nextTicket.userId,
    title: `Now Calling ${nextTicket.ticketNumber}`,
    message: `Please proceed immediately to ${counter.name} (${counter.location}).`,
    type: 'queue_called',
    relatedCode: nextTicket.ticketNumber,
  });

  const populatedTicket = await QueueTicket.findById(nextTicket._id)
    .populate('serviceId')
    .populate('counterId')
    .lean();

  broadcastEvent('ticket:called', {
    ticketNumber: nextTicket.ticketNumber,
    counterName: counter.name,
    location: counter.location,
    serviceId: nextTicket.serviceId.toString(),
  });
  broadcastEvent('queue:updated', {
    action: 'called',
    ticketId: nextTicket._id.toString(),
    counterId: counter._id.toString(),
  });

  return populatedTicket;
}

export async function updateTicketLifecycle({ ticketId, nextStatus, actorUserId = null }) {
  const ticket = await QueueTicket.findById(ticketId);
  if (!ticket) {
    throw createHttpError(404, 'Queue ticket not found.');
  }

  const allowedTransitions = {
    waiting: ['called', 'cancelled', 'skipped'],
    called: ['serving', 'completed', 'no_show', 'skipped', 'waiting', 'cancelled'],
    serving: ['completed', 'skipped', 'no_show'],
    skipped: ['waiting', 'called'],
    completed: [],
    no_show: ['waiting'],
    cancelled: [],
  };

  if (!allowedTransitions[ticket.status]?.includes(nextStatus)) {
    throw createHttpError(
      400,
      `Cannot transition ticket ${ticket.ticketNumber} from "${ticket.status}" to "${nextStatus}".`
    );
  }

  const now = new Date();
  if (nextStatus === 'serving') {
    ticket.servingStartedAt = now;
    if (!ticket.calledAt) ticket.calledAt = now;
    if (ticket.actualWaitMinutes == null) {
      ticket.actualWaitMinutes = Math.max(0, Math.round((now.getTime() - ticket.joinedAt.getTime()) / 60000));
    }
  } else if (nextStatus === 'completed') {
    ticket.completedAt = now;
    const startRef = ticket.servingStartedAt || ticket.calledAt || ticket.joinedAt;
    ticket.actualServiceMinutes = Math.max(1, Math.round((now.getTime() - startRef.getTime()) / 60000));
    if (ticket.appointmentId) {
      await Appointment.findByIdAndUpdate(ticket.appointmentId, { status: 'completed' });
    }
    await createUserNotification({
      userId: ticket.userId,
      title: `Visit Completed (${ticket.ticketNumber})`,
      message: 'Thank you for visiting QueueWise. Your service session is now marked complete.',
      type: 'queue_completed',
      relatedCode: ticket.ticketNumber,
    });
  } else if (nextStatus === 'no_show') {
    if (ticket.appointmentId) {
      await Appointment.findByIdAndUpdate(ticket.appointmentId, { status: 'no_show' });
    }
  } else if (nextStatus === 'waiting') {
    ticket.counterId = null;
    ticket.counterName = '';
    ticket.calledAt = null;
    ticket.servingStartedAt = null;
  }

  ticket.status = nextStatus;
  if (actorUserId) ticket.calledByUserId = actorUserId;
  await ticket.save();

  if (['completed', 'no_show', 'skipped', 'cancelled', 'waiting'].includes(nextStatus)) {
    await Counter.updateMany(
      { currentTicketId: ticket._id },
      { $set: { currentTicketId: null } }
    );
  }

  broadcastEvent('queue:updated', {
    action: nextStatus,
    ticketId: ticket._id.toString(),
    ticketNumber: ticket.ticketNumber,
    serviceId: ticket.serviceId.toString(),
  });

  return QueueTicket.findById(ticket._id).populate('serviceId').populate('counterId').lean();
}
