import mongoose from 'mongoose';

const serviceSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    code: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
      trim: true,
      minlength: 1,
      maxlength: 6,
    },
    category: {
      type: String,
      default: 'General',
      trim: true,
    },
    description: {
      type: String,
      required: true,
      trim: true,
      maxlength: 500,
    },
    avgServiceMinutes: {
      type: Number,
      default: 10,
      min: 1,
      max: 180,
    },
    slotDurationMinutes: {
      type: Number,
      default: 20,
      min: 5,
      max: 180,
    },
    countersCount: {
      type: Number,
      default: 2,
      min: 1,
      max: 20,
    },
    dailyCapacity: {
      type: Number,
      default: 120,
      min: 1,
      max: 2000,
    },
    operatingHours: {
      start: { type: String, default: '09:00' },
      end: { type: String, default: '18:00' },
      workingDays: {
        type: [Number],
        default: [1, 2, 3, 4, 5, 6], // 0=Sun .. 6=Sat
      },
    },
    colorAccent: {
      type: String,
      default: '#2563EB',
    },
    icon: {
      type: String,
      default: 'Layers',
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
  },
  { timestamps: true }
);

export const Service = mongoose.models.Service || mongoose.model('Service', serviceSchema);
