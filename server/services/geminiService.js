import { GoogleGenAI } from '@google/genai';
import { getEnv, isGeminiConfigured } from '../config/env.js';
import { getDbStatus } from '../config/db.js';
import { Service } from '../models/Service.js';
import { Counter } from '../models/Counter.js';
import { QueueTicket } from '../models/QueueTicket.js';
import { Appointment } from '../models/Appointment.js';
import { computeServiceMetrics, getDayKey } from './queueEngine.js';

async function buildLiveContext(user = null) {
  const dbStatus = getDbStatus();
  if (!dbStatus.connected) {
    return {
      dbConnected: false,
      services: [],
      userTickets: [],
      userAppointments: [],
      summaryText: 'Database is currently not connected (waiting for MONGODB_URI in .env).',
    };
  }

  const dayKey = getDayKey();
  const [services, openCounters] = await Promise.all([
    Service.find({ isActive: true }).sort({ name: 1 }).lean(),
    Counter.find({ status: 'open' }).select('name location').lean(),
  ]);

  const serviceSummaries = await Promise.all(
    services.map(async (service) => {
      const metrics = await computeServiceMetrics(service, dayKey);
      return {
        id: service._id.toString(),
        name: service.name,
        code: service.code,
        category: service.category,
        waitingCount: metrics?.waitingCount || 0,
        servingCount: metrics?.servingCount || 0,
        estimatedWaitMinutes: metrics?.estimatedWaitMinutes || service.avgServiceMinutes,
        hours: `${service.operatingHours?.start || '09:00'}-${service.operatingHours?.end || '18:00'}`,
      };
    })
  );

  let userTickets = [];
  let userAppointments = [];
  if (user) {
    [userTickets, userAppointments] = await Promise.all([
      QueueTicket.find({
        userId: user._id,
        dayKey,
        status: { $in: ['waiting', 'called', 'serving'] },
      })
        .populate('serviceId', 'name code')
        .lean(),
      Appointment.find({
        userId: user._id,
        status: { $in: ['confirmed', 'checked_in'] },
      })
        .populate('serviceId', 'name code')
        .sort({ date: 1, startTime: 1 })
        .limit(5)
        .lean(),
    ]);
  }

  const lines = [
    `Today's date: ${dayKey}`,
    `Open service counters (${openCounters.length}): ${openCounters.map((c) => `${c.name} (${c.location})`).join(', ') || 'None'}`,
    'Active Services & Live Queue Status:',
    ...serviceSummaries.map(
      (s) =>
        `- ${s.name} [${s.code}] (${s.category}): ${s.waitingCount} waiting, ${s.servingCount} being served, ~${s.estimatedWaitMinutes} min est. wait, hours ${s.hours}`
    ),
  ];

  if (user) {
    lines.push(`Signed-in User: ${user.name} (${user.role})`);
    if (userTickets.length > 0) {
      lines.push(
        `User's Active Queue Tickets: ${userTickets
          .map(
            (t) =>
              `${t.ticketNumber} for ${t.serviceId?.name || 'Service'} (status: ${t.status}${t.counterName ? `, counter: ${t.counterName}` : ''}, est. wait: ${t.estimatedWaitMinutes}m)`
          )
          .join('; ')}`
      );
    } else {
      lines.push('User has no active queue tickets today.');
    }
    if (userAppointments.length > 0) {
      lines.push(
        `User's Upcoming Appointments: ${userAppointments
          .map(
            (a) =>
              `${a.confirmationCode}: ${a.serviceId?.name || 'Service'} on ${a.date} at ${a.startTime} (${a.status})`
          )
          .join('; ')}`
      );
    }
  }

  return {
    dbConnected: true,
    services: serviceSummaries,
    userTickets,
    userAppointments,
    summaryText: lines.join('\n'),
  };
}

