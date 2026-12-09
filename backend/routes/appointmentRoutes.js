import { Router } from 'express';
import { z } from 'zod';
import { Service } from '../models/Service.js';
import { Appointment } from '../models/Appointment.js';
import { requireDatabase } from '../middleware/dbCheck.js';
import { optionalAuth, requireAuth, requireRole } from '../middleware/auth.js';
import {
  createUserNotification,
  generateConfirmationCode,
  generateTimeSlots,
  issueQueueTicket,
  minutesToTimeString,
  timeStringToMinutes,
} from '../services/queueEngine.js';
import { broadcastEvent } from '../services/sseService.js';

const router = Router();

const createAppointmentSchema = z.object({
  serviceId: z.string().min(1),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD'),
  startTime: z.string().regex(/^\d{2}:\d{2}$/, 'Start time must be HH:mm'),
  customerName: z.string().trim().min(2).max(100).optional(),
  customerEmail: z.string().trim().email().optional(),
  customerPhone: z.string().trim().max(30).optional().default(''),
  notes: z.string().trim().max(400).optional().default(''),
});

// Get available appointment slots for a service & date
router.get('/slots', requireDatabase, async (req, res, next) => {
  try {
    const { serviceId, date } = req.query;
    if (!serviceId || !date) {
      return res.status(400).json({ error: 'Both serviceId and date (YYYY-MM-DD) are required.' });
    }
    const service = await Service.findById(serviceId).lean();
    if (!service || !service.isActive) {
      return res.status(404).json({ error: 'Service not found or inactive.' });
    }
    const slots = await generateTimeSlots(service, String(date));
    return res.json({ service, date, slots });
  } catch (err) {
    return next(err);
  }
});

// Public lookup by confirmation code
router.get('/track/:code', requireDatabase, async (req, res, next) => {
  try {
    const code = req.params.code.trim().toUpperCase();
    const appointment = await Appointment.findOne({ confirmationCode: code })
      .populate('serviceId', 'name code colorAccent slotDurationMinutes')
      .populate('queueTicketId', 'ticketNumber status counterName estimatedWaitMinutes')
      .lean();

    if (!appointment) {
      return res.status(404).json({ error: `No appointment found for confirmation code "${code}".` });
    }
    return res.json({ appointment });
  } catch (err) {
    return next(err);
  }
});

// Book a new appointment
router.post('/', requireDatabase, optionalAuth, async (req, res, next) => {
  try {
    const data = createAppointmentSchema.parse(req.body);
    const service = await Service.findById(data.serviceId);
    if (!service || !service.isActive) {
      return res.status(404).json({ error: 'Selected service is not available.' });
    }

    const customerName = data.customerName || req.user?.name;
    const customerEmail = (data.customerEmail || req.user?.email || '').toLowerCase();
    if (!customerName || !customerEmail) {
      return res.status(400).json({ error: 'Customer name and email are required.' });
    }

    const slots = await generateTimeSlots(service, data.date);
    const selectedSlot = slots.find((s) => s.startTime === data.startTime);
    if (!selectedSlot) {
      return res.status(400).json({ error: 'Selected time slot is outside operating hours.' });
    }
    if (!selectedSlot.available) {
      return res.status(409).json({
        error: selectedSlot.isPast
          ? 'Cannot book a time slot that has already passed.'
          : 'This time slot is now fully booked. Please choose another time.',
      });
    }

    const confirmationCode = await generateConfirmationCode();
    const endTime = minutesToTimeString(
      timeStringToMinutes(data.startTime) + (service.slotDurationMinutes || 20)
    );

    const created = await Appointment.create({
      confirmationCode,
      serviceId: service._id,
      userId: req.user?._id || null,
      customerName,
      customerEmail,
      customerPhone: data.customerPhone || req.user?.phone || '',
      date: data.date,
      startTime: data.startTime,
      endTime,
      notes: data.notes,
      status: 'confirmed',
    });

    await createUserNotification({
      userId: req.user?._id,
      title: `Appointment Confirmed (${confirmationCode})`,
      message: `${service.name} scheduled on ${data.date} at ${data.startTime}.`,
      type: 'appointment_confirmed',
      relatedCode: confirmationCode,
    });

    const populated = await Appointment.findById(created._id)
      .populate('serviceId', 'name code colorAccent slotDurationMinutes')
      .lean();

    broadcastEvent('appointment:updated', {
      action: 'created',
      appointmentId: created._id.toString(),
      date: data.date,
    });

    return res.status(201).json({ appointment: populated });
  } catch (err) {
    return next(err);
  }
});

// Logged-in customer's appointments
router.get('/my', requireDatabase, requireAuth, async (req, res, next) => {
  try {
    const appointments = await Appointment.find({
      $or: [{ userId: req.user._id }, { customerEmail: req.user.email }],
    })
      .populate('serviceId', 'name code colorAccent slotDurationMinutes')
      .populate('queueTicketId', 'ticketNumber status counterName estimatedWaitMinutes')
      .sort({ date: -1, startTime: 1 })
      .lean();

    res.json({ appointments });
  } catch (err) {
    next(err);
  }
});

