import React, { useEffect, useRef, useState } from 'react';
import { Bot, Loader2, MessageSquare, Send, Sparkles, X } from 'lucide-react';
import { apiRequest } from '../../lib/api';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  mode?: string;
}

const SUGGESTIONS = [
  'Which service has the shortest wait right now?',
  'How do I book an appointment?',
  'How does priority queue check-in work?',
];

export function GeminiChatbot() {
  const [open, setOpen] = useState(false);
  const [geminiConfigured, setGeminiConfigured] = useState<boolean | null>(null);
  const [modelName, setModelName] = useState('gemini-2.5-flash');
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      content:
        'Hi! I am the QueueWise AI Assistant. Ask me about live wait times, available departments, booking an appointment, or checking your queue status.',
    },
  ]);

  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    apiRequest<{ configured: boolean; model: string }>('/chat/status')
      .then((res) => {
        setGeminiConfigured(res.configured);
        setModelName(res.model);
      })
      .catch(() => setGeminiConfigured(false));
  }, []);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, open]);

  const sendMessage = async (textToSend?: string) => {
    const text = (textToSend ?? input).trim();
    if (!text || sending) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: text,
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    if (!textToSend) setInput('');
    setSending(true);

    try {
      const res = await apiRequest<{
        configured: boolean;
        mode: string;
        model: string;
        reply: string;
      }>('/chat', {
        method: 'POST',
        body: JSON.stringify({
          message: text,
          history: nextHistory
            .filter((m) => m.id !== 'welcome')
            .map((m) => ({ role: m.role, content: m.content })),
        }),
      });

      setGeminiConfigured(res.configured);
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          content: res.reply,
          mode: res.mode,
        },
      ]);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not send message.';
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: 'assistant',
          content: `Unable to reach assistant: ${msg}`,
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    sendMessage();
  };

  return (
    <div className="fixed bottom-5 right-5 z-50">
      {open ? (
        <div
          data-testid="chatbot-panel"
          className="glass-panel-strong flex h-[470px] w-[350px] max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-2xl"
        >
          {/* Header */}
          <div className="flex items-center justify-between border-b border-slate-200 bg-gradient-to-r from-blue-600 to-indigo-600 px-4 py-3 text-white">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/20">
                <Bot className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold leading-tight">QueueWise AI</h3>
                <p className="flex items-center gap-1 text-[11px] text-blue-100">
                  <Sparkles className="h-3 w-3" />
                  {geminiConfigured ? `Gemini (${modelName})` : 'Add GEMINI_API_KEY in .env'}
                </p>
              </div>
            </div>
            <button
              type="button"
              aria-label="Close chatbot"
              onClick={() => setOpen(false)}
              className="rounded-lg p-1 text-white/85 transition hover:bg-white/20 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Messages */}
          <div ref={scrollRef} className="flex-1 space-y-3 overflow-y-auto bg-slate-50/75 p-3.5">
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed shadow-sm ${
                    msg.role === 'user'
                      ? 'rounded-br-sm bg-blue-600 text-white'
                      : 'rounded-bl-sm border border-slate-200 bg-white text-slate-800'
                  }`}
                >
                  {msg.content}
                </div>
              </div>
            ))}

            {sending && (
              <div className="flex justify-start">
                <div className="inline-flex items-center gap-2 rounded-2xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-600 shadow-sm">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-600" />
                  Thinking...
                </div>
              </div>
            )}
          </div>

          {/* Quick prompts */}
          {messages.length <= 2 && (
            <div className="flex flex-wrap gap-1.5 border-t border-slate-100 bg-white px-3 py-2">
              {SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => sendMessage(s)}
                  className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700 transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700"
                >
                  {s}
                </button>
              ))}
            </div>
          )}

          {/* Input */}
          <form
            onSubmit={handleSubmit}
            className="flex items-center gap-2 border-t border-slate-200 bg-white p-2.5"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about wait times, booking..."
              className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none"
            />
            <button
              type="submit"
              disabled={!input.trim() || sending}
              aria-label="Send message"
              className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-blue-600 text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" />
            </button>
          </form>
        </div>
      ) : (
        <button
          type="button"
          data-testid="chatbot-toggle"
          onClick={() => setOpen(true)}
          className="group flex cursor-pointer items-center gap-2.5 rounded-full border border-blue-200 bg-white/95 px-4 py-3 text-sm font-bold text-slate-900 shadow-glass-lg backdrop-blur-xl transition hover:border-blue-400 hover:shadow-xl"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-blue-600 to-indigo-600 text-white shadow-sm">
            <MessageSquare className="h-4 w-4" />
          </span>
          <span className="hidden sm:inline">Ask QueueWise AI</span>
          <span
            className={`h-2 w-2 rounded-full ${
              geminiConfigured ? 'bg-emerald-500' : 'bg-amber-400'
            }`}
          />
        </button>
      )}
    </div>
  );
}
