import { getEnv } from '../config/env.js';
import { User } from '../models/User.js';
import { Service } from '../models/Service.js';
import { Counter } from '../models/Counter.js';
import { QueueTicket } from '../models/QueueTicket.js';
import { Appointment } from '../models/Appointment.js';
import { getDayKey } from './queueEngine.js';

export async function seedDatabase({ forceDemoTickets = false } = {}) {
  const env = getEnv();
  const createdSummary = {
    usersCreated: 0,
    servicesCreated: 0,
    countersCreated: 0,
    ticketsCreated: 0,
    appointmentsCreated: 0,
  };

  // 1. Seed initial Admin, Staff, and Demo Customer accounts if none exist
  let adminUser = await User.findOne({ email: env.initialAdminEmail });
  if (!adminUser) {
    adminUser = await User.create({
      name: env.initialAdminName,
      email: env.initialAdminEmail,
      phone: '+1 (555) 010-9900',
      passwordHash: await User.hashPassword(env.initialAdminPassword),
      role: 'admin',
    });
    createdSummary.usersCreated += 1;
  }

  let demoUser = await User.findOne({ email: env.demoUserEmail });
  if (!demoUser) {
    demoUser = await User.create({
      name: env.demoUserName,
      email: env.demoUserEmail,
      phone: '+1 (555) 234-5678',
      passwordHash: await User.hashPassword(env.demoUserPassword),
      role: 'customer',
    });
    createdSummary.usersCreated += 1;
  }

  // 2. Seed Services if none exist
  let services = await Service.find();
  if (services.length === 0) {
    const defaultServices = [
      {
        name: 'General Consultation',
        code: 'GC',
        category: 'Consultation',
        description: 'Comprehensive in-person consultation, intake assessment, and advisory session.',
        avgServiceMinutes: 12,
        slotDurationMinutes: 20,
        countersCount: 2,
        dailyCapacity: 150,
        operatingHours: { start: '08:00', end: '20:00', workingDays: [0, 1, 2, 3, 4, 5, 6] },
        colorAccent: '#2563EB',
        icon: 'Stethoscope',
      },
      {
        name: 'Priority Express Desk',
        code: 'PE',
        category: 'Express',
        description: 'Fast-track drop-off, senior priority, and pre-verified quick turnaround requests.',
        avgServiceMinutes: 5,
        slotDurationMinutes: 15,
        countersCount: 2,
        dailyCapacity: 220,
        operatingHours: { start: '08:00', end: '20:00', workingDays: [0, 1, 2, 3, 4, 5, 6] },
        colorAccent: '#059669',
        icon: 'Zap',
      },
      {
        name: 'Document Verification',
        code: 'DV',
        category: 'Verification',
        description: 'Identity verification, notarized paperwork review, and official clearance stamping.',
        avgServiceMinutes: 9,
        slotDurationMinutes: 20,
        countersCount: 2,
        dailyCapacity: 140,
        operatingHours: { start: '08:30', end: '19:30', workingDays: [0, 1, 2, 3, 4, 5, 6] },
        colorAccent: '#4F46E5',
        icon: 'FileCheck2',
      },
      {
        name: 'Technical & Account Support',
        code: 'TS',
        category: 'Support',
        description: 'Dedicated specialist help for complex troubleshooting, onboarding, and device setup.',
        avgServiceMinutes: 15,
        slotDurationMinutes: 30,
        countersCount: 2,
        dailyCapacity: 100,
        operatingHours: { start: '09:00', end: '19:00', workingDays: [0, 1, 2, 3, 4, 5, 6] },
        colorAccent: '#0284C7',
        icon: 'Headphones',
      },
      {
        name: 'Billing & Financial Services',
        code: 'BF',
        category: 'Finance',
        description: 'Invoice settlement, insurance claims processing, and payment plan configuration.',
        avgServiceMinutes: 8,
        slotDurationMinutes: 20,
        countersCount: 1,
        dailyCapacity: 120,
        operatingHours: { start: '09:00', end: '18:30', workingDays: [0, 1, 2, 3, 4, 5, 6] },
        colorAccent: '#D97706',
        icon: 'Wallet',
      },
    ];

    services = await Service.insertMany(defaultServices);
    createdSummary.servicesCreated = services.length;
  }

  const byCode = Object.fromEntries(services.map((s) => [s.code, s]));

  // 3. Seed Counters if none exist
  let counters = await Counter.find();
  if (counters.length === 0 && services.length > 0) {
    const defaultCounters = [
      {
        name: 'Counter 01',
        code: 'C-01',
        location: 'Atrium North · Desk 1',
        serviceIds: [byCode.GC?._id, byCode.PE?._id].filter(Boolean),
        status: 'open',
      },
      {
        name: 'Counter 02',
        code: 'C-02',
        location: 'Atrium North · Desk 2',
        serviceIds: [byCode.GC?._id, byCode.DV?._id].filter(Boolean),
        status: 'open',
      },
      {
        name: 'Express Pod A',
        code: 'C-03',
        location: 'Express Lane · Pod A',
        serviceIds: [byCode.PE?._id].filter(Boolean),
        status: 'open',
      },
      {
        name: 'Verification Suite 4',
        code: 'C-04',
        location: 'Wing B · Suite 4',
        serviceIds: [byCode.DV?._id, byCode.BF?._id].filter(Boolean),
        status: 'open',
      },
      {
        name: 'Tech Lounge 5',
        code: 'C-05',
        location: 'Innovation Bay · Desk 5',
        serviceIds: [byCode.TS?._id].filter(Boolean),
        status: 'open',
      },
    ];

    counters = await Counter.insertMany(defaultCounters);
    createdSummary.countersCreated = counters.length;
  }

  // 4. Seed realistic live today's queue & appointments if empty
  const dayKey = getDayKey();
  const existingTickets = await QueueTicket.countDocuments();
  if ((existingTickets === 0 || forceDemoTickets) && services.length > 0 && counters.length > 0) {
    const now = new Date();
    const minutesAgo = (m) => new Date(now.getTime() - m * 60000);

    // Clear today's sample only if forceDemoTickets requested
    if (existingTickets === 0) {
      const sampleTickets = [
        {
          ticketNumber: 'GC-001',
          dayKey,
          sequenceNumber: 1,
          serviceId: byCode.GC._id,
          customerName: 'Elena Vance',
          customerEmail: 'elena.v@example.com',
          priority: 'standard',
          priorityWeight: 0,
          status: 'completed',
          counterId: counters[0]._id,
          counterName: counters[0].name,
          joinedAt: minutesAgo(45),
          calledAt: minutesAgo(38),
          servingStartedAt: minutesAgo(37),
          completedAt: minutesAgo(26),
          actualWaitMinutes: 7,
          actualServiceMinutes: 11,
        },
        {
          ticketNumber: 'GC-002',
          dayKey,
          sequenceNumber: 2,
          serviceId: byCode.GC._id,
          customerName: 'Marcus Sterling',
          customerEmail: 'marcus.s@example.com',
          priority: 'appointment',
          priorityWeight: 15,
          status: 'serving',
          counterId: counters[0]._id,
          counterName: counters[0].name,
          joinedAt: minutesAgo(14),
          calledAt: minutesAgo(6),
          servingStartedAt: minutesAgo(5),
          actualWaitMinutes: 8,
        },
        {
          ticketNumber: 'GC-003',
          dayKey,
          sequenceNumber: 3,
          serviceId: byCode.GC._id,
          userId: demoUser._id,
          customerName: demoUser.name,
          customerEmail: demoUser.email,
          priority: 'standard',
          priorityWeight: 0,
          status: 'waiting',
          estimatedWaitMinutes: 12,
          joinedAt: minutesAgo(4),
        },
        {
          ticketNumber: 'PE-001',
          dayKey,
          sequenceNumber: 1,
          serviceId: byCode.PE._id,
          customerName: 'Priya Nair',
          priority: 'priority',
          priorityWeight: 20,
          status: 'called',
          counterId: counters[2]._id,
          counterName: counters[2].name,
          joinedAt: minutesAgo(7),
          calledAt: minutesAgo(1),
          actualWaitMinutes: 6,
        },
        {
          ticketNumber: 'DV-001',
          dayKey,
          sequenceNumber: 1,
          serviceId: byCode.DV._id,
          customerName: 'Daniel Cho',
          priority: 'standard',
          priorityWeight: 0,
          status: 'waiting',
          estimatedWaitMinutes: 9,
          joinedAt: minutesAgo(3),
        },
        {
          ticketNumber: 'TS-001',
          dayKey,
          sequenceNumber: 1,
          serviceId: byCode.TS._id,
          customerName: 'Sophia Alverez',
          priority: 'urgent',
          priorityWeight: 30,
          status: 'waiting',
          estimatedWaitMinutes: 15,
          joinedAt: minutesAgo(2),
        },
      ].filter((t) => t.serviceId);

      const inserted = await QueueTicket.insertMany(sampleTickets);
      createdSummary.ticketsCreated = inserted.length;

      // Link active serving/called tickets onto counters
      const gc002 = inserted.find((t) => t.ticketNumber === 'GC-002');
      const pe001 = inserted.find((t) => t.ticketNumber === 'PE-001');
      if (gc002 && counters[0]) {
        await Counter.findByIdAndUpdate(counters[0]._id, {
          currentTicketId: gc002._id,
          lastCalledAt: gc002.calledAt,
        });
      }
      if (pe001 && counters[2]) {
        await Counter.findByIdAndUpdate(counters[2]._id, {
          currentTicketId: pe001._id,
          lastCalledAt: pe001.calledAt,
        });
      }
    }
  }

  const existingAppointments = await Appointment.countDocuments();
  if (existingAppointments === 0 && services.length > 0) {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const tomorrowKey = getDayKey(tomorrow);

    await Appointment.insertMany([
      {
        confirmationCode: 'QW-2041A',
        serviceId: byCode.GC._id,
        userId: demoUser._id,
        customerName: demoUser.name,
        customerEmail: demoUser.email,
        customerPhone: demoUser.phone,
        date: tomorrowKey,
        startTime: '10:00',
        endTime: '10:20',
        notes: 'Annual review & consultation follow-up.',
        status: 'confirmed',
      },
      {
        confirmationCode: 'QW-3089B',
        serviceId: byCode.DV._id,
        userId: demoUser._id,
        customerName: demoUser.name,
        customerEmail: demoUser.email,
        customerPhone: demoUser.phone,
        date: dayKey,
        startTime: '16:00',
        endTime: '16:20',
        notes: 'Passport & document verification.',
        status: 'confirmed',
      },
    ]);
    createdSummary.appointmentsCreated = 2;
  }

  return createdSummary;
}

export async function ensureInitialSeed() {
  const [userCount, serviceCount] = await Promise.all([
    User.countDocuments(),
    Service.countDocuments(),
  ]);
  if (userCount === 0 || serviceCount === 0) {
    const result = await seedDatabase();
    console.log('[QueueWise Seed] Initial database seed completed:', result);
  }
}
