export type UserRole = 'customer' | 'staff' | 'admin';

export interface User {
  id: string;
  name: string;
  email: string;
  phone?: string;
  role: UserRole;
  assignedServiceIds?: string[];
  isActive: boolean;
  lastLoginAt?: string;
  createdAt?: string;
}

export interface ServiceMetrics {
  waitingCount: number;
  servingCount: number;
  openCounters: number;
  effectiveCounters: number;
  dynamicAvgMinutes: number;
  estimatedWaitMinutes: number;
}

export interface Service {
  _id: string;
  name: string;
  code: string;
  category: string;
  description: string;
  avgServiceMinutes: number;
  slotDurationMinutes: number;
  countersCount: number;
  dailyCapacity: number;
  operatingHours: {
    start: string;
    end: string;
    workingDays: number[];
  };
  colorAccent: string;
  icon: string;
  isActive: boolean;
  metrics?: ServiceMetrics;
}

export interface Counter {
  _id: string;
  name: string;
  code: string;
  location: string;
  serviceIds: Array<Pick<Service, '_id' | 'name' | 'code' | 'colorAccent'>>;
  status: 'open' | 'paused' | 'closed';
  currentTicketId?: QueueTicket | null;
  lastCalledAt?: string | null;
}

export type TicketStatus =
  | 'waiting'
  | 'called'
  | 'serving'
  | 'completed'
  | 'skipped'
  | 'no_show'
  | 'cancelled';

export interface QueueTicket {
  _id: string;
  ticketNumber: string;
  dayKey: string;
  sequenceNumber: number;
  serviceId: Service | string;
  userId?: string | null;
  appointmentId?: string | null;
  customerName: string;
  customerEmail?: string;
  customerPhone?: string;
  notes?: string;
  priority: 'standard' | 'appointment' | 'priority' | 'urgent';
  priorityWeight: number;
  status: TicketStatus;
  counterId?: Counter | string | null;
  counterName?: string;
  estimatedWaitMinutes: number;
  positionAhead?: number;
  queueRank?: number | null;
  joinedAt: string;
  calledAt?: string | null;
  servingStartedAt?: string | null;
  completedAt?: string | null;
  actualWaitMinutes?: number | null;
  actualServiceMinutes?: number | null;
  recallCount?: number;
}

export interface TimeSlot {
  startTime: string;
  endTime: string;
  bookedCount: number;
  totalCapacity: number;
  remainingCapacity: number;
  isPast: boolean;
  available: boolean;
}

export interface Appointment {
  _id: string;
  confirmationCode: string;
  serviceId: Service | string;
  userId?: string | null;
  customerName: string;
  customerEmail: string;
  customerPhone?: string;
  date: string;
  startTime: string;
  endTime: string;
  notes?: string;
  status: 'confirmed' | 'checked_in' | 'completed' | 'cancelled' | 'no_show';
  queueTicketId?: Partial<QueueTicket> | string | null;
  checkedInAt?: string | null;
  createdAt?: string;
}

export interface AppNotification {
  _id: string;
  title: string;
  message: string;
  type: string;
  relatedCode?: string;
  isRead: boolean;
  createdAt: string;
}

export interface HealthResponse {
  ok: boolean;
  service: string;
  timestamp: string;
  database: {
    connected: boolean;
    readyState: number;
    configured: boolean;
    status: string;
    lastError: string | null;
    dbName: string | null;
  };
  gemini: {
    configured: boolean;
    model: string;
  };
  realtimeClients: number;
}

export interface AnalyticsResponse {
  dayKey: string;
  kpis: {
    totalTicketsToday: number;
    waitingCount: number;
    servingCount: number;
    completedCount: number;
    noShowCount: number;
    appointmentsToday: number;
    checkedInAppointments: number;
    avgActualWaitMinutes: number;
    avgServiceDurationMinutes: number;
    activeServices: number;
    openCounters: number;
    totalCounters: number;
  };
  hourlyTraffic: Array<{ hour: string; tickets: number; appointments: number }>;
  serviceBreakdown: Array<{
    serviceId: string;
    name: string;
    code: string;
    colorAccent: string;
    total: number;
    waiting: number;
    completed: number;
  }>;
}
