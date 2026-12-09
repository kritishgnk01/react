import { useCallback, useEffect, useState } from 'react';
import { Clock, Monitor, Volume2, VolumeX } from 'lucide-react';
import { apiRequest } from '../lib/api';
import { useQueueStream } from '../context/QueueStreamContext';
import type { Counter, QueueTicket, Service } from '../lib/types';

interface DisplayData {
  dayKey: string;
  nowServing: QueueTicket[];
  upNext: QueueTicket[];
  counters: Counter[];
  services: Service[];
}

export function LiveDisplayPage() {
  const { version, lastCalled } = useQueueStream();
  const [data, setData] = useState<DisplayData | null>(null);
  const [voiceEnabled, setVoiceEnabled] = useState(false);
  const [clock, setClock] = useState(() => new Date().toLocaleTimeString());

  const loadDisplay = useCallback(async () => {
    try {
      const res = await apiRequest<DisplayData>('/queue/display');
      setData(res);
    } catch {
      // Ignore while DB not connected
    }
  }, []);

  useEffect(() => {
    loadDisplay();
  }, [loadDisplay, version]);

  useEffect(() => {
    const timer = setInterval(() => {
      setClock(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!voiceEnabled || !lastCalled || typeof window === 'undefined' || !('speechSynthesis' in window)) {
      return;
    }
    const phrase = `Now calling ticket ${lastCalled.ticketNumber.split('').join(' ')}, please proceed to ${lastCalled.counterName}.`;
    const utterance = new SpeechSynthesisUtterance(phrase);
    utterance.rate = 0.95;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);
  }, [lastCalled, voiceEnabled]);

  return (
    <div className="bg-light-grid min-h-[calc(100vh-4rem)] px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        {/* Top Lobby Banner */}
        <div className="glass-panel-strong flex flex-wrap items-center justify-between gap-4 rounded-3xl px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-blue-600 text-white">
              <Monitor className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-xl font-extrabold text-slate-950 sm:text-2xl">
                QueueWise Live Lobby Display
              </h1>
              <p className="text-xs font-semibold text-slate-600">
                Real-time counter assignments & next-in-line tokens
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setVoiceEnabled((v) => !v)}
              className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-bold transition ${
                voiceEnabled
                  ? 'border-blue-600 bg-blue-50 text-blue-800'
                  : 'border-slate-200 bg-white text-slate-700'
              }`}
            >
              {voiceEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
              Voice Chime: {voiceEnabled ? 'ON' : 'OFF'}
            </button>
            <div className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-2 font-mono text-sm font-bold text-white">
              <Clock className="h-4 w-4 text-sky-300" />
              {clock}
            </div>
          </div>
        </div>

        {/* Highlight Banner when a ticket was just called */}
        {lastCalled && (
          <div className="mt-5 animate-pulse rounded-3xl border-2 border-emerald-400 bg-emerald-50 px-6 py-4 text-center shadow-glass">
            <p className="text-xs font-extrabold uppercase tracking-widest text-emerald-700">
              Now Calling
            </p>
            <p className="mt-1 font-mono text-3xl font-extrabold text-emerald-950">
              {lastCalled.ticketNumber} → {lastCalled.counterName}
            </p>
          </div>
        )}

        <div className="mt-6 grid gap-6 lg:grid-cols-12">
          {/* NOW SERVING (Counters) */}
          <div className="lg:col-span-7">
            <div className="glass-panel-strong rounded-3xl p-6">
              <div className="flex items-center justify-between border-b border-slate-200 pb-4">
                <h2 className="text-lg font-extrabold text-slate-950">Now Serving at Counters</h2>
                <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-800">
                  {data?.counters.length || 0} Open Desks
                </span>
              </div>

              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                {(data?.counters || []).length === 0 ? (
                  <div className="col-span-2 rounded-2xl border border-slate-200 bg-slate-50/80 p-8 text-center text-sm font-medium text-slate-600">
                    {data
                      ? 'No counters are currently marked open.'
                      : 'Counters and Now Serving displays appear here automatically once MongoDB is connected in .env.'}
                  </div>
                ) : (
                  (data?.counters || []).map((counter) => {
                    const ticket = counter.currentTicketId;
                    const srv =
                      ticket && typeof ticket.serviceId === 'object'
                        ? (ticket.serviceId as Service)
                        : null;

                    return (
                      <div
                        key={counter._id}
                        className={`rounded-2xl border p-5 transition ${
                          ticket
                            ? 'border-blue-300 bg-gradient-to-br from-white to-blue-50/70 shadow-sm'
                            : 'border-slate-200 bg-slate-50/70'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-extrabold text-slate-900">{counter.name}</span>
                          <span className="rounded-lg bg-white px-2 py-0.5 font-mono text-[11px] font-bold text-slate-600 shadow-sm">
                            {counter.code}
                          </span>
                        </div>
                        <p className="text-xs font-medium text-slate-500">{counter.location}</p>

                        <div className="mt-4">
                          {ticket ? (
                            <>
                              <div className="font-mono text-4xl font-extrabold tracking-tight text-blue-700">
                                {ticket.ticketNumber}
                              </div>
                              <p className="mt-1 text-xs font-bold text-slate-700">
                                {ticket.customerName} · {srv?.name || 'Service'}
                              </p>
                            </>
                          ) : (
                            <div className="py-2 text-sm font-bold text-slate-400">
                              Ready for Next Guest
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>

          {/* UP NEXT */}
          <div className="lg:col-span-5">
            <div className="glass-panel-strong rounded-3xl p-6">
              <div className="flex items-center justify-between border-b border-slate-200 pb-4">
                <h2 className="text-lg font-extrabold text-slate-950">Up Next in Queue</h2>
                <span className="rounded-full bg-blue-50 px-3 py-1 text-xs font-bold text-blue-800">
                  {data?.upNext.length || 0} Waiting
                </span>
              </div>

              <div className="mt-4 space-y-2.5">
                {(data?.upNext || []).length === 0 ? (
                  <p className="py-8 text-center text-sm font-semibold text-slate-500">
                    No guests waiting right now.
                  </p>
                ) : (
                  (data?.upNext || []).map((t, index) => {
                    const srv = typeof t.serviceId === 'object' ? (t.serviceId as Service) : null;
                    return (
                      <div
                        key={t._id}
                        className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-sm"
                      >
                        <div className="flex items-center gap-3">
                          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-slate-100 text-xs font-extrabold text-slate-700">
                            {index + 1}
                          </span>
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-base font-extrabold text-slate-950">
                                {t.ticketNumber}
                              </span>
                              {t.priority !== 'standard' && (
                                <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold uppercase text-amber-900">
                                  {t.priority}
                                </span>
                              )}
                            </div>
                            <p className="text-xs font-medium text-slate-600">
                              {srv?.name || 'Service'}
                            </p>
                          </div>
                        </div>
                        <span className="text-xs font-bold text-blue-700">
                          ~{t.estimatedWaitMinutes}m
                        </span>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
