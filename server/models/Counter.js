import mongoose from 'mongoose';

const counterSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    code: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
    },
    location: {
      type: String,
      default: 'Main Hall · Ground Level',
      trim: true,
    },
    serviceIds: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Service',
      },
    ],
    staffUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    status: {
      type: String,
      enum: ['open', 'paused', 'closed'],
      default: 'open',
      index: true,
    },
    currentTicketId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'QueueTicket',
      default: null,
    },
    lastCalledAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

export const Counter = mongoose.models.Counter || mongoose.model('Counter', counterSchema);
