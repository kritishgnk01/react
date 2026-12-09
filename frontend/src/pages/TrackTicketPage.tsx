import React, { useEffect, useState } from 'react';
import { Calendar, Loader2, Search, Ticket } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { useQueueStream } from '../context/QueueStreamContext';
import { DigitalTicketPass } from '../components/queue/DigitalTicketPass';
import type { Appointment, QueueTicket, Service } from '../lib/types';

export function TrackTicketPage() {
  const { version } = useQueueStream();
  const [code, setCode] = useState('');
  const [searching, setSearching] = useState(false);
  const [error, setError] = useState('');
  const [foundTicket, setFoundTicket] = useState<QueueTicket | null>(null);
  const [foundAppointment, setFoundAppointment] = useState<Appointment | null>(null);
  const [services, setServices] = useState<Service[]>([]);

  useEffect(() => {
    apiRequest<{ services: Service[] }>('/services')
      .then((res) => setServices(res.services || []))
      .catch(() => setServices([]));
  }, [version]);

  const lookupCode = async (targetCode: string) => {
    const clean = targetCode.trim().toUpperCase();
    if (!clean) return;
    setSearching(true);
    setError('');
    setFoundTicket(null);
    setFoundAppointment(null);

    try {
      if (clean.startsWith('QW-')) {
        const res = await apiRequest<{ appointment: Appointment }>(`/appointments/track/${clean}`);
        setFoundAppointment(res.appointment);
      } else {
        const res = await apiRequest<{
          ticket: QueueTicket;
          positionAhead: number;
          queueRank?: number;
          estimatedWaitMinutes: number;
        }>(`/queue/track/${clean}`);
        setFoundTicket({
          ...res.ticket,
          positionAhead: res.positionAhead,
          queueRank: res.queueRank,
          estimatedWaitMinutes: res.estimatedWaitMinutes,
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Code not found.');
    } finally {
      setSearching(false);
    }
  };

  useEffect(() => {
    if (foundTicket) {
      lookupCode(foundTicket.ticketNumber);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [version]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    lookupCode(code);
  };

  return (
    <div className="bg-light-grid min-h-[calc(100vh-4rem)] px-4 py-12 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-4xl">
        <div className="text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-3.5 py-1 text-xs font-bold text-blue-800">
            <Search className="h-3.5 w-3.5" />
            Real-Time Queue & Booking Lookup
          </span>
          <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-slate-950 sm:text-4xl">
            Track Your Queue Token or Appointment
          </h1>
          <p className="mt-2 text-sm font-medium text-slate-700 sm:text-base">
            Enter a queue token (e.g. <span className="font-mono font-bold">GC-003</span>) or an
            appointment code (e.g. <span className="font-mono font-bold">QW-2041A</span>).
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="glass-panel-strong mx-auto mt-8 flex max-w-xl flex-col gap-3 rounded-3xl p-3 sm:flex-row"
        >
          <input
            type="text"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="Enter GC-003 or QW-2041A..."
            className="flex-1 rounded-2xl border border-slate-200 bg-white px-4 py-3 font-mono text-sm font-bold uppercase text-slate-900 placeholder:font-sans placeholder:normal-case placeholder:font-normal placeholder:text-slate-400 focus:border-blue-500 focus:outline-none"
          />
          <button
            type="submit"
            disabled={searching || !code.trim()}
            className="inline-flex items-center justify-center gap-2 rounded-2xl bg-blue-600 px-6 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-blue-700 disabled:opacity-60"
          >
            {searching ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
            Track Live
          </button>
        </form>

        {error && (
          <div className="mx-auto mt-6 max-w-xl rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-center text-sm font-semibold text-rose-800">
            {error}
          </div>
        )}

        {foundTicket && (
          <div className="mx-auto mt-8 max-w-xl">
            <DigitalTicketPass ticket={foundTicket} />
          </div>
        )}

        {foundAppointment && (
          <div className="glass-panel-strong mx-auto mt-8 max-w-xl rounded-3xl p-6 text-slate-900">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-bold text-indigo-800">
                <Calendar className="h-3.5 w-3.5" />
                Appointment {foundAppointment.status.replace('_', ' ').toUpperCase()}
              </span>
              <span className="font-mono text-lg font-extrabold text-slate-950">
                {foundAppointment.confirmationCode}
              </span>
            </div>
            <h3 className="mt-4 text-xl font-extrabold text-slate-950">
              {typeof foundAppointment.serviceId === 'object'
                ? foundAppointment.serviceId.name
                : 'Appointment'}
            </h3>
            <p className="mt-1 text-sm font-semibold text-slate-700">
              {foundAppointment.customerName} · {foundAppointment.date} at{' '}
              {foundAppointment.startTime} – {foundAppointment.endTime}
            </p>
            {foundAppointment.notes && (
              <p className="mt-3 rounded-xl bg-slate-50 p-3 text-xs font-medium text-slate-700">
                {foundAppointment.notes}
              </p>
            )}
          </div>
        )}

        {/* Live Services Snapshot */}
        <div className="mt-12">
          <h2 className="flex items-center gap-2 text-lg font-extrabold text-slate-950">
            <Ticket className="h-5 w-5 text-blue-600" />
            Current Department Wait Overview
          </h2>
          {services.length === 0 ? (
            <div className="glass-panel mt-4 rounded-2xl p-6 text-center text-sm font-medium text-slate-600">
              Live department queues will populate automatically once your <span className="font-mono font-bold text-slate-800">MONGODB_URI</span> is connected in <span className="font-mono font-bold text-slate-800">.env</span>.
            </div>
          ) : (
            <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {services.map((srv) => (
                <div
                  key={srv._id}
                  className="glass-panel rounded-2xl p-4"
                >
                  <div className="flex items-center justify-between">
                    <span
                      className="rounded-lg px-2.5 py-0.5 font-mono text-xs font-extrabold text-white"
                      style={{ backgroundColor: srv.colorAccent }}
                    >
                      {srv.code}
                    </span>
                    <span className="text-xs font-bold text-blue-700">
                      ~{srv.metrics?.estimatedWaitMinutes ?? srv.avgServiceMinutes} min wait
                    </span>
                  </div>
                  <p className="mt-2.5 text-sm font-extrabold text-slate-950">{srv.name}</p>
                  <p className="mt-1 text-xs font-medium text-slate-600">
                    {srv.metrics?.waitingCount ?? 0} waiting · {srv.metrics?.servingCount ?? 0} being
                    served
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
