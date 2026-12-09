import React, { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  BellRing,
  Calendar,
  CheckCircle2,
  Layers,
  Loader2,
  Play,
  Plus,
  ShieldCheck,
  SkipForward,
  UserPlus,
  Users,
  XCircle,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useQueueStream } from '../context/QueueStreamContext';
import type {
  AnalyticsResponse,
  Appointment,
  Counter,
  QueueTicket,
  Service,
  User,
} from '../lib/types';

type AdminTab = 'desk' | 'appointments' | 'services' | 'analytics';

export function AdminDashboardPage() {
  const { user } = useAuth();
  const { version } = useQueueStream();

  const [tab, setTab] = useState<AdminTab>('desk');
  const [services, setServices] = useState<Service[]>([]);
  const [counters, setCounters] = useState<Counter[]>([]);
  const [tickets, setTickets] = useState<QueueTicket[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [analytics, setAnalytics] = useState<AnalyticsResponse | null>(null);
  const [usersList, setUsersList] = useState<User[]>([]);

  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState('');
  const [busyCounterId, setBusyCounterId] = useState<string | null>(null);

  // Create Service form
  const [srvForm, setSrvForm] = useState({
    name: '',
    code: '',
    category: 'Consultation',
    description: '',
    avgServiceMinutes: 10,
    slotDurationMinutes: 20,
    countersCount: 2,
    colorAccent: '#2563EB',
  });

  // Create Counter form
  const [counterForm, setCounterForm] = useState({
    name: '',
    code: '',
    location: 'Main Hall · Floor 1',
    serviceIds: [] as string[],
  });

  // Create Staff User form
  const [staffForm, setStaffForm] = useState({
    name: '',
    email: '',
    password: '',
    role: 'staff' as 'staff' | 'admin',
  });

  const loadAll = useCallback(async () => {
    try {
      const [srvRes, cntRes, tktRes, apptRes, anlRes] = await Promise.all([
        apiRequest<{ services: Service[] }>('/services?all=true'),
        apiRequest<{ counters: Counter[] }>('/counters'),
        apiRequest<{ tickets: QueueTicket[] }>('/queue/active'),
        apiRequest<{ appointments: Appointment[] }>('/appointments'),
        apiRequest<AnalyticsResponse>('/admin/analytics'),
      ]);
      setServices(srvRes.services || []);
      setCounters(cntRes.counters || []);
      setTickets(tktRes.tickets || []);
      setAppointments(apptRes.appointments || []);
      setAnalytics(anlRes);

      if (user?.role === 'admin') {
        const usrRes = await apiRequest<{ users: User[] }>('/admin/users');
        setUsersList(usrRes.users || []);
      }
    } catch {
      // handled cleanly
    } finally {
      setLoading(false);
    }
  }, [user?.role]);

  useEffect(() => {
    loadAll();
  }, [loadAll, version]);

  const handleCallNext = async (counterId: string) => {
    setBusyCounterId(counterId);
    setFeedback('');
    try {
      const res = await apiRequest<{ ticket: QueueTicket }>('/queue/call-next', {
        method: 'POST',
        body: JSON.stringify({ counterId }),
      });
      setFeedback(`Called ticket ${res.ticket.ticketNumber} (${res.ticket.customerName}).`);
      await loadAll();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Unable to call next ticket.');
    } finally {
      setBusyCounterId(null);
    }
  };

  const handleTicketStatus = async (ticketId: string, status: string) => {
    setFeedback('');
    try {
      const res = await apiRequest<{ ticket: QueueTicket }>(`/queue/${ticketId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      setFeedback(`Ticket ${res.ticket.ticketNumber} updated to ${status.replace('_', ' ')}.`);
      await loadAll();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Status update failed.');
    }
  };

  const handleRecall = async (ticketId: string) => {
    try {
      const res = await apiRequest<{ ticket: QueueTicket }>(`/queue/${ticketId}/recall`, {
        method: 'POST',
      });
      setFeedback(`Recalled ${res.ticket.ticketNumber} on Lobby Display.`);
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Recall failed.');
    }
  };

  const handleCounterStatus = async (counterId: string, status: 'open' | 'paused' | 'closed') => {
    try {
      await apiRequest(`/counters/${counterId}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      await loadAll();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Counter update failed.');
    }
  };

  const handleCheckInAppointment = async (apptId: string) => {
    try {
      const res = await apiRequest<{ ticket: QueueTicket }>(`/appointments/${apptId}/checkin`, {
        method: 'POST',
      });
      setFeedback(`Checked in appointment -> Ticket ${res.ticket.ticketNumber} added to priority queue.`);
      await loadAll();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Check-in failed.');
    }
  };

  const handleCancelAppointment = async (apptId: string) => {
    try {
      await apiRequest(`/appointments/${apptId}/cancel`, { method: 'PATCH' });
      await loadAll();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Cancel failed.');
    }
  };

  const handleCreateService = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/services', {
        method: 'POST',
        body: JSON.stringify(srvForm),
      });
      setFeedback(`Service ${srvForm.name} (${srvForm.code.toUpperCase()}) created.`);
      setSrvForm({
        name: '',
        code: '',
        category: 'Consultation',
        description: '',
        avgServiceMinutes: 10,
        slotDurationMinutes: 20,
        countersCount: 2,
        colorAccent: '#2563EB',
      });
      await loadAll();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Create service failed.');
    }
  };

  const handleToggleService = async (srv: Service) => {
    try {
      await apiRequest(`/services/${srv._id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: !srv.isActive }),
      });
      await loadAll();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Toggle failed.');
    }
  };

  const handleCreateCounter = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/counters', {
        method: 'POST',
        body: JSON.stringify(counterForm),
      });
      setFeedback(`Counter ${counterForm.name} created.`);
      setCounterForm({ name: '', code: '', location: 'Main Hall · Floor 1', serviceIds: [] });
      await loadAll();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Create counter failed.');
    }
  };

  const handleCreateStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiRequest('/admin/users', {
        method: 'POST',
        body: JSON.stringify(staffForm),
      });
      setFeedback(`Created ${staffForm.role} account for ${staffForm.email}.`);
      setStaffForm({ name: '', email: '', password: '', role: 'staff' });
      await loadAll();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Create user failed.');
    }
  };

  const waitingTickets = tickets.filter((t) => t.status === 'waiting');
  const maxHourly = Math.max(
    1,
    ...(analytics?.hourlyTraffic || []).map((h) => h.tickets + h.appointments)
  );

  return (
    <div className="bg-light-grid min-h-[calc(100vh-4rem)] px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl space-y-6">
        {/* Top Admin Header */}
        <div className="glass-panel-strong flex flex-wrap items-center justify-between gap-4 rounded-3xl p-6">
          <div className="flex items-center gap-3.5">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-900 text-white shadow-sm">
              <ShieldCheck className="h-6 w-6 text-sky-300" />
            </div>
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-indigo-700">
                QueueWise Operations Console · {user?.role?.toUpperCase()}
              </p>
              <h1 className="text-2xl font-extrabold text-slate-950">
                Live Dispatch & Queue Management
              </h1>
            </div>
          </div>

          {/* KPI Pills */}
          {analytics && (
            <div className="flex flex-wrap gap-2.5">
              <div className="rounded-2xl border border-slate-200 bg-white px-4 py-2 text-center shadow-sm">
                <p className="text-[10px] font-bold uppercase text-slate-500">Waiting</p>
                <p className="font-mono text-lg font-extrabold text-blue-700">
                  {analytics.kpis.waitingCount}
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white px-4 py-2 text-center shadow-sm">
                <p className="text-[10px] font-bold uppercase text-slate-500">Serving</p>
                <p className="font-mono text-lg font-extrabold text-emerald-700">
                  {analytics.kpis.servingCount}
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white px-4 py-2 text-center shadow-sm">
                <p className="text-[10px] font-bold uppercase text-slate-500">Completed</p>
                <p className="font-mono text-lg font-extrabold text-slate-900">
                  {analytics.kpis.completedCount}
                </p>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white px-4 py-2 text-center shadow-sm">
                <p className="text-[10px] font-bold uppercase text-slate-500">Avg Wait</p>
                <p className="font-mono text-lg font-extrabold text-indigo-700">
                  {analytics.kpis.avgActualWaitMinutes}m
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap gap-2">
          {[
            { id: 'desk', label: 'Counter Dispatch Desk', icon: BellRing },
            { id: 'appointments', label: 'Appointments', icon: Calendar },
            { id: 'services', label: 'Services & Counters', icon: Layers },
            { id: 'analytics', label: 'Analytics & Team', icon: BarChart3 },
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id as AdminTab)}
                className={`inline-flex items-center gap-2 rounded-2xl px-4 py-2.5 text-sm font-bold transition ${
                  active
                    ? 'bg-slate-900 text-white shadow-sm'
                    : 'border border-slate-200 bg-white/90 text-slate-700 hover:bg-white'
                }`}
              >
                <Icon className="h-4 w-4" />
                {item.label}
              </button>
            );
          })}
        </div>

        {feedback && (
          <div className="flex items-center justify-between rounded-2xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm font-semibold text-blue-900">
            <span>{feedback}</span>
            <button
              type="button"
              onClick={() => setFeedback('')}
              className="text-xs font-bold text-blue-700 hover:underline"
            >
              Dismiss
            </button>
          </div>
        )}

        {loading ? (
          <div className="glass-panel flex items-center justify-center gap-2 rounded-3xl p-12 text-sm font-semibold text-slate-600">
            <Loader2 className="h-5 w-5 animate-spin text-blue-600" />
            Loading operations console...
          </div>
        ) : (
          <>
            {/* TAB 1: LIVE COUNTER DISPATCH DESK */}
            {tab === 'desk' && (
              <div className="space-y-6">
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                  {counters.map((counter) => {
                    const currentTicket = counter.currentTicketId;
                    return (
                      <div
                        key={counter._id}
                        className="glass-panel-strong flex flex-col justify-between rounded-3xl p-5"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <div>
                              <h3 className="text-base font-extrabold text-slate-950">
                                {counter.name}
                              </h3>
                              <p className="text-xs font-medium text-slate-600">
                                {counter.location}
                              </p>
                            </div>
                            <select
                              value={counter.status}
                              onChange={(e) =>
                                handleCounterStatus(
                                  counter._id,
                                  e.target.value as 'open' | 'paused' | 'closed'
                                )
                              }
                              className={`rounded-xl border px-2.5 py-1 text-xs font-bold ${
                                counter.status === 'open'
                                  ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                                  : counter.status === 'paused'
                                    ? 'border-amber-300 bg-amber-50 text-amber-800'
                                    : 'border-slate-300 bg-slate-100 text-slate-700'
                              }`}
                            >
                              <option value="open">Open</option>
                              <option value="paused">Paused</option>
                              <option value="closed">Closed</option>
                            </select>
                          </div>

                          <div className="mt-2 flex flex-wrap gap-1">
                            {counter.serviceIds.map((s) => (
                              <span
                                key={s._id}
                                className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[10px] font-bold text-slate-700"
                              >
                                {s.code}
                              </span>
                            ))}
                          </div>

                          <div className="mt-4 rounded-2xl border border-slate-200 bg-slate-50/90 p-4">
                            {currentTicket ? (
                              <>
                                <div className="flex items-center justify-between">
                                  <span className="font-mono text-2xl font-extrabold text-blue-700">
                                    {currentTicket.ticketNumber}
                                  </span>
                                  <span className="rounded-full bg-blue-100 px-2.5 py-0.5 text-[11px] font-bold uppercase text-blue-800">
                                    {currentTicket.status}
                                  </span>
                                </div>
                                <p className="mt-1 text-sm font-bold text-slate-900">
                                  {currentTicket.customerName}
                                </p>
                              </>
                            ) : (
                              <p className="py-2 text-center text-xs font-semibold text-slate-500">
                                Counter Idle — Ready for Next Ticket
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="mt-4 space-y-2">
                          {currentTicket ? (
                            <div className="grid grid-cols-2 gap-2">
                              {currentTicket.status === 'called' && (
                                <button
                                  type="button"
                                  onClick={() => handleTicketStatus(currentTicket._id, 'serving')}
                                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-2 text-xs font-bold text-white hover:bg-indigo-700"
                                >
                                  <Play className="h-3.5 w-3.5" />
                                  Start Serving
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => handleTicketStatus(currentTicket._id, 'completed')}
                                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-700"
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                Complete
                              </button>
                              <button
                                type="button"
                                onClick={() => handleRecall(currentTicket._id)}
                                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-800 hover:bg-slate-50"
                              >
                                <BellRing className="h-3.5 w-3.5" />
                                Recall
                              </button>
                              <button
                                type="button"
                                onClick={() => handleTicketStatus(currentTicket._id, 'no_show')}
                                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-white px-3 py-2 text-xs font-bold text-rose-700 hover:bg-rose-50"
                              >
                                <XCircle className="h-3.5 w-3.5" />
                                No Show
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              disabled={counter.status !== 'open' || busyCounterId === counter._id}
                              onClick={() => handleCallNext(counter._id)}
                              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                            >
                              {busyCounterId === counter._id ? (
                                <Loader2 className="h-4 w-4 animate-spin" />
                              ) : (
                                <SkipForward className="h-4 w-4" />
                              )}
                              Call Next Ticket
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Live Waiting Queue Table */}
                <div className="glass-panel-strong rounded-3xl p-6">
                  <h2 className="text-lg font-extrabold text-slate-950">
                    Waiting Queue Line ({waitingTickets.length})
                  </h2>
                  <div className="mt-4 overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead>
                        <tr className="border-b border-slate-200 text-xs font-bold uppercase text-slate-500">
                          <th className="py-3 pr-4">Token</th>
                          <th className="py-3 pr-4">Guest</th>
                          <th className="py-3 pr-4">Service</th>
                          <th className="py-3 pr-4">Priority</th>
                          <th className="py-3 pr-4">Joined</th>
                          <th className="py-3 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {waitingTickets.length === 0 ? (
                          <tr>
                            <td colSpan={6} className="py-6 text-center text-sm font-medium text-slate-500">
                              All clear — no guests waiting in line right now.
                            </td>
                          </tr>
                        ) : (
                          waitingTickets.map((t) => {
                            const srv =
                              typeof t.serviceId === 'object' ? (t.serviceId as Service) : null;
                            return (
                              <tr key={t._id} className="hover:bg-slate-50/70">
                                <td className="py-3 pr-4 font-mono font-extrabold text-slate-950">
                                  {t.ticketNumber}
                                </td>
                                <td className="py-3 pr-4 font-semibold text-slate-800">
                                  {t.customerName}
                                </td>
                                <td className="py-3 pr-4 text-xs font-semibold text-slate-700">
                                  {srv?.name || 'Service'}
                                </td>
                                <td className="py-3 pr-4">
                                  <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold uppercase text-slate-700">
                                    {t.priority}
                                  </span>
                                </td>
                                <td className="py-3 pr-4 text-xs text-slate-600">
                                  {new Date(t.joinedAt).toLocaleTimeString([], {
                                    hour: '2-digit',
                                    minute: '2-digit',
                                  })}
                                </td>
                                <td className="py-3 text-right">
                                  <button
                                    type="button"
                                    onClick={() => handleTicketStatus(t._id, 'cancelled')}
                                    className="rounded-lg border border-rose-200 px-2.5 py-1 text-xs font-bold text-rose-700 hover:bg-rose-50"
                                  >
                                    Cancel
                                  </button>
                                </td>
                              </tr>
                            );
                          })
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: APPOINTMENTS */}
            {tab === 'appointments' && (
              <div className="glass-panel-strong rounded-3xl p-6">
                <h2 className="text-lg font-extrabold text-slate-950">
                  Scheduled Appointments ({appointments.length})
                </h2>
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 text-xs font-bold uppercase text-slate-500">
                        <th className="py-3 pr-4">Code</th>
                        <th className="py-3 pr-4">Guest</th>
                        <th className="py-3 pr-4">Service</th>
                        <th className="py-3 pr-4">Date & Time</th>
                        <th className="py-3 pr-4">Status</th>
                        <th className="py-3 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {appointments.map((appt) => {
                        const srv =
                          typeof appt.serviceId === 'object' ? (appt.serviceId as Service) : null;
                        return (
                          <tr key={appt._id} className="hover:bg-slate-50/70">
                            <td className="py-3 pr-4 font-mono font-extrabold text-slate-950">
                              {appt.confirmationCode}
                            </td>
                            <td className="py-3 pr-4">
                              <p className="font-bold text-slate-900">{appt.customerName}</p>
                              <p className="text-xs text-slate-500">{appt.customerEmail}</p>
                            </td>
                            <td className="py-3 pr-4 text-xs font-semibold text-slate-700">
                              {srv?.name || 'Service'}
                            </td>
                            <td className="py-3 pr-4 text-xs font-semibold text-slate-800">
                              {appt.date} · {appt.startTime}
                            </td>
                            <td className="py-3 pr-4">
                              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold uppercase text-slate-700">
                                {appt.status.replace('_', ' ')}
                              </span>
                            </td>
                            <td className="py-3 text-right">
                              {appt.status === 'confirmed' && (
                                <div className="inline-flex gap-2">
                                  <button
                                    type="button"
                                    onClick={() => handleCheckInAppointment(appt._id)}
                                    className="rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-bold text-white hover:bg-emerald-700"
                                  >
                                    Check In
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleCancelAppointment(appt._id)}
                                    className="rounded-lg border border-rose-200 px-2.5 py-1 text-xs font-bold text-rose-700 hover:bg-rose-50"
                                  >
                                    Cancel
                                  </button>
                                </div>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* TAB 3: SERVICES & COUNTERS */}
            {tab === 'services' && (
              <div className="grid gap-6 lg:grid-cols-12">
                <div className="space-y-6 lg:col-span-7">
                  <div className="glass-panel-strong rounded-3xl p-6">
                    <h2 className="text-lg font-extrabold text-slate-950">
                      Configured Services ({services.length})
                    </h2>
                    <div className="mt-4 space-y-3">
                      {services.map((srv) => (
                        <div
                          key={srv._id}
                          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4"
                        >
                          <div className="flex items-center gap-3">
                            <span
                              className="flex h-9 w-9 items-center justify-center rounded-xl font-mono text-xs font-extrabold text-white"
                              style={{ backgroundColor: srv.colorAccent }}
                            >
                              {srv.code}
                            </span>
                            <div>
                              <p className="text-sm font-extrabold text-slate-950">{srv.name}</p>
                              <p className="text-xs font-medium text-slate-600">
                                {srv.avgServiceMinutes}m avg · {srv.slotDurationMinutes}m slot ·{' '}
                                {srv.countersCount} counters
                              </p>
                            </div>
                          </div>
                          {user?.role === 'admin' && (
                            <button
                              type="button"
                              onClick={() => handleToggleService(srv)}
                              className={`rounded-xl px-3 py-1.5 text-xs font-bold ${
                                srv.isActive
                                  ? 'bg-emerald-50 text-emerald-800'
                                  : 'bg-slate-100 text-slate-600'
                              }`}
                            >
                              {srv.isActive ? 'Active' : 'Paused'}
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {user?.role === 'admin' && (
                  <div className="space-y-6 lg:col-span-5">
                    <form
                      onSubmit={handleCreateService}
                      className="glass-panel-strong space-y-3 rounded-3xl p-6"
                    >
                      <h3 className="flex items-center gap-2 text-base font-extrabold text-slate-950">
                        <Plus className="h-4 w-4 text-blue-600" />
                        Add New Service
                      </h3>
                      <div className="grid grid-cols-3 gap-2">
                        <input
                          type="text"
                          required
                          placeholder="Service Name"
                          value={srvForm.name}
                          onChange={(e) => setSrvForm({ ...srvForm, name: e.target.value })}
                          className="col-span-2 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                        />
                        <input
                          type="text"
                          required
                          maxLength={5}
                          placeholder="Code (VIP)"
                          value={srvForm.code}
                          onChange={(e) =>
                            setSrvForm({ ...srvForm, code: e.target.value.toUpperCase() })
                          }
                          className="rounded-xl border border-slate-300 bg-white px-3 py-2 font-mono text-xs uppercase text-slate-900"
                        />
                      </div>
                      <input
                        type="text"
                        required
                        placeholder="Short description"
                        value={srvForm.description}
                        onChange={(e) => setSrvForm({ ...srvForm, description: e.target.value })}
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                      />
                      <div className="grid grid-cols-3 gap-2">
                        <div>
                          <label className="text-[10px] font-bold uppercase text-slate-500">
                            Avg Min
                          </label>
                          <input
                            type="number"
                            min={1}
                            value={srvForm.avgServiceMinutes}
                            onChange={(e) =>
                              setSrvForm({ ...srvForm, avgServiceMinutes: Number(e.target.value) })
                            }
                            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] font-bold uppercase text-slate-500">
                            Slot Min
                          </label>
                          <input
                            type="number"
                            min={5}
                            value={srvForm.slotDurationMinutes}
                            onChange={(e) =>
                              setSrvForm({
                                ...srvForm,
                                slotDurationMinutes: Number(e.target.value),
                              })
                            }
                            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] font-bold uppercase text-slate-500">
                            Accent
                          </label>
                          <input
                            type="color"
                            value={srvForm.colorAccent}
                            onChange={(e) =>
                              setSrvForm({ ...srvForm, colorAccent: e.target.value })
                            }
                            className="h-8 w-full rounded-xl border border-slate-300 bg-white p-0.5"
                          />
                        </div>
                      </div>
                      <button
                        type="submit"
                        className="w-full rounded-xl bg-blue-600 py-2.5 text-xs font-bold text-white hover:bg-blue-700"
                      >
                        Create Service
                      </button>
                    </form>

                    <form
                      onSubmit={handleCreateCounter}
                      className="glass-panel-strong space-y-3 rounded-3xl p-6"
                    >
                      <h3 className="flex items-center gap-2 text-base font-extrabold text-slate-950">
                        <Plus className="h-4 w-4 text-indigo-600" />
                        Add Service Counter
                      </h3>
                      <div className="grid grid-cols-3 gap-2">
                        <input
                          type="text"
                          required
                          placeholder="Counter 06"
                          value={counterForm.name}
                          onChange={(e) =>
                            setCounterForm({ ...counterForm, name: e.target.value })
                          }
                          className="col-span-2 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                        />
                        <input
                          type="text"
                          required
                          placeholder="C-06"
                          value={counterForm.code}
                          onChange={(e) =>
                            setCounterForm({ ...counterForm, code: e.target.value.toUpperCase() })
                          }
                          className="rounded-xl border border-slate-300 bg-white px-3 py-2 font-mono text-xs uppercase"
                        />
                      </div>
                      <input
                        type="text"
                        placeholder="Location"
                        value={counterForm.location}
                        onChange={(e) =>
                          setCounterForm({ ...counterForm, location: e.target.value })
                        }
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                      />
                      <div>
                        <p className="mb-1 text-[10px] font-bold uppercase text-slate-500">
                          Assign Services
                        </p>
                        <div className="flex flex-wrap gap-1.5">
                          {services.map((s) => {
                            const checked = counterForm.serviceIds.includes(s._id);
                            return (
                              <button
                                key={s._id}
                                type="button"
                                onClick={() =>
                                  setCounterForm({
                                    ...counterForm,
                                    serviceIds: checked
                                      ? counterForm.serviceIds.filter((id) => id !== s._id)
                                      : [...counterForm.serviceIds, s._id],
                                  })
                                }
                                className={`rounded-lg border px-2 py-1 text-[11px] font-bold ${
                                  checked
                                    ? 'border-blue-600 bg-blue-50 text-blue-800'
                                    : 'border-slate-200 bg-white text-slate-700'
                                }`}
                              >
                                {s.code}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                      <button
                        type="submit"
                        className="w-full rounded-xl bg-slate-900 py-2.5 text-xs font-bold text-white hover:bg-slate-800"
                      >
                        Create Counter
                      </button>
                    </form>
                  </div>
                )}
              </div>
            )}

            {/* TAB 4: ANALYTICS & TEAM */}
            {tab === 'analytics' && analytics && (
              <div className="space-y-6">
                <div className="grid gap-6 lg:grid-cols-12">
                  {/* Hourly Chart */}
                  <div className="glass-panel-strong rounded-3xl p-6 lg:col-span-7">
                    <h2 className="text-lg font-extrabold text-slate-950">
                      Hourly Queue & Appointment Traffic ({analytics.dayKey})
                    </h2>
                    <div className="mt-6 flex h-56 items-end gap-2 border-b border-slate-200 pb-2">
                      {analytics.hourlyTraffic.map((slot) => {
                        const total = slot.tickets + slot.appointments;
                        const pct = Math.max(4, Math.round((total / maxHourly) * 100));
                        return (
                          <div
                            key={slot.hour}
                            className="flex flex-1 flex-col items-center justify-end gap-1.5"
                          >
                            <span className="font-mono text-[10px] font-bold text-slate-600">
                              {total > 0 ? total : ''}
                            </span>
                            <div
                              title={`${slot.hour}: ${slot.tickets} tickets, ${slot.appointments} appts`}
                              style={{ height: `${pct}%` }}
                              className="w-full max-w-[24px] rounded-t-lg bg-gradient-to-t from-blue-600 to-indigo-400 transition-all"
                            />
                            <span className="text-[10px] font-semibold text-slate-500">
                              {slot.hour.slice(0, 2)}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Service Demand Breakdown */}
                  <div className="glass-panel-strong rounded-3xl p-6 lg:col-span-5">
                    <h2 className="text-lg font-extrabold text-slate-950">Department Breakdown</h2>
                    <div className="mt-4 space-y-3">
                      {analytics.serviceBreakdown.length === 0 ? (
                        <p className="text-sm text-slate-500">No ticket activity yet today.</p>
                      ) : (
                        analytics.serviceBreakdown.map((item) => (
                          <div
                            key={item.serviceId}
                            className="rounded-2xl border border-slate-200 bg-white p-3.5"
                          >
                            <div className="flex items-center justify-between text-xs font-bold">
                              <span className="text-slate-900">
                                {item.name} ({item.code})
                              </span>
                              <span className="text-blue-700">{item.total} total</span>
                            </div>
                            <p className="mt-1 text-[11px] font-medium text-slate-600">
                              {item.waiting} waiting · {item.completed} completed
                            </p>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </div>

                {/* Team & Users Management (Admin only) */}
                {user?.role === 'admin' && (
                  <div className="grid gap-6 lg:grid-cols-12">
                    <div className="glass-panel-strong rounded-3xl p-6 lg:col-span-7">
                      <h2 className="flex items-center gap-2 text-lg font-extrabold text-slate-950">
                        <Users className="h-5 w-5 text-blue-600" />
                        Registered Users & Staff ({usersList.length})
                      </h2>
                      <div className="mt-4 max-h-72 space-y-2 overflow-y-auto">
                        {usersList.map((u) => (
                          <div
                            key={u.id}
                            className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-xs"
                          >
                            <div>
                              <p className="font-bold text-slate-900">{u.name}</p>
                              <p className="text-slate-500">{u.email}</p>
                            </div>
                            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-bold uppercase text-slate-700">
                              {u.role}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <form
                      onSubmit={handleCreateStaff}
                      className="glass-panel-strong space-y-3 rounded-3xl p-6 lg:col-span-5"
                    >
                      <h3 className="flex items-center gap-2 text-base font-extrabold text-slate-950">
                        <UserPlus className="h-4 w-4 text-indigo-600" />
                        Provision Staff or Admin
                      </h3>
                      <input
                        type="text"
                        required
                        placeholder="Full Name"
                        value={staffForm.name}
                        onChange={(e) => setStaffForm({ ...staffForm, name: e.target.value })}
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                      />
                      <input
                        type="email"
                        required
                        placeholder="staff@queuewise.app"
                        value={staffForm.email}
                        onChange={(e) => setStaffForm({ ...staffForm, email: e.target.value })}
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="password"
                          required
                          minLength={6}
                          placeholder="Initial Password"
                          value={staffForm.password}
                          onChange={(e) =>
                            setStaffForm({ ...staffForm, password: e.target.value })
                          }
                          className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs"
                        />
                        <select
                          value={staffForm.role}
                          onChange={(e) =>
                            setStaffForm({
                              ...staffForm,
                              role: e.target.value as 'staff' | 'admin',
                            })
                          }
                          className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-bold"
                        >
                          <option value="staff">Staff</option>
                          <option value="admin">Admin</option>
                        </select>
                      </div>
                      <button
                        type="submit"
                        className="w-full rounded-xl bg-slate-900 py-2.5 text-xs font-bold text-white hover:bg-slate-800"
                      >
                        Create Team Account
                      </button>
                    </form>
                  </div>
                )}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