// Admin / Staff list all appointments
router.get('/', requireDatabase, requireAuth, requireRole('admin', 'staff'), async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.date) filter.date = req.query.date;
    if (req.query.status) filter.status = req.query.status;
    if (req.query.serviceId) filter.serviceId = req.query.serviceId;

    const appointments = await Appointment.find(filter)
      .populate('serviceId', 'name code colorAccent')
      .populate('queueTicketId', 'ticketNumber status counterName')
      .sort({ date: 1, startTime: 1 })
      .limit(200)
      .lean();

    res.json({ appointments });
  } catch (err) {
    next(err);
  }
});

// Check-in an appointment -> issues a prioritized live QueueTicket!
router.post('/:id/checkin', requireDatabase, requireAuth, async (req, res, next) => {
  try {
    const appointment = await Appointment.findById(req.params.id);
    if (!appointment) {
      return res.status(404).json({ error: 'Appointment not found.' });
    }

    const isOperator = ['admin', 'staff'].includes(req.user.role);
    const isOwner =
      (appointment.userId && appointment.userId.toString() === req.user._id.toString()) ||
      appointment.customerEmail === req.user.email;

    if (!isOperator && !isOwner) {
      return res.status(403).json({ error: 'Not authorized to check in this appointment.' });
    }

    if (appointment.status !== 'confirmed') {
      return res.status(400).json({
        error: `Cannot check in an appointment with status "${appointment.status}".`,
      });
    }

    const ticketResult = await issueQueueTicket({
      serviceId: appointment.serviceId,
      userId: appointment.userId || req.user._id,
      appointmentId: appointment._id,
      customerName: appointment.customerName,
      customerEmail: appointment.customerEmail,
      customerPhone: appointment.customerPhone,
      priority: 'appointment',
      notes: `Appointment ${appointment.confirmationCode} (${appointment.startTime})`,
    });

    appointment.status = 'checked_in';
    appointment.queueTicketId = ticketResult.ticket._id;
    appointment.checkedInAt = new Date();
    await appointment.save();

    const updatedAppointment = await Appointment.findById(appointment._id)
      .populate('serviceId', 'name code colorAccent')
      .populate('queueTicketId', 'ticketNumber status counterName estimatedWaitMinutes')
      .lean();

    broadcastEvent('appointment:updated', {
      action: 'checked_in',
      appointmentId: appointment._id.toString(),
    });

    return res.json({
      appointment: updatedAppointment,
      ticket: ticketResult.ticket,
      queueRank: ticketResult.queueRank,
    });
  } catch (err) {
    return next(err);
  }
});

// Reschedule appointment
router.patch('/:id/reschedule', requireDatabase, requireAuth, async (req, res, next) => {
  try {
    const schema = z.object({
      date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      startTime: z.string().regex(/^\d{2}:\d{2}$/),
    });
    const { date, startTime } = schema.parse(req.body);

    const appointment = await Appointment.findById(req.params.id);
    if (!appointment) {
      return res.status(404).json({ error: 'Appointment not found.' });
    }

    const isOperator = ['admin', 'staff'].includes(req.user.role);
    const isOwner =
      (appointment.userId && appointment.userId.toString() === req.user._id.toString()) ||
      appointment.customerEmail === req.user.email;

    if (!isOperator && !isOwner) {
      return res.status(403).json({ error: 'Not authorized to reschedule this appointment.' });
    }
    if (appointment.status !== 'confirmed') {
      return res.status(400).json({ error: 'Only confirmed appointments can be rescheduled.' });
    }

    const service = await Service.findById(appointment.serviceId);
    const slots = await generateTimeSlots(service, date);
    const selectedSlot = slots.find((s) => s.startTime === startTime);
    if (!selectedSlot || !selectedSlot.available) {
      return res.status(409).json({ error: 'Selected new slot is unavailable.' });
    }

    appointment.date = date;
    appointment.startTime = startTime;
    appointment.endTime = selectedSlot.endTime;
    await appointment.save();

    await createUserNotification({
      userId: appointment.userId,
      title: `Appointment Rescheduled (${appointment.confirmationCode})`,
      message: `Moved to ${date} at ${startTime}.`,
      type: 'appointment_updated',
      relatedCode: appointment.confirmationCode,
    });

    const populated = await Appointment.findById(appointment._id)
      .populate('serviceId', 'name code colorAccent')
      .lean();

    broadcastEvent('appointment:updated', {
      action: 'rescheduled',
      appointmentId: appointment._id.toString(),
    });

    return res.json({ appointment: populated });
  } catch (err) {
    return next(err);
  }
});

// Cancel appointment
router.patch('/:id/cancel', requireDatabase, requireAuth, async (req, res, next) => {
  try {
    const appointment = await Appointment.findById(req.params.id);
    if (!appointment) {
      return res.status(404).json({ error: 'Appointment not found.' });
    }

    const isOperator = ['admin', 'staff'].includes(req.user.role);
    const isOwner =
      (appointment.userId && appointment.userId.toString() === req.user._id.toString()) ||
      appointment.customerEmail === req.user.email;

    if (!isOperator && !isOwner) {
      return res.status(403).json({ error: 'Not authorized to cancel this appointment.' });
    }

    if (['cancelled', 'completed'].includes(appointment.status)) {
      return res.status(400).json({ error: `Appointment is already ${appointment.status}.` });
    }

    appointment.status = 'cancelled';
    await appointment.save();

    broadcastEvent('appointment:updated', {
      action: 'cancelled',
      appointmentId: appointment._id.toString(),
    });

    return res.json({ appointment });
  } catch (err) {
    return next(err);
  }
});

export default router;