function buildFallbackReply(message, liveContext) {
  const lower = message.toLowerCase();
  const sortedByWait = [...liveContext.services].sort(
    (a, b) => a.estimatedWaitMinutes - b.estimatedWaitMinutes
  );

  let answer = '';
  if (liveContext.dbConnected && sortedByWait.length > 0) {
    if (lower.includes('wait') || lower.includes('short') || lower.includes('fast') || lower.includes('queue')) {
      const top = sortedByWait[0];
      answer = `Right now, **${top.name} (${top.code})** has the shortest estimated wait at **~${top.estimatedWaitMinutes} min** (${top.waitingCount} waiting). Other active queues:\n${sortedByWait
        .slice(0, 4)
        .map((s) => `• ${s.name}: ~${s.estimatedWaitMinutes} min (${s.waitingCount} waiting)`)
        .join('\n')}`;
    } else if (lower.includes('ticket') || lower.includes('status') || lower.includes('appointment')) {
      if (liveContext.userTickets.length > 0 || liveContext.userAppointments.length > 0) {
        const t = liveContext.userTickets[0];
        const a = liveContext.userAppointments[0];
        answer = [
          t ? `Your active ticket is **${t.ticketNumber}** (${t.status}, est. ${t.estimatedWaitMinutes} min).` : '',
          a ? `Your next appointment is **${a.confirmationCode}** on ${a.date} at ${a.startTime}.` : '',
        ]
          .filter(Boolean)
          .join(' ');
      } else {
        answer =
          'Sign in on the Customer Portal (/login) to check your personal tickets and appointments, or use /track with your ticket/confirmation code.';
      }
    }
  }

  const setupNote =
    'Gemini AI is currently in preview mode because `GEMINI_API_KEY` is not yet configured in `.env`. Add your Gemini API key in `.env` and restart the server for full conversational AI assistance!';

  return answer ? `${answer}\n\n_${setupNote}_` : setupNote;
}

export async function generateChatResponse({ message, history = [], user = null }) {
  const liveContext = await buildLiveContext(user);
  const { geminiApiKey, geminiModel } = getEnv();

  if (!isGeminiConfigured()) {
    return {
      configured: false,
      mode: 'setup_required',
      model: geminiModel,
      reply: buildFallbackReply(message, liveContext),
    };
  }

  try {
    const ai = new GoogleGenAI({ apiKey: geminiApiKey });

    const systemInstruction = [
      'You are QueueWise AI Assistant, a concise, friendly, and accurate concierge for the QueueWise Smart Queue and Appointment Management System.',
      'Help visitors and customers choose services, check live queue wait times, understand how to book appointments (/dashboard), join virtual queues, check their ticket status (/track), or use the Live Display Board (/display).',
      'Always base wait times, active services, and user ticket/appointment statuses strictly on the LIVE SYSTEM CONTEXT below. Never invent wait times or confirmation codes.',
      'Keep replies brief (2-5 sentences or clean bullet points) and easy to read.',
      '',
      '=== LIVE SYSTEM CONTEXT ===',
      liveContext.summaryText,
    ].join('\n');

    const recentHistory = history
      .slice(-8)
      .filter((m) => m && typeof m.content === 'string' && ['user', 'assistant'].includes(m.role))
      .map((m) => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: m.content.slice(0, 1200) }],
      }));

    const contents = [
      ...recentHistory,
      { role: 'user', parts: [{ text: message.slice(0, 1500) }] },
    ];

    const response = await ai.models.generateContent({
      model: geminiModel,
      contents,
      config: {
        systemInstruction,
        temperature: 0.4,
        maxOutputTokens: 450,
      },
    });

    const replyText =
      response?.text?.trim() ||
      'I received your question, but Gemini returned an empty response. Please try phrasing it again.';

    return {
      configured: true,
      mode: 'gemini',
      model: geminiModel,
      reply: replyText,
    };
  } catch (err) {
    console.error('[QueueWise Gemini] Error:', err?.message || err);
    return {
      configured: true,
      mode: 'error_fallback',
      model: geminiModel,
      error: err?.message || 'Gemini API request failed.',
      reply:
        'I could not reach the Gemini service just now (check that your GEMINI_API_KEY in `.env` is valid and has quota). Meanwhile, you can check live queue times directly on the Services panel or `/track`.',
    };
  }
}
