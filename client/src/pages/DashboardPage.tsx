import React, { useCallback, useEffect, useState } from 'react';
import {
  Bell,
  Calendar,
  CheckCheck,
  Clock,
  Loader2,
  Plus,
  RefreshCw,
  Ticket,
  XCircle,
} from 'lucide-react';
import { apiRequest } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useQueueStream } from '../context/QueueStreamContext';
import { DigitalTicketPass } from '../components/queue/DigitalTicketPass';
import { JoinQueueModal } from '../components/queue/JoinQueueModal';
import { BookAppointmentModal } from '../components/queue/BookAppointmentModal';
import type { Appointment, QueueTicket, Service, TimeSlot } from '../lib/types';

export function DashboardPage() {
  const { user, notifications, markAllNotificationsRead, refreshProfile } = useAuth();
  const { version } = useQueueStream();

  const [services, setServices] = useState<Service[]>([]);
  const [tickets, setTickets] = useState<QueueTicket[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionMsg, setActionMsg] = useState('');
  const [cancellingId, setCancellingId] = useState<string | null>(null);

  const [joinOpen, setJoinOpen] = useState(false);
  const [bookOpen, setBookOpen] = useState(false);

  // Reschedule modal state
  const [reschedulingAppt, setReschedulingAppt] = useState<Appointment | null>(null);
  const [rescheduleDate, setRescheduleDate] = useState('');
  const [rescheduleSlots, setRescheduleSlots] = useState<TimeSlot[]>([]);
  const [rescheduleTime, setRescheduleTime] = useState('');
  const [rescheduleSubmitting, setRescheduleSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const [srvRes, tktRes, apptRes] = await Promise.all([
        apiRequest<{ services: Service[] }>('/services'),
        apiRequest<{ tickets: QueueTicket[] }>('/queue/my'),
        apiRequest<{ appointments: Appointment[] }>('/appointments/my'),
      ]);
      setServices(srvRes.services || []);
      setTickets(tktRes.tickets || []);
      setAppointments(apptRes.appointments || []);
      await refreshProfile();
    } catch {
      // handled gracefully
    } finally {
      setLoading(false);
    }
  }, [refreshProfile]);

  useEffect(() => {
    loadData();
  }, [loadData, version]);

  const handleLeaveQueue = async (ticketId: string) => {
    setCancellingId(ticketId);
    try {
      await apiRequest(`/queue/${ticketId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: 'cancelled' }),
      });
      setActionMsg('Left queue cleanly.');
      await loadData();
    } catch (err) {
      setActionMsg(err instanceof Error ? err.message : 'Unable to cancel ticket.');
    } finally {
      setCancellingId(null);
    }
  };

  const handleCheckInAppointment = async (apptId: string) => {
    try {
      const res = await apiRequest<{ ticket: QueueTicket }>(`/appointments/${apptId}/checkin`, {
        method: 'POST',
      });
      setActionMsg(`Checked in! Priority ticket ${res.ticket.ticketNumber} issued.`);
      await loadData();
    } catch (err) {
      setActionMsg(err instanceof Error ? err.message : 'Unable to check in.');
    }
  };

  const handleCancelAppointment = async (apptId: string) => {
    try {
      await apiRequest(`/appointments/${apptId}/cancel`, { method: 'PATCH' });
      setActionMsg('Appointment cancelled.');
      await loadData();
    } catch (err) {
      setActionMsg(err instanceof Error ? err.message : 'Unable to cancel appointment.');
    }
  };

  const openReschedule = (appt: Appointment) => {
    setReschedulingAppt(appt);
    setRescheduleDate(appt.date);
    setRescheduleTime('');
  };

  useEffect(() => {
    if (!reschedulingAppt || !rescheduleDate) return;
    const srvId =
      typeof reschedulingAppt.serviceId === 'object'
        ? reschedulingAppt.serviceId._id
        : reschedulingAppt.serviceId;
    apiRequest<{ slots: TimeSlot[] }>(
      `/appointments/slots?serviceId=${encodeURIComponent(srvId)}&date=${encodeURIComponent(
        rescheduleDate
      )}`
    )
      .then((res) => {
        setRescheduleSlots(res.slots || []);
        const first = (res.slots || []).find((s) => s.available);
        setRescheduleTime(first?.startTime || '');
      })
      .catch(() => setRescheduleSlots([]));
  }, [reschedulingAppt, rescheduleDate]);

  const handleRescheduleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reschedulingAppt || !rescheduleTime) return;
    setRescheduleSubmitting(true);
    try {
      await apiRequest(`/appointments/${reschedulingAppt._id}/reschedule`, {
        method: 'PATCH',
        body: JSON.stringify({ date: rescheduleDate, startTime: rescheduleTime }),
      });
      setActionMsg(`Rescheduled ${reschedulingAppt.confirmationCode} to ${rescheduleDate} at ${rescheduleTime}.`);
      setReschedulingAppt(null);
      await loadData();
    } catch (err) {
      setActionMsg(err instanceof Error ? err.message : 'Reschedule failed.');
    } finally {
      setRescheduleSubmitting(false);
    }
  };

  const activeTickets = tickets.filter((t) => ['waiting', 'called', 'serving'].includes(t.status));
  const pastTickets = tickets.filter((t) => !['waiting', 'called', 'serving'].includes(t.status));

  return (
    <div className="bg-light-grid min-h-[calc(100vh-4rem)] px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl space-y-6">
        {/* Header Bar */}
        <div className="glass-panel-strong flex flex-wrap items-center justify-between gap-4 rounded-3xl p-6">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-blue-700">
              Customer Portal
            </p>
            <h1 className="mt-1 text-2xl font-extrabold text-slate-950 sm:text-3xl">
              Welcome back, {user?.name}
            </h1>
            <p className="mt-1 text-sm font-medium text-slate-600">
              Manage your live virtual queue passes, upcoming bookings, and notifications.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => setJoinOpen(true)}
              className="inline-flex items-center gap-2 rounded-2xl bg-blue-600 px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-blue-700"
            >
              <Ticket className="h-4 w-4" />
              Join Live Queue
            </button>
            <button
              type="button"
              onClick={() => setBookOpen(true)}
              className="inline-flex items-center gap-2 rounded-2xl bg-indigo-600 px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-indigo-700"
            >
              <Plus className="h-4 w-4" />
              Book Appointment
            </button>
          </div>
        </div>

        {actionMsg && (
          <div className="flex items-center justify-between rounded-2xl border border-blue-200 bg-blue-50 px-4 py-3 text-sm font-semibold text-blue-900">
            <span>{actionMsg}</span>
            <button
              type="button"
              onClick={() => setActionMsg('')}
              className="text-xs font-bold text-blue-700 hover:underline"
            >
              Dismiss
            </button>
          </div>
        )}

        {loading ? (
          <div className="glass-panel flex items-center justify-center gap-2 rounded-3xl p-12 text-sm font-semibold text-slate-600">
            <Loader2 className="h-5 w-5 animate-spin text-blue-600" />
            Loading your queues and appointments...
          </div>
        ) : (
          <div className="grid gap-6 lg:grid-cols-12">
            {/* Left 8 Columns: Active Queue + Appointments */}
            <div className="space-y-6 lg:col-span-8">
              <section>
                <h2 className="mb-3 flex items-center gap-2 text-lg font-extrabold text-slate-950">
                  <Ticket className="h-5 w-5 text-blue-600" />
                  Active Virtual Queue Passes ({activeTickets.length})
                </h2>

                {activeTickets.length === 0 ? (
                  <div className="glass-panel rounded-3xl p-6 text-center">
                    <p className="text-sm font-semibold text-slate-700">
                      You have no active queue tickets right now.
                    </p>
                    <button
                      type="button"
                      onClick={() => setJoinOpen(true)}
                      className="mt-3 rounded-xl bg-blue-600 px-4 py-2 text-xs font-bold text-white hover:bg-blue-700"
                    >
                      Take a Virtual Queue Token
                    </button>
                  </div>
                ) : (
                  <div className="space-y-4">
                    {activeTickets.map((t) => (
                      <DigitalTicketPass
                        key={t._id}
                        ticket={t}
                        onCancel={handleLeaveQueue}
                        cancelling={cancellingId === t._id}
                      />
                    ))}
                  </div>
                )}
              </section>

              {/* Appointments */}
              <section className="glass-panel-strong rounded-3xl p-6">
                <div className="flex items-center justify-between border-b border-slate-200 pb-4">
                  <h2 className="flex items-center gap-2 text-lg font-extrabold text-slate-950">
                    <Calendar className="h-5 w-5 text-indigo-600" />
                    My Appointments ({appointments.length})
                  </h2>
                  <button
                    type="button"
                    onClick={() => setBookOpen(true)}
                    className="text-xs font-bold text-indigo-700 hover:underline"
                  >
                    + New Booking
                  </button>
                </div>

                <div className="mt-4 space-y-3">
                  {appointments.length === 0 ? (
                    <p className="py-6 text-center text-sm font-medium text-slate-500">
                      No appointments scheduled yet.
                    </p>
                  ) : (
                    appointments.map((appt) => {
                      const srv =
                        typeof appt.serviceId === 'object' ? (appt.serviceId as Service) : null;
                      const linkedTicket =
                        appt.queueTicketId && typeof appt.queueTicketId === 'object'
                          ? appt.queueTicketId
                          : null;

                      return (
                        <div
                          key={appt._id}
                          className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
                        >
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono text-sm font-extrabold text-slate-950">
                                {appt.confirmationCode}
                              </span>
                              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold uppercase text-slate-700">
                                {appt.status.replace('_', ' ')}
                              </span>
                              {linkedTicket?.ticketNumber && (
                                <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 font-mono text-[11px] font-bold text-emerald-800">
                                  Token: {linkedTicket.ticketNumber}
                                </span>
                              )}
                            </div>
                            <p className="mt-1 text-sm font-bold text-slate-900">
                              {srv?.name || 'Service'}
                            </p>
                            <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-600">
                              <Clock className="h-3.5 w-3.5 text-blue-600" />
                              {appt.date} · {appt.startTime} – {appt.endTime}
                            </p>
                          </div>

                          {appt.status === 'confirmed' && (
                            <div className="flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                onClick={() => handleCheckInAppointment(appt._id)}
                                className="rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white transition hover:bg-emerald-700"
                              >
                                Check In to Queue
                              </button>
                              <button
                                type="button"
                                onClick={() => openReschedule(appt)}
                                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-800 hover:bg-slate-50"
                              >
                                <RefreshCw className="h-3 w-3" />
                                Reschedule
                              </button>
                              <button
                                type="button"
                                onClick={() => handleCancelAppointment(appt._id)}
                                className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-white px-3 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-50"
                              >
                                <XCircle className="h-3 w-3" />
                                Cancel
                              </button>
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </section>

              {/* Recent Ticket History */}
              {pastTickets.length > 0 && (
                <section className="glass-panel rounded-3xl p-6">
                  <h2 className="text-base font-extrabold text-slate-950">Recent Queue History</h2>
                  <div className="mt-3 space-y-2">
                    {pastTickets.slice(0, 6).map((t) => {
                      const srv = typeof t.serviceId === 'object' ? (t.serviceId as Service) : null;
                      return (
                        <div
                          key={t._id}
                          className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs"
                        >
                          <div className="flex items-center gap-3">
                            <span className="font-mono font-extrabold text-slate-900">
                              {t.ticketNumber}
                            </span>
                            <span className="font-semibold text-slate-700">
                              {srv?.name || 'Service'}
                            </span>
                          </div>
                          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-bold uppercase text-slate-600">
                            {t.status.replace('_', ' ')}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </section>
              )}
            </div>

            {/* Right 4 Columns: Notifications */}
            <div className="space-y-6 lg:col-span-4">
              <div className="glass-panel-strong rounded-3xl p-6">
                <div className="flex items-center justify-between border-b border-slate-200 pb-4">
                  <h2 className="flex items-center gap-2 text-base font-extrabold text-slate-950">
                    <Bell className="h-4 w-4 text-blue-600" />
                    Notifications
                  </h2>
                  {notifications.some((n) => !n.isRead) && (
                    <button
                      type="button"
                      onClick={markAllNotificationsRead}
                      className="inline-flex items-center gap-1 text-xs font-bold text-blue-700 hover:underline"
                    >
                      <CheckCheck className="h-3.5 w-3.5" />
                      Mark read
                    </button>
                  )}
                </div>

                <div className="mt-4 space-y-2.5">
                  {notifications.length === 0 ? (
                    <p className="py-6 text-center text-xs font-medium text-slate-500">
                      No notifications yet.
                    </p>
                  ) : (
                    notifications.map((n) => (
                      <div
                        key={n._id}
                        className={`rounded-2xl border p-3.5 ${
                          n.isRead
                            ? 'border-slate-200 bg-white'
                            : 'border-blue-200 bg-blue-50/70'
                        }`}
                      >
                        <p className="text-xs font-extrabold text-slate-900">{n.title}</p>
                        <p className="mt-1 text-xs font-medium text-slate-700">{n.message}</p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      <JoinQueueModal
        open={joinOpen}
        onClose={() => setJoinOpen(false)}
        services={services}
        onJoined={(t) => {
          setActionMsg(`Joined queue! Your token is ${t.ticketNumber}.`);
          loadData();
        }}
      />

      <BookAppointmentModal
        open={bookOpen}
        onClose={() => setBookOpen(false)}
        services={services}
        onBooked={(a) => {
          setActionMsg(`Booked appointment ${a.confirmationCode} for ${a.date} at ${a.startTime}.`);
          loadData();
        }}
      />

      {/* Reschedule Modal */}
      {reschedulingAppt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/35 p-4 backdrop-blur-sm">
          <div className="glass-panel-strong w-full max-w-md rounded-3xl p-6 text-slate-900">
            <h3 className="text-lg font-extrabold text-slate-950">
              Reschedule {reschedulingAppt.confirmationCode}
            </h3>
            <form onSubmit={handleRescheduleSubmit} className="mt-4 space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-700">
                  New Date
                </label>
                <input
                  type="date"
                  value={rescheduleDate}
                  onChange={(e) => setRescheduleDate(e.target.value)}
                  required
                  className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-slate-700">
                  New Time Slot
                </label>
                <div className="grid max-h-40 grid-cols-3 gap-2 overflow-y-auto rounded-2xl border border-slate-200 bg-slate-50 p-2">
                  {rescheduleSlots.map((s) => (
                    <button
                      key={s.startTime}
                      type="button"
                      disabled={!s.available}
                      onClick={() => setRescheduleTime(s.startTime)}
                      className={`rounded-xl border px-2 py-2 text-xs font-bold ${
                        rescheduleTime === s.startTime
                          ? 'border-blue-600 bg-blue-600 text-white'
                          : s.available
                            ? 'border-slate-200 bg-white text-slate-800'
                            : 'border-slate-200 bg-slate-100 text-slate-400'
                      }`}
                    >
                      {s.startTime}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setReschedulingAppt(null)}
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!rescheduleTime || rescheduleSubmitting}
                  className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-bold text-white disabled:opacity-60"
                >
                  {rescheduleSubmitting ? 'Saving...' : 'Save New Slot'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
