import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  BarChart3,
  Bot,
  CalendarClock,
  CheckCircle2,
  Clock,
  Layers,
  Monitor,
  ShieldCheck,
  Sparkles,
  Ticket,
  UserCheck,
  Users,
  Zap,
} from 'lucide-react';
import { QueueWise3DScene } from '../components/three/QueueWise3DScene';
import { TiltCard } from '../components/ui/TiltCard';
import { JoinQueueModal } from '../components/queue/JoinQueueModal';
import { BookAppointmentModal } from '../components/queue/BookAppointmentModal';
import { DigitalTicketPass } from '../components/queue/DigitalTicketPass';
import { apiRequest } from '../lib/api';
import { useQueueStream } from '../context/QueueStreamContext';
import type { Appointment, QueueTicket, Service } from '../lib/types';

const PREVIEW_SERVICES: Service[] = [
  {
    _id: 'preview-1',
    name: 'General Consultation',
    code: 'GC',
    category: 'Consultation',
    description: 'Comprehensive in-person consultation, intake assessment, and advisory session.',
    avgServiceMinutes: 12,
    slotDurationMinutes: 20,
    countersCount: 2,
    dailyCapacity: 150,
    operatingHours: { start: '08:00', end: '20:00', workingDays: [1, 2, 3, 4, 5, 6] },
    colorAccent: '#2563EB',
    icon: 'Stethoscope',
    isActive: true,
    metrics: {
      waitingCount: 3,
      servingCount: 2,
      openCounters: 2,
      effectiveCounters: 2,
      dynamicAvgMinutes: 12,
      estimatedWaitMinutes: 18,
    },
  },
  {
    _id: 'preview-2',
    name: 'Priority Express Desk',
    code: 'PE',
    category: 'Express',
    description: 'Fast-track drop-off, senior priority, and pre-verified quick turnaround requests.',
    avgServiceMinutes: 5,
    slotDurationMinutes: 15,
    countersCount: 2,
    dailyCapacity: 220,
    operatingHours: { start: '08:00', end: '20:00', workingDays: [1, 2, 3, 4, 5, 6] },
    colorAccent: '#059669',
    icon: 'Zap',
    isActive: true,
    metrics: {
      waitingCount: 1,
      servingCount: 1,
      openCounters: 2,
      effectiveCounters: 2,
      dynamicAvgMinutes: 5,
      estimatedWaitMinutes: 3,
    },
  },
  {
    _id: 'preview-3',
    name: 'Document Verification',
    code: 'DV',
    category: 'Verification',
    description: 'Identity verification, notarized paperwork review, and official clearance stamping.',
    avgServiceMinutes: 9,
    slotDurationMinutes: 20,
    countersCount: 2,
    dailyCapacity: 140,
    operatingHours: { start: '08:30', end: '19:30', workingDays: [1, 2, 3, 4, 5, 6] },
    colorAccent: '#4F46E5',
    icon: 'FileCheck2',
    isActive: true,
    metrics: {
      waitingCount: 2,
      servingCount: 1,
      openCounters: 2,
      effectiveCounters: 2,
      dynamicAvgMinutes: 9,
      estimatedWaitMinutes: 9,
    },
  },
];

const SCROLL_STAGES = [
  { label: '01 · 3D Spatial Hub', threshold: 0.0 },
  { label: '02 · Queue Spline Flow', threshold: 0.25 },
  { label: '03 · Live Service Desks', threshold: 0.52 },
  { label: '04 · Telemetry & Forecast', threshold: 0.78 },
];

