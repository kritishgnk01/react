import { Clock, MapPin, Ticket as TicketIcon } from 'lucide-react';
import type { QueueTicket, Service } from '../../lib/types';

function hashPattern(code: string) {
  const cells: boolean[] = [];
  let seed = 2166136261;
  for (let i = 0; i < code.length; i++) {
    seed ^= code.charCodeAt(i);
    seed = Math.imul(seed, 16777619);
  }
  for (let r = 0; r < 9; r++) {
    for (let c = 0; c < 9; c++) {
      const corner =
        (r < 3 && c < 3) || (r < 3 && c > 5) || (r > 5 && c < 3);
      if (corner) {
        cells.push(r === 1 && c === 1 ? false : true);
      } else {
        seed = Math.imul(seed ^ (r * 13 + c * 7), 16777619);
        cells.push((seed & 1) === 1);
      }
    }
  }
  return cells;
}

const STATUS_BADGES: Record<string, { label: string; classes: string }> = {
  waiting: { label: 'Waiting in Queue', classes: 'bg-blue-50 text-blue-800 border-blue-200' },
  called: { label: 'Now Called — Proceed!', classes: 'bg-emerald-50 text-emerald-800 border-emerald-300' },
  serving: { label: 'Currently Serving', classes: 'bg-indigo-50 text-indigo-800 border-indigo-200' },
  completed: { label: 'Completed', classes: 'bg-slate-100 text-slate-700 border-slate-200' },
  skipped: { label: 'Skipped', classes: 'bg-amber-50 text-amber-800 border-amber-200' },
  no_show: { label: 'No Show', classes: 'bg-rose-50 text-rose-800 border-rose-200' },
  cancelled: { label: 'Cancelled', classes: 'bg-slate-100 text-slate-600 border-slate-200' },
};

export function DigitalTicketPass({
  ticket,
  onCancel,
  cancelling,
}: {
  ticket: QueueTicket;
  onCancel?: (id: string) => void;
  cancelling?: boolean;
}) {
  const service = typeof ticket.serviceId === 'object' ? (ticket.serviceId as Service) : null;
  const badge = STATUS_BADGES[ticket.status] || STATUS_BADGES.waiting;
  const qrCells = hashPattern(ticket.ticketNumber);

  return (
    <div className="glass-panel-strong relative overflow-hidden rounded-3xl p-6 text-slate-900">
      <div
        className="absolute inset-x-0 top-0 h-1.5"
        style={{ backgroundColor: service?.colorAccent || '#2563EB' }}
      />

      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold ${badge.classes}`}
          >
            <TicketIcon className="h-3.5 w-3.5" />
            {badge.label}
          </span>
          <div className="mt-3 flex items-baseline gap-3">
            <span className="font-mono text-4xl font-extrabold tracking-tight text-slate-950">
              {ticket.ticketNumber}
            </span>
            {ticket.priority !== 'standard' && (
              <span className="rounded-lg bg-amber-100 px-2 py-0.5 text-xs font-bold uppercase text-amber-900">
                {ticket.priority}
              </span>
            )}
          </div>
          <p className="mt-1 text-sm font-semibold text-slate-700">
            {service?.name || 'Service Desk'} · {ticket.customerName}
          </p>
        </div>

        {/* Deterministic Pass QR Badge */}
        <div className="rounded-2xl border border-slate-200 bg-white p-2 shadow-sm">
          <div className="grid h-16 w-16 grid-cols-9 gap-0.5">
            {qrCells.map((filled, idx) => (
              <div
                key={idx}
                className={filled ? 'rounded-[1px] bg-slate-900' : 'bg-transparent'}
              />
            ))}
          </div>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-3 rounded-2xl border border-slate-200/80 bg-slate-50/90 p-3.5 sm:grid-cols-3">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Queue Position
          </span>
          <p className="mt-0.5 text-lg font-extrabold text-slate-900">
            {ticket.status === 'waiting'
              ? `#${ticket.queueRank ?? (ticket.positionAhead ?? 0) + 1}`
              : ticket.status === 'called' || ticket.status === 'serving'
                ? 'Active Now'
                : '—'}
          </p>
        </div>

        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Est. Wait
          </span>
          <p className="mt-0.5 flex items-center gap-1 text-lg font-extrabold text-slate-900">
            <Clock className="h-4 w-4 text-blue-600" />
            {ticket.status === 'waiting' ? `~${ticket.estimatedWaitMinutes} min` : '0 min'}
          </p>
        </div>

        <div className="col-span-2 sm:col-span-1">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            Counter
          </span>
          <p className="mt-0.5 flex items-center gap-1 text-sm font-bold text-slate-900">
            <MapPin className="h-4 w-4 text-emerald-600" />
            {ticket.counterName || 'Auto-assigning next open'}
          </p>
        </div>
      </div>

      {ticket.status === 'called' && (
        <div className="mt-4 rounded-2xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-950">
          Your number has been called! Proceed to {ticket.counterName || 'the assigned counter'}.
        </div>
      )}

      {onCancel && ticket.status === 'waiting' && (
        <div className="mt-4 flex justify-end">
          <button
            type="button"
            disabled={cancelling}
            onClick={() => onCancel(ticket._id)}
            className="rounded-xl border border-rose-200 bg-white px-3.5 py-2 text-xs font-bold text-rose-700 transition hover:bg-rose-50 disabled:opacity-50"
          >
            {cancelling ? 'Leaving queue...' : 'Leave Queue'}
          </button>
        </div>
      )}
    </div>
  );
}
