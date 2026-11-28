import React, {useEffect} from 'react';
import {CheckCircle2, Circle, RefreshCw} from 'lucide-react';
import {useApp} from '@/src/context/AppContext';
import {CostTier, PriorityLevel} from '@/src/types';

function costLabel(cost: CostTier): string {
  if (cost === 'free') return 'Free';
  if (cost === 'low_cost') return 'Low cost';
  return 'Optional purchase';
}

function priorityStyle(priority: PriorityLevel): string {
  if (priority === 'high') return 'text-amber-800 bg-amber-50 border-amber-200';
  if (priority === 'medium') return 'text-[#0F5E4D] bg-[#E6F4F0] border-teal-200';
  return 'text-slate-600 bg-slate-100 border-slate-200';
}

export const DailyPlanPage: React.FC = () => {
  const {dailyPlan, regenerateDailyPlan, togglePlanStep, profile, airQuality} = useApp();

  useEffect(() => {
    if (!dailyPlan) {
      regenerateDailyPlan();
    }
  }, [dailyPlan, regenerateDailyPlan]);

  const totalSteps = dailyPlan?.steps.length ?? 0;
  const completedCount = dailyPlan?.completedIds.length ?? 0;
  const progressPct = totalSteps > 0 ? Math.round((completedCount / totalSteps) * 100) : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            Personalized Daily Plan
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            Tailored for {profile.city} · {profile.lifestyle.replace('_', ' ')} ·{' '}
            {profile.commuteMethod.replace('_', ' ')} commute
            {airQuality?.usAqi !== null && airQuality
              ? ` · Current US AQI ${Math.round(airQuality.usAqi)}`
              : ''}
          </p>
        </div>

        <button
          type="button"
          onClick={() => regenerateDailyPlan()}
          className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-xl bg-[#0F5E4D] text-white text-sm font-medium hover:bg-[#0B4A3D] transition-colors cursor-pointer whitespace-nowrap self-start sm:self-auto"
        >
          <RefreshCw className="w-4 h-4" />
          <span>Regenerate for current conditions</span>
        </button>
      </div>

      {/* Progress Summary */}
      <section className="bg-white rounded-2xl border border-slate-200/80 p-5">
        <div className="flex items-center justify-between text-sm font-semibold text-slate-900">
          <span>Today&apos;s completion progress</span>
          <span className="font-mono-num text-[#0F5E4D]">
            {completedCount} / {totalSteps} actions ({progressPct}%)
          </span>
        </div>
        <div className="mt-3 h-2.5 w-full rounded-full bg-slate-100 overflow-hidden">
          <div
            className="h-full bg-[#0F5E4D] transition-all duration-300"
            style={{width: `${progressPct}%`}}
          />
        </div>
        {dailyPlan && (
          <div className="mt-2.5 text-xs text-slate-500">
            Plan date: {dailyPlan.date} · Generated at{' '}
            {new Date(dailyPlan.generatedAt).toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
            })}
            {dailyPlan.aqiAtGeneration !== null
              ? ` · Baseline: ${dailyPlan.aqiStandardLabel} ${dailyPlan.aqiAtGeneration}`
              : ' · Baseline: Live AQI unavailable'}
          </div>
        )}
      </section>

      {/* Schedule Steps */}
      <div className="space-y-4">
        {(dailyPlan?.steps ?? []).map((step) => {
          const done = dailyPlan?.completedIds.includes(step.id) ?? false;
          return (
            <article
              key={step.id}
              className={`bg-white rounded-2xl border p-5 transition-colors ${
                done ? 'border-teal-200 bg-teal-50/20' : 'border-slate-200/80'
              }`}
            >
              <div className="flex items-start gap-3.5">
                <button
                  type="button"
                  onClick={() => togglePlanStep(step.id)}
                  aria-label={done ? `Mark ${step.period} incomplete` : `Mark ${step.period} completed`}
                  className="min-h-[44px] min-w-[44px] -ml-2 -mt-2 flex items-center justify-center text-[#0F5E4D] cursor-pointer shrink-0"
                >
                  {done ? (
                    <CheckCircle2 className="w-6 h-6 fill-[#0F5E4D] text-white" />
                  ) : (
                    <Circle className="w-6 h-6 text-slate-300 hover:text-[#0D9488]" />
                  )}
                </button>

                <div className="flex-1 min-w-0 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#0D9488]">{step.period}</span>
                    <div className="flex items-center gap-2 text-xs">
                      <span className="text-slate-500">Cost: {costLabel(step.cost)}</span>
                      <span
                        className={`px-2 py-0.5 rounded-md border text-[11px] font-medium ${priorityStyle(
                          step.priority,
                        )}`}
                      >
                        {step.priority} priority
                      </span>
                    </div>
                  </div>

                  <h2
                    className={`font-display text-base font-semibold ${
                      done ? 'line-through text-slate-500' : 'text-slate-900'
                    }`}
                  >
                    {step.action}
                  </h2>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 text-xs text-slate-600">
                    <div>
                      <span className="font-semibold text-slate-800">Why recommended: </span>
                      {step.reason}
                    </div>
                    <div>
                      <span className="font-semibold text-slate-800">Expected impact: </span>
                      {step.impact}
                    </div>
                  </div>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
};
