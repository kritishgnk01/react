import mongoose from 'mongoose';

const queueTicketSchema = new mongoose.Schema(
  {
    ticketNumber: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
      index: true,
    },
    dayKey: {
      type: String,
      required: true,
      index: true,
    },
    sequenceNumber: {
      type: Number,
      required: true,
    },
    serviceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Service',
      required: true,
      index: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    appointmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Appointment',
      default: null,
    },
    customerName: {
      type: String,
      required: true,
      trim: true,
    },
    customerEmail: {
      type: String,
      trim: true,
      lowercase: true,
      default: '',
    },
    customerPhone: {
      type: String,
      trim: true,
      default: '',
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 300,
      default: '',
    },
    priority: {
      type: String,
      enum: ['standard', 'appointment', 'priority', 'urgent'],
      default: 'standard',
    },
    priorityWeight: {
      type: Number,
      default: 0,
      index: true,
    },
    status: {
      type: String,
      enum: ['waiting', 'called', 'serving', 'completed', 'skipped', 'no_show', 'cancelled'],
      default: 'waiting',
      index: true,
    },
    counterId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Counter',
      default: null,
    },
    counterName: {
      type: String,
      default: '',
    },
    calledByUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    estimatedWaitMinutes: {
      type: Number,
      default: 0,
    },
    joinedAt: {
      type: Date,
      default: Date.now,
    },
    calledAt: {
      type: Date,
      default: null,
    },
    servingStartedAt: {
      type: Date,
      default: null,
    },
    completedAt: {
      type: Date,
      default: null,
    },
    actualWaitMinutes: {
      type: Number,
      default: null,
    },
    actualServiceMinutes: {
      type: Number,
      default: null,
    },
    recallCount: {
      type: Number,
      default: 0,
    },
  },
  { timestamps: true }
);

queueTicketSchema.index({ dayKey: 1, serviceId: 1, sequenceNumber: 1 }, { unique: true });
queueTicketSchema.index({ dayKey: 1, ticketNumber: 1 }, { unique: true });

export const QueueTicket =
  mongoose.models.QueueTicket || mongoose.model('QueueTicket', queueTicketSchema);