export function LandingPage() {
  const navigate = useNavigate();
  const { version } = useQueueStream();
  const [scrollProgress, setScrollProgress] = useState(0);
  const [services, setServices] = useState<Service[]>([]);
  const [isLiveDb, setIsLiveDb] = useState(false);

  const [joinModalOpen, setJoinModalOpen] = useState(false);
  const [bookModalOpen, setBookModalOpen] = useState(false);
  const [selectedServiceId, setSelectedServiceId] = useState<string>('');
  const [recentTicket, setRecentTicket] = useState<QueueTicket | null>(null);
  const [recentAppointment, setRecentAppointment] = useState<Appointment | null>(null);

  const fetchServices = useCallback(async () => {
    try {
      const data = await apiRequest<{ services: Service[] }>('/services');
      if (data.services && data.services.length > 0) {
        setServices(data.services);
        setIsLiveDb(true);
        return;
      }
    } catch {
      // Fallback to crisp visual preview if MongoDB isn't configured yet
    }
    setServices(PREVIEW_SERVICES);
    setIsLiveDb(false);
  }, []);

  useEffect(() => {
    fetchServices();
  }, [fetchServices, version]);

  const activeStageIndex = SCROLL_STAGES.reduce(
    (acc, stage, idx) => (scrollProgress >= stage.threshold ? idx : acc),
    0
  );

  const openJoinFor = (serviceId?: string) => {
    if (!isLiveDb) {
      navigate('/login');
      return;
    }
    setSelectedServiceId(serviceId || services[0]?._id || '');
    setJoinModalOpen(true);
  };

  const openBookFor = (serviceId?: string) => {
    if (!isLiveDb) {
      navigate('/login');
      return;
    }
    setSelectedServiceId(serviceId || services[0]?._id || '');
    setBookModalOpen(true);
  };

  return (
    <div className="relative min-h-screen text-slate-900">
      {/* Interactive Light 3D Scroll-Choreographed WebGL Background */}
      <QueueWise3DScene onScrollProgress={setScrollProgress} />

      {/* 3D Scroll Progress HUD (Bottom-Left clear of section headings) */}
      <aside className="pointer-events-none fixed bottom-5 left-5 z-30 hidden lg:block">
        <div className="glass-panel pointer-events-auto flex items-center gap-3 rounded-2xl px-3.5 py-2.5">
          <div className="flex items-center gap-2 text-[11px] font-extrabold uppercase tracking-wider text-slate-700">
            <span className="h-2 w-2 rounded-full bg-blue-600" />
            <span>3D Scroll</span>
            <span className="font-mono text-blue-700">{Math.round(scrollProgress * 100)}%</span>
          </div>
          <span className="h-3.5 w-px bg-slate-300" />
          <span className="text-xs font-bold text-slate-900">
            {SCROLL_STAGES[activeStageIndex]?.label}
          </span>
        </div>
      </aside>

      {/* Main Content Foreground */}
      <main className="relative z-10">
        {/* SECTION 1: HERO */}
        <section className="mx-auto flex min-h-[90vh] max-w-7xl items-center px-4 py-16 sm:px-6 lg:px-8">
          <div className="grid w-full items-center gap-10 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <div className="glass-panel inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-xs font-bold text-slate-800">
                <Sparkles className="h-3.5 w-3.5 text-blue-600" />
                Next-Gen Virtual Queue & Appointment Intelligence
              </div>

              <h1 className="mt-6 text-4xl font-extrabold tracking-tight text-slate-950 sm:text-5xl lg:text-6xl lg:leading-[1.08]">
                Zero Crowds.
                <span className="block bg-gradient-to-r from-blue-700 via-indigo-700 to-sky-600 bg-clip-text text-transparent">
                  Effortless Wait Flow.
                </span>
              </h1>

              <p className="mt-5 max-w-xl text-base font-medium leading-relaxed text-slate-700 sm:text-lg">
                QueueWise replaces crowded lobbies with real-time virtual tokens, intelligent wait
                forecasting, instant slot booking, and an interactive Gemini AI concierge — all
                synced live across counters.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3.5">
                <button
                  type="button"
                  onClick={() => openJoinFor()}
                  className="inline-flex items-center gap-2 rounded-2xl bg-blue-600 px-6 py-3.5 text-sm font-bold text-white shadow-glass-lg transition hover:-translate-y-0.5 hover:bg-blue-700"
                >
                  <Ticket className="h-4 w-4" />
                  Join Live Queue
                  <ArrowRight className="h-4 w-4" />
                </button>

                <button
                  type="button"
                  onClick={() => openBookFor()}
                  className="inline-flex items-center gap-2 rounded-2xl border border-slate-300 bg-white/95 px-6 py-3.5 text-sm font-bold text-slate-900 shadow-glass transition hover:-translate-y-0.5 hover:border-blue-400"
                >
                  <CalendarClock className="h-4 w-4 text-indigo-600" />
                  Book Appointment
                </button>

                <Link
                  to="/display"
                  className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-white/80 px-5 py-3.5 text-sm font-bold text-slate-800 backdrop-blur transition hover:bg-white"
                >
                  <Monitor className="h-4 w-4 text-emerald-600" />
                  Lobby Board
                </Link>
              </div>

              {/* Dual Login Callout */}
              <div className="mt-7 flex flex-wrap items-center gap-4 text-xs font-semibold text-slate-700">
                <Link
                  to="/login"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white/90 px-3 py-1.5 text-slate-800 hover:border-blue-300"
                >
                  <UserCheck className="h-3.5 w-3.5 text-blue-600" />
                  Customer Portal Login
                </Link>
                <Link
                  to="/admin/login"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white/90 px-3 py-1.5 text-slate-800 hover:border-indigo-300"
                >
                  <ShieldCheck className="h-3.5 w-3.5 text-indigo-600" />
                  Admin & Counter Operations Login
                </Link>
              </div>
            </div>

            {/* Right Hero 3D Interactive Floating Status Card (complements WebGL sculpture behind it) */}
            <div className="lg:col-span-5">
              <TiltCard intensity={10}>
                <div className="glass-panel-strong rounded-3xl p-6">
                  <div className="flex items-center justify-between border-b border-slate-200/80 pb-4">
                    <div>
                      <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                        Live Queue Pulse
                      </p>
                      <h2 className="mt-0.5 text-lg font-extrabold text-slate-950">
                        {isLiveDb ? 'Connected to MongoDB' : 'Real-Time Preview'}
                      </h2>
                    </div>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-800">
                      <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
                      Active
                    </span>
                  </div>

                  <div className="mt-4 space-y-3">
                    {services.slice(0, 3).map((srv) => (
                      <div
                        key={srv._id}
                        className="flex items-center justify-between rounded-2xl border border-slate-200/80 bg-white/90 px-4 py-3 shadow-sm"
                      >
                        <div className="flex items-center gap-3">
                          <span
                            className="flex h-9 w-9 items-center justify-center rounded-xl font-mono text-xs font-extrabold text-white"
                            style={{ backgroundColor: srv.colorAccent }}
                          >
                            {srv.code}
                          </span>
                          <div>
                            <p className="text-sm font-bold text-slate-900">{srv.name}</p>
                            <p className="text-xs font-medium text-slate-600">
                              {srv.metrics?.waitingCount ?? 0} waiting ·{' '}
                              {srv.metrics?.openCounters ?? srv.countersCount} counters
                            </p>
                          </div>
                        </div>
                        <div className="text-right">
                          <span className="font-mono text-sm font-extrabold text-blue-700">
                            ~{srv.metrics?.estimatedWaitMinutes ?? srv.avgServiceMinutes}m
                          </span>
                          <p className="text-[10px] font-semibold uppercase text-slate-500">
                            Est. Wait
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="mt-4 flex items-center justify-between rounded-2xl bg-slate-900 px-4 py-3 text-white">
                    <div className="flex items-center gap-2 text-xs font-semibold">
                      <Bot className="h-4 w-4 text-sky-300" />
                      Gemini AI Concierge ready in bottom-right
                    </div>
                    <Link
                      to="/track"
                      className="text-xs font-bold text-sky-300 hover:text-sky-200"
                    >
                      Track Token →
                    </Link>
                  </div>
                </div>
              </TiltCard>
            </div>
          </div>
        </section>

        {/* Instant feedback banner if user just joined queue or booked right from landing */}
        {(recentTicket || recentAppointment) && (
          <section className="mx-auto max-w-4xl px-4 pb-8 sm:px-6">
            {recentTicket && (
              <div className="mb-4">
                <DigitalTicketPass ticket={recentTicket} />
              </div>
            )}
            {recentAppointment && (
              <div className="glass-panel-strong flex flex-wrap items-center justify-between gap-4 rounded-3xl border-emerald-200 p-5">
                <div className="flex items-center gap-3">
                  <CheckCircle2 className="h-7 w-7 text-emerald-600" />
                  <div>
                    <p className="text-sm font-extrabold text-slate-950">
                      Appointment Confirmed: {recentAppointment.confirmationCode}
                    </p>
                    <p className="text-xs font-medium text-slate-700">
                      {recentAppointment.date} at {recentAppointment.startTime} ·{' '}
                      {recentAppointment.customerName}
                    </p>
                  </div>
                </div>
                <Link
                  to="/track"
                  className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white"
                >
                  View in Tracker
                </Link>
              </div>
            )}
          </section>
        )}

        {/* SECTION 2: 3D SCROLL FLOW EXPLAINER */}
        <section className="mx-auto max-w-7xl px-4 py-24 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-bold text-blue-800">
              <Layers className="h-3.5 w-3.5" />
              Scroll-Choreographed Architecture
            </span>
            <h2 className="mt-4 text-3xl font-extrabold tracking-tight text-slate-950 sm:text-4xl">
              From arrival to resolution in four synchronized steps
            </h2>
            <p className="mt-3 text-base font-medium text-slate-700">
              Watch the 3D scene glide as you scroll — mirroring how QueueWise routes visitors,
              balances counter load, and eliminates bottlenecks.
            </p>
          </div>

          <div className="mt-12 grid gap-6 md:grid-cols-2 lg:grid-cols-4">
            {[
              {
                step: '01',
                title: 'Virtual Token or Slot',
                desc: 'Join a live queue remotely or book an exact appointment window with live capacity checks.',
                icon: Ticket,
                color: 'bg-blue-600',
              },
              {
                step: '02',
                title: 'Dynamic EWT Engine',
                desc: 'Wait times adapt in real time using active counter counts and rolling service durations.',
                icon: Clock,
                color: 'bg-indigo-600',
              },
              {
                step: '03',
                title: 'Priority Smart Dispatch',
                desc: 'Appointments check in seamlessly with priority routing alongside walk-in and accessible tiers.',
                icon: Zap,
                color: 'bg-emerald-600',
              },
              {
                step: '04',
                title: 'Live Lobby & AI Help',
                desc: 'SSE pushes instant call alerts to customer passes, lobby screens, and the Gemini AI assistant.',
                icon: Sparkles,
                color: 'bg-sky-600',
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <TiltCard key={item.step} intensity={9}>
                  <div className="glass-panel h-full rounded-3xl p-6">
                    <div className="flex items-center justify-between">
                      <div
                        className={`flex h-11 w-11 items-center justify-center rounded-2xl ${item.color} text-white shadow-sm`}
                      >
                        <Icon className="h-5 w-5" />
                      </div>
                      <span className="font-mono text-sm font-extrabold text-slate-400">
                        {item.step}
                      </span>
                    </div>
                    <h3 className="mt-5 text-lg font-extrabold text-slate-950">{item.title}</h3>
                    <p className="mt-2 text-sm font-medium leading-relaxed text-slate-700">
                      {item.desc}
                    </p>
                  </div>
                </TiltCard>
              );
            })}
          </div>
        </section>

        {/* SECTION 3: LIVE SERVICE DIRECTORY */}
        <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-800">
                <Users className="h-3.5 w-3.5" />
                Live Service Desks
              </span>
              <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-slate-950 sm:text-4xl">
                Pick a service & step right into line
              </h2>
            </div>
            <Link
              to="/track"
              className="rounded-xl border border-slate-300 bg-white/90 px-4 py-2 text-sm font-bold text-slate-800 shadow-sm hover:border-blue-400"
            >
              Already have a token? Track it →
            </Link>
          </div>

          <div className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {services.map((srv) => (
              <TiltCard key={srv._id} intensity={7}>
                <div className="glass-panel-strong flex h-full flex-col justify-between rounded-3xl p-6">
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <span
                        className="rounded-xl px-3 py-1 font-mono text-xs font-extrabold text-white shadow-sm"
                        style={{ backgroundColor: srv.colorAccent }}
                      >
                        {srv.code} · {srv.category}
                      </span>
                      <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-700">
                        ~{srv.metrics?.estimatedWaitMinutes ?? srv.avgServiceMinutes} min wait
                      </span>
                    </div>

                    <h3 className="mt-4 text-xl font-extrabold text-slate-950">{srv.name}</h3>
                    <p className="mt-2 text-sm font-medium leading-relaxed text-slate-700">
                      {srv.description}
                    </p>
                  </div>

                  <div className="mt-6">
                    <div className="mb-4 flex items-center justify-between rounded-2xl bg-slate-50 px-3.5 py-2.5 text-xs font-semibold text-slate-700">
                      <span>{srv.metrics?.waitingCount ?? 0} waiting</span>
                      <span>{srv.metrics?.openCounters ?? srv.countersCount} active counters</span>
                      <span>{srv.slotDurationMinutes}m slots</span>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() => openJoinFor(srv._id)}
                        className="rounded-xl bg-blue-600 px-3 py-2.5 text-xs font-bold text-white transition hover:bg-blue-700"
                      >
                        Take Token
                      </button>
                      <button
                        type="button"
                        onClick={() => openBookFor(srv._id)}
                        className="rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-xs font-bold text-slate-900 transition hover:border-indigo-400 hover:bg-indigo-50"
                      >
                        Book Slot
                      </button>
                    </div>
                  </div>
                </div>
              </TiltCard>
            ))}
          </div>
        </section>

        {/* SECTION 4: ANALYTICS & DUAL PORTAL CTA */}
        <section className="mx-auto max-w-7xl px-4 py-24 sm:px-6 lg:px-8">
          <div className="glass-panel-strong rounded-[2rem] p-8 sm:p-12">
            <div className="grid items-center gap-10 lg:grid-cols-12">
              <div className="lg:col-span-7">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-bold text-indigo-800">
                  <BarChart3 className="h-3.5 w-3.5" />
                  Operations & Customer Control
                </span>
                <h2 className="mt-4 text-3xl font-extrabold tracking-tight text-slate-950 sm:text-4xl">
                  Built for both guests and high-volume service teams
                </h2>
                <p className="mt-3 text-base font-medium text-slate-700">
                  Customers manage tokens, check-ins, and rescheduling from their clean personal
                  portal. Administrators orchestrate counters, call next tickets, configure services,
                  and monitor hourly throughput from the Operations Console.
                </p>

                <div className="mt-8 flex flex-wrap gap-3.5">
                  <Link
                    to="/login"
                    className="inline-flex items-center gap-2 rounded-2xl bg-blue-600 px-6 py-3.5 text-sm font-bold text-white shadow-sm transition hover:bg-blue-700"
                  >
                    <UserCheck className="h-4 w-4" />
                    Normal User Login
                  </Link>
                  <Link
                    to="/admin/login"
                    className="inline-flex items-center gap-2 rounded-2xl bg-slate-900 px-6 py-3.5 text-sm font-bold text-white shadow-sm transition hover:bg-slate-800"
                  >
                    <ShieldCheck className="h-4 w-4 text-sky-300" />
                    Admin Operations Login
                  </Link>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 lg:col-span-5">
                {[
                  { label: 'Real-Time SSE Sync', value: '< 100ms', sub: 'Zero manual refresh' },
                  { label: 'Priority Tiers', value: '4 Levels', sub: 'Urgent to Standard' },
                  { label: 'Lobby TV Mode', value: 'Full Screen', sub: 'Voice announce ready' },
                  { label: 'AI Assistant', value: 'Gemini API', sub: 'Live MongoDB grounded' },
                ].map((stat) => (
                  <div
                    key={stat.label}
                    className="rounded-2xl border border-slate-200 bg-white/95 p-4 shadow-sm"
                  >
                    <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      {stat.label}
                    </p>
                    <p className="mt-1 text-2xl font-extrabold text-slate-950">{stat.value}</p>
                    <p className="mt-0.5 text-xs font-semibold text-blue-700">{stat.sub}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      </main>

      <JoinQueueModal
        open={joinModalOpen}
        onClose={() => setJoinModalOpen(false)}
        services={services}
        initialServiceId={selectedServiceId}
        onJoined={(ticket) => setRecentTicket(ticket)}
      />

      <BookAppointmentModal
        open={bookModalOpen}
        onClose={() => setBookModalOpen(false)}
        services={services}
        initialServiceId={selectedServiceId}
        onBooked={(appt) => setRecentAppointment(appt)}
      />
    </div>
  );
}
