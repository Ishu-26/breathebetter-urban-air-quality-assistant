import React, {useEffect, useRef, useState} from 'react';
import {ExternalLink, Globe, RotateCcw, Send, ShieldAlert, Zap} from 'lucide-react';
import {useApp} from '@/src/context/AppContext';
import {generateRuleBasedAssistantResponse} from '@/src/lib/recommendationEngine';
import {stripMarkdownFormatting} from '@/src/lib/textFormat';
import {ChatMessage, ChatMode, GroundingSource} from '@/src/types';

const SUGGESTED_QUESTIONS = [
  'Is it safe to go outside today?',
  'When should I open my windows?',
  'How can I reduce indoor pollution without buying expensive equipment?',
  'What is the best way to travel to college today?',
  'How can my family reduce pollution exposure?',
  'What are the latest winter smog advisories or transit rules in my city?',
];

export const AssistantPage: React.FC = () => {
  const {profile, airQuality, weather, isOnline} = useApp();
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [chatMode, setChatMode] = useState<ChatMode>('standard');
  const [useSearch, setUseSearch] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const threadEndRef = useRef<HTMLDivElement | null>(null);

  const createWelcomeMessage = (): ChatMessage => ({
    id: 'welcome',
    role: 'assistant',
    text: `Hello! Ask any air quality question for ${profile.city}. I maintain multi-turn context across your follow-up questions using live Open-Meteo readings, your ${profile.lifestyle.replace('_', ' ')} routine, and optional Google Search grounding.`,
    createdAt: new Date().toISOString(),
  });

  const [messages, setMessages] = useState<ChatMessage[]>(() => [createWelcomeMessage()]);

  useEffect(() => {
    threadEndRef.current?.scrollIntoView({behavior: 'smooth'});
  }, [messages, loading]);

  const handleResetChat = () => {
    setMessages([createWelcomeMessage()]);
    setErrorMsg(null);
  };

  const askQuestion = async (questionText: string) => {
    const q = questionText.trim();
    if (!q || loading) return;

    setErrorMsg(null);
    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: q,
      createdAt: new Date().toISOString(),
    };

    const priorTurns = messages
      .filter((m) => m.id !== 'welcome')
      .map((m) => ({
        role: m.role === 'user' ? 'user' : 'model',
        text: m.text,
      }));

    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setLoading(true);

    try {
      if (isOnline) {
        try {
          const res = await fetch('/api/chat', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({
              message: q,
              history: priorTurns,
              mode: chatMode,
              useSearch,
              language: profile.language,
              profile: {
                city: profile.city,
                householdSize: profile.householdSize,
                lifestyle: profile.lifestyle,
                commuteMethod: profile.commuteMethod,
                concerns: profile.concerns,
              },
              airQuality: airQuality
                ? {
                    usAqi: airQuality.usAqi,
                    indianNaqi: airQuality.indianNaqi?.value ?? null,
                    pm25: airQuality.pm25,
                    pm10: airQuality.pm10,
                    no2: airQuality.no2,
                    ozone: airQuality.ozone,
                    fetchedAt: airQuality.fetchedAt,
                  }
                : null,
              weather: weather
                ? {
                    temperature: weather.temperature,
                    humidity: weather.humidity,
                    windSpeed: weather.windSpeed,
                    conditionLabel: weather.conditionLabel,
                  }
                : null,
            }),
          });

          const rawBody = await res.text();
          const contentType = res.headers.get('content-type') ?? '';
          if (
            !contentType.includes('application/json') ||
            rawBody.trimStart().startsWith('<')
          ) {
            // Fall through cleanly to local deterministic engine when backend API is unavailable
          } else {
            const payload = JSON.parse(rawBody) as {
              fallback?: boolean;
              reply?: string;
              model?: string;
              grounded?: boolean;
              groundingSources?: GroundingSource[];
              searchNotice?: string;
              error?: string;
            };

            if (!res.ok) {
              setErrorMsg(payload.error ?? `Chat request failed (${res.status}).`);
              return;
            }

            if (!payload.fallback && payload.reply) {
              const assistantMsg: ChatMessage = {
                id: `a-${Date.now()}`,
                role: 'assistant',
                text: stripMarkdownFormatting(payload.reply),
                modelUsed: payload.model,
                groundingSources: payload.groundingSources,
                searchNotice: payload.searchNotice,
                createdAt: new Date().toISOString(),
              };
              setMessages((prev) => [...prev, assistantMsg]);
              return;
            }
          }
        } catch (err) {
          if (!navigator.onLine) {
            // Fall through to local deterministic engine offline
          } else {
            setErrorMsg(
              err instanceof Error ? err.message : 'Unable to reach Gemini chat service.',
            );
            return;
          }
        }
      }

      // Local deterministic rule-based engine fallback (offline or no server key)
      const structured = generateRuleBasedAssistantResponse({
        question: q,
        profile,
        airQuality,
        weather,
      });

      const assistantMsg: ChatMessage = {
        id: `a-${Date.now()}`,
        role: 'assistant',
        text: structured.directAnswer,
        structured,
        modelUsed: 'local-rule-engine',
        createdAt: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            Air Quality Gemini Assistant
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Multi-turn chat grounded in live Open-Meteo readings for {profile.city} and optional
            Google Search advisories.
          </p>
        </div>

        <button
          type="button"
          onClick={handleResetChat}
          className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 rounded-xl border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer self-start sm:self-auto"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>New conversation</span>
        </button>
      </div>

      {/* Model & Search Grounding Controls */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 p-1 bg-slate-100 rounded-xl">
          <button
            type="button"
            onClick={() => setChatMode('standard')}
            className={`min-h-[36px] px-3 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
              chatMode === 'standard'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Balanced (Gemini 4 Hydrogen)
          </button>
          <button
            type="button"
            onClick={() => setChatMode('fast')}
            className={`inline-flex items-center gap-1 min-h-[36px] px-3 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
              chatMode === 'fast'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Zap className="w-3.5 h-3.5 text-[#0D9488]" />
            <span>Fast (Flash Lite)</span>
          </button>
        </div>

        <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer min-h-[36px] px-2">
          <input
            type="checkbox"
            checked={useSearch}
            onChange={(e) => setUseSearch(e.target.checked)}
            className="w-4 h-4 accent-[#0F5E4D] rounded"
          />
          <Globe className="w-3.5 h-3.5 text-[#0284C7]" />
          <span>Google Search Grounding</span>
        </label>
      </div>

      {/* Suggested Prompts */}
      <div className="flex flex-wrap gap-2">
        {SUGGESTED_QUESTIONS.map((prompt) => (
          <button
            key={prompt}
            type="button"
            onClick={() => askQuestion(prompt)}
            disabled={loading}
            className="min-h-[40px] px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-xs font-medium text-slate-700 hover:border-teal-300 hover:text-[#0F5E4D] transition-colors text-left cursor-pointer"
          >
            {prompt}
          </button>
        ))}
      </div>

      {/* Scrollable Multi-Turn Thread */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-4 sm:p-6 space-y-5">
        <div className="space-y-4 max-h-[54vh] overflow-y-auto pr-1">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              {msg.role === 'user' ? (
                <div className="max-w-[85%] rounded-2xl bg-[#0F5E4D] text-white px-4 py-3 text-sm leading-relaxed">
                  {msg.text}
                </div>
              ) : (
                <div className="w-full max-w-3xl rounded-2xl bg-[#F6FAF8] border border-slate-200/80 p-4 sm:p-5 space-y-3">
                  <div className="text-sm text-slate-900 leading-relaxed whitespace-pre-line">
                    {stripMarkdownFormatting(msg.text)}
                  </div>

                  {msg.searchNotice && (
                    <div className="rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-[11px] text-amber-900">
                      {msg.searchNotice}
                    </div>
                  )}

                  {msg.groundingSources && msg.groundingSources.length > 0 && (
                    <div className="pt-2 border-t border-slate-200/70">
                      <div className="text-[11px] font-semibold text-slate-700 mb-1.5">
                        Google Search Sources
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {msg.groundingSources.map((src) => (
                          <a
                            key={src.uri}
                            href={src.uri}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-xs text-[#0284C7] hover:underline max-w-full"
                          >
                            <span className="truncate max-w-[220px]">{src.title}</span>
                            <ExternalLink className="w-3 h-3 shrink-0" />
                          </a>
                        ))}
                      </div>
                    </div>
                  )}

                  {msg.structured && (
                    <div className="space-y-3 pt-2 border-t border-slate-200/70 text-xs text-slate-700">
                      {msg.structured.recommendations.length > 0 && (
                        <div>
                          <div className="font-semibold text-slate-900 mb-1">
                            Recommended steps
                          </div>
                          <ul className="list-disc pl-5 space-y-1">
                            {msg.structured.recommendations.map((rec, idx) => (
                              <li key={idx} className="leading-relaxed">
                                {rec}
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {msg.structured.reasons.length > 0 && (
                        <div>
                          <div className="font-semibold text-slate-900 mb-1">Why</div>
                          <ul className="space-y-1 text-slate-600">
                            {msg.structured.reasons.map((r, idx) => (
                              <li key={idx}>{r}</li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {msg.structured.expectedImpact && (
                        <div>
                          <span className="font-semibold text-slate-900">Expected impact: </span>
                          <span>{msg.structured.expectedImpact}</span>
                        </div>
                      )}

                      {msg.structured.exposureVsEmissionNote && (
                        <div className="rounded-xl bg-white border border-slate-200/80 p-3 text-slate-700">
                          <span className="font-semibold text-[#0F5E4D]">
                            Exposure vs. emissions:{' '}
                          </span>
                          {msg.structured.exposureVsEmissionNote}
                        </div>
                      )}

                      {msg.structured.dataLimitations && (
                        <div className="flex items-start gap-2 text-[11px] text-slate-500">
                          <ShieldAlert className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                          <span>{msg.structured.dataLimitations}</span>
                        </div>
                      )}
                    </div>
                  )}

                  {msg.modelUsed && (
                    <div className="text-[11px] text-slate-400">
                      Model: {msg.modelUsed}
                      {msg.groundingSources && msg.groundingSources.length > 0
                        ? ' · Grounded with Google Search'
                        : ''}
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}

          {loading && (
            <div className="text-xs text-slate-500">
              Thinking with {chatMode === 'fast' ? 'gemini-3.1-flash-lite' : 'gemini-4-hydrogen'}…
            </div>
          )}
          <div ref={threadEndRef} />
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-red-800"
          >
            {errorMsg}
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            askQuestion(input);
          }}
          className="pt-3 border-t border-slate-100 flex gap-2"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask a question or follow-up (conversation history is preserved)…"
            aria-label="Ask air quality question"
            className="flex-1 min-h-[44px] px-4 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0D9488]"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 rounded-xl bg-[#0F5E4D] text-white text-sm font-medium hover:bg-[#0B4A3D] transition-colors disabled:opacity-50 cursor-pointer whitespace-nowrap"
          >
            <Send className="w-4 h-4" />
            <span className="hidden sm:inline">Send</span>
          </button>
        </form>
      </div>
    </div>
  );
};
