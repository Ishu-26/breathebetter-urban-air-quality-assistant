import React, {useState} from 'react';
import {Info, Leaf, PlusCircle} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {useApp} from '@/src/context/AppContext';
import {
  calculateActionImpact,
  EMISSION_FACTORS,
  summarizeImpactLogs,
} from '@/src/lib/impactCalculator';
import {ImpactActionType} from '@/src/types';

export const ImpactPage: React.FC = () => {
  const {impactLogs, addImpactLog} = useApp();
  const [actionType, setActionType] = useState<ImpactActionType>('public_transport');
  const [distanceKm, setDistanceKm] = useState('8');
  const [submitting, setSubmitting] = useState(false);

  const selectedSpec = EMISSION_FACTORS[actionType];
  const summary = summarizeImpactLogs(impactLogs);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const distNum = selectedSpec.requiresDistance ? Math.max(0.5, Number(distanceKm) || 0) : 0;
    const est = calculateActionImpact(actionType, distNum);
    setSubmitting(true);
    try {
      await addImpactLog({
        actionType,
        distanceKm: distNum,
        estimatedCo2Kg: est.estimatedCo2Kg,
        estimatedPmGrams: est.estimatedPmGrams,
        createdAt: new Date().toISOString(),
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900">
          Environmental Impact Calculator
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Log low-emission actions to see transparent estimates of avoided vehicle emissions.
        </p>
      </div>

      {/* Important Conceptual Distinction */}
      <div className="rounded-2xl bg-[#EBF5F2] border border-teal-200/80 p-4 flex items-start gap-3 text-xs sm:text-sm text-[#0F5E4D]">
        <Info className="w-5 h-5 shrink-0 mt-0.5" />
        <p className="leading-relaxed">
          By using public transport instead of a private vehicle, you may have reduced transport
          emissions. This estimate depends on vehicle type, distance, occupancy, and emission
          factors. Reducing community emissions helps overall urban air over time, which is distinct
          from reducing your own immediate personal pollution exposure.
        </p>
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200/80 p-5">
          <div className="text-xs text-slate-500">Estimated CO₂e avoided</div>
          <div className="mt-1 font-mono-num text-2xl font-bold text-slate-900">
            {summary.totalCo2Kg.toFixed(2)} kg
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Monthly estimate: {summary.monthlyCo2Kg.toFixed(2)} kg CO₂e
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 p-5">
          <div className="text-xs text-slate-500">Estimated tailpipe PM avoided</div>
          <div className="mt-1 font-mono-num text-2xl font-bold text-slate-900">
            {summary.totalPmGrams !== null ? `${summary.totalPmGrams.toFixed(3)} g` : 'N/A'}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {summary.totalPmGrams !== null
              ? 'Estimated from distance-logged trips only'
              : 'Log a distance-based trip for PM estimate'}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 p-5">
          <div className="text-xs text-slate-500">Sustainable actions completed</div>
          <div className="mt-1 font-mono-num text-2xl font-bold text-[#0F5E4D]">
            {summary.totalActions}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {summary.weeklyActions} this week · {summary.monthlyActions} past 30 days
          </div>
        </div>
      </div>

      {/* Log Form + Weekly Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/80 p-5 space-y-4"
        >
          <h2 className="font-display text-base font-semibold text-slate-900">
            Log a low-emission action
          </h2>

          <div>
            <label htmlFor="impact-action" className="block text-xs font-medium text-slate-700 mb-1.5">
              Action type
            </label>
            <select
              id="impact-action"
              value={actionType}
              onChange={(e) => setActionType(e.target.value as ImpactActionType)}
              className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0D9488]"
            >
              {Object.values(EMISSION_FACTORS).map((spec) => (
                <option key={spec.type} value={spec.type}>
                  {spec.label}
                </option>
              ))}
            </select>
          </div>

          {selectedSpec.requiresDistance && (
            <div>
              <label htmlFor="impact-km" className="block text-xs font-medium text-slate-700 mb-1.5">
                Trip distance replaced (km)
              </label>
              <input
                id="impact-km"
                type="number"
                min="0.5"
                max="500"
                step="0.5"
                required
                value={distanceKm}
                onChange={(e) => setDistanceKm(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 bg-white text-sm font-mono-num text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0D9488]"
              />
            </div>
          )}

          <p className="text-xs text-slate-500 leading-relaxed">{selectedSpec.assumptionNote}</p>

          <button
            type="submit"
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-xl bg-[#0F5E4D] text-white text-sm font-semibold hover:bg-[#0B4A3D] transition-colors cursor-pointer disabled:opacity-60"
          >
            <PlusCircle className="w-4 h-4" />
            <span>{submitting ? 'Logging…' : 'Log action'}</span>
          </button>
        </form>

        <section className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/80 p-5">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h2 className="font-display text-base font-semibold text-slate-900">
              Weekly estimated CO₂e avoided
            </h2>
            <span className="text-xs text-slate-500">kg CO₂e / day (estimate)</span>
          </div>

          {impactLogs.length === 0 ? (
            <div className="h-56 rounded-xl bg-slate-50 flex flex-col items-center justify-center text-center p-6">
              <Leaf className="w-7 h-7 text-slate-300 mb-2" />
              <p className="text-sm font-medium text-slate-700">No impact actions logged yet</p>
              <p className="mt-1 text-xs text-slate-500 max-w-sm">
                Log your first transit, carpool, walking, or no-idling action to start tracking
                weekly estimates.
              </p>
            </div>
          ) : (
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={summary.weeklySeries} margin={{top: 8, right: 8, left: -16, bottom: 0}}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis dataKey="day" tick={{fontSize: 11, fill: '#64748B'}} axisLine={false} tickLine={false} />
                  <YAxis tick={{fontSize: 11, fill: '#64748B'}} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={{
                      borderRadius: '12px',
                      border: '1px solid #E2E8F0',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="co2Kg" name="Est. kg CO₂e avoided" fill="#0F5E4D" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>
      </div>

      {/* Recent Logs */}
      {impactLogs.length > 0 && (
        <section className="bg-white rounded-2xl border border-slate-200/80 p-5">
          <h2 className="font-display text-base font-semibold text-slate-900 mb-3">
            Logged actions history
          </h2>
          <div className="divide-y divide-slate-100">
            {impactLogs.slice(0, 15).map((log) => (
              <div
                key={log.id}
                className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm"
              >
                <div>
                  <div className="font-medium text-slate-900">
                    {EMISSION_FACTORS[log.actionType]?.label ?? log.actionType}
                  </div>
                  <div className="text-xs text-slate-500">
                    {new Date(log.createdAt).toLocaleString([], {
                      dateStyle: 'medium',
                      timeStyle: 'short',
                    })}
                    {log.distanceKm > 0 ? ` · ${log.distanceKm} km` : ''}
                  </div>
                </div>
                <div className="font-mono-num text-xs font-semibold text-[#0F5E4D]">
                  {log.estimatedCo2Kg !== null
                    ? `~${log.estimatedCo2Kg.toFixed(2)} kg CO₂e`
                    : 'Counted action'}
                  {log.estimatedPmGrams !== null
                    ? ` · ~${log.estimatedPmGrams.toFixed(3)} g PM`
                    : ''}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
