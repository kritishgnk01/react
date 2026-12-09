import { beforeEach, describe, expect, it, vi } from 'vitest';
import mongoose from 'mongoose';

vi.mock('../config/db.js', () => ({
  getDbStatus: () => ({ connected: true, readyState: 1, configured: true, status: 'connected' }),
  connectDatabase: vi.fn(async () => true),
}));

import { Service } from '../models/Service.js';
import { Counter } from '../models/Counter.js';
import { QueueTicket } from '../models/QueueTicket.js';
import { Notification } from '../models/Notification.js';
import {
  callNextTicketForCounter,
  issueQueueTicket,
  updateTicketLifecycle,
} from '../services/queueEngine.js';

describe('QueueWise Queue Engine Lifecycle', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('issues sequential ticket numbers with dynamic estimated wait', async () => {
    const serviceId = new mongoose.Types.ObjectId();
    const serviceDoc = {
      _id: serviceId,
      name: 'Priority Express',
      code: 'PE',
      avgServiceMinutes: 5,
      countersCount: 2,
      dailyCapacity: 100,
      isActive: true,
    };

    vi.spyOn(Service, 'findById')
      .mockResolvedValueOnce(serviceDoc)
      .mockReturnValueOnce({ lean: async () => serviceDoc });
    vi.spyOn(QueueTicket, 'countDocuments')
      .mockResolvedValueOnce(2) // daily capacity check
      .mockResolvedValueOnce(2) // waiting count in computeServiceMetrics
      .mockResolvedValueOnce(1) // serving count
      .mockResolvedValueOnce(2) // aheadCount in computeTicketPositionAndWait
      .mockResolvedValueOnce(2) // waiting count in computeTicketPositionAndWait -> computeServiceMetrics
      .mockResolvedValueOnce(1); // serving count in computeTicketPositionAndWait -> computeServiceMetrics
    vi.spyOn(Counter, 'countDocuments').mockResolvedValue(2);
    vi.spyOn(QueueTicket, 'find').mockReturnValue({
      select: () => ({ sort: () => ({ limit: () => ({ lean: async () => [] }) }) }),
    });
    vi.spyOn(QueueTicket, 'findOne').mockReturnValue({
      sort: () => ({ select: () => ({ lean: async () => ({ sequenceNumber: 4 }) }) }),
    });

    const createdDoc = {
      _id: new mongoose.Types.ObjectId(),
      ticketNumber: 'PE-005',
      dayKey: '2026-12-09',
      sequenceNumber: 5,
      serviceId,
      priority: 'standard',
      priorityWeight: 0,
      status: 'waiting',
      estimatedWaitMinutes: 5,
      save: vi.fn(async () => {}),
    };

    vi.spyOn(QueueTicket, 'create').mockResolvedValue(createdDoc);
    vi.spyOn(Notification, 'create').mockResolvedValue({});
    vi.spyOn(QueueTicket, 'findById').mockReturnValue({
      populate: () => ({ lean: async () => ({ ...createdDoc, serviceId: serviceDoc }) }),
    });

    const result = await issueQueueTicket({
      serviceId: serviceId.toString(),
      customerName: 'Jordan Lee',
      priority: 'standard',
    });

    expect(result.ticket.ticketNumber).toBe('PE-005');
    expect(result.queueRank).toBe(3);
    expect(result.estimatedWaitMinutes).toBe(8);
  });

  it('calls highest-priority waiting ticket for an open counter and updates status lifecycle', async () => {
    const counterId = new mongoose.Types.ObjectId();
    const serviceId = new mongoose.Types.ObjectId();
    const ticketId = new mongoose.Types.ObjectId();

    const counterDoc = {
      _id: counterId,
      name: 'Counter 01',
      location: 'Atrium North',
      status: 'open',
      currentTicketId: null,
      serviceIds: [serviceId],
      save: vi.fn(async () => {}),
    };

    const ticketDoc = {
      _id: ticketId,
      ticketNumber: 'GC-010',
      serviceId,
      userId: null,
      status: 'waiting',
      joinedAt: new Date(Date.now() - 5 * 60000),
      save: vi.fn(async () => {}),
    };

    vi.spyOn(Counter, 'findById').mockResolvedValue(counterDoc);
    vi.spyOn(QueueTicket, 'findOne').mockReturnValue({
      sort: vi.fn().mockResolvedValue(ticketDoc),
    });
    vi.spyOn(QueueTicket, 'findById').mockImplementation(() => ({
      populate: () => ({
        populate: () => ({
          lean: async () => ({
            ...ticketDoc,
            status: ticketDoc.status,
            counterName: counterDoc.name,
          }),
        }),
      }),
    }));

    const called = await callNextTicketForCounter({ counterId: counterId.toString() });
    expect(called.status).toBe('called');
    expect(called.counterName).toBe('Counter 01');

    // Now test transitioning called -> completed
    vi.spyOn(QueueTicket, 'findById')
      .mockResolvedValueOnce(ticketDoc)
      .mockReturnValueOnce({
        populate: () => ({
          populate: () => ({
            lean: async () => ({ ...ticketDoc, status: 'completed' }),
          }),
        }),
      });
    vi.spyOn(Counter, 'updateMany').mockResolvedValue({});

    const completed = await updateTicketLifecycle({
      ticketId: ticketId.toString(),
      nextStatus: 'completed',
    });
    expect(completed.status).toBe('completed');
    expect(ticketDoc.actualServiceMinutes).toBeGreaterThanOrEqual(1);
  });

  it('rejects invalid state transitions cleanly', async () => {
    const ticketId = new mongoose.Types.ObjectId();
    vi.spyOn(QueueTicket, 'findById').mockResolvedValue({
      _id: ticketId,
      ticketNumber: 'GC-099',
      status: 'completed',
    });

    await expect(
      updateTicketLifecycle({ ticketId: ticketId.toString(), nextStatus: 'waiting' })
    ).rejects.toThrow(/Cannot transition ticket GC-099/);
  });
});
