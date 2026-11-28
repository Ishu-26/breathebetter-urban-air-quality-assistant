import React, {useState} from 'react';
import {MapPin, MessageSquarePlus, RefreshCw, ThumbsUp, Users} from 'lucide-react';
import {useApp} from '@/src/context/AppContext';
import {ReportType} from '@/src/types';

const REPORT_TYPES: Array<{value: ReportType; label: string}> = [
  {value: 'smoke', label: 'Smoke'},
  {value: 'dust', label: 'Road or construction dust'},
  {value: 'vehicle_exhaust', label: 'Heavy vehicle exhaust'},
  {value: 'waste_burning', label: 'Open waste burning'},
  {value: 'industrial_odor', label: 'Industrial odor'},
  {value: 'clean_air', label: 'Clear air observation'},
];

export const CommunityPage: React.FC = () => {
  const {
    communityReports,
    reportsLoading,
    addCommunityReport,
    acknowledgeReport,
    refreshCommunityReports,
    supabaseEnabled,
    auth,
    profile,
  } = useApp();

  const [filter, setFilter] = useState<'all' | ReportType>('all');
  const [reportType, setReportType] = useState<ReportType>('smoke');
  const [approxLocation, setApproxLocation] = useState('');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);

  const filteredReports =
    filter === 'all'
      ? communityReports
      : communityReports.filter((r) => r.reportType === filter);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFormSuccess(null);

    if (approxLocation.trim().length < 2) {
      setFormError('Please provide a general neighborhood or landmark (never your home address).');
      return;
    }
    if (description.trim().length < 5) {
      setFormError('Please enter a short description of what you observe.');
      return;
    }

    setSubmitting(true);
    try {
      const err = await addCommunityReport({
        reportType,
        approximateLocation: approxLocation,
        description,
      });
      if (err) {
        setFormError(err);
      } else {
        setApproxLocation('');
        setDescription('');
        setFormSuccess(
          auth.mode === 'authenticated' && supabaseEnabled
            ? 'Report published to the community feed.'
            : 'Report saved locally on your device (cloud sharing requires Supabase sign-in).',
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">Community Reports</h1>
          <p className="mt-1 text-sm text-slate-600">
            Share approximate local smoke, dust, or clear-air observations without exposing private
            home addresses.
          </p>
        </div>

        {supabaseEnabled && (
          <button
            type="button"
            onClick={() => refreshCommunityReports()}
            disabled={reportsLoading}
            className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-xl border border-slate-200 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer self-start sm:self-auto"
          >
            <RefreshCw className={`w-4 h-4 ${reportsLoading ? 'animate-spin' : ''}`} />
            <span>Refresh feed</span>
          </button>
        )}
      </div>

      {(!supabaseEnabled || auth.mode !== 'authenticated') && (
        <div className="rounded-xl bg-sky-50 border border-sky-200 px-4 py-3 text-xs text-sky-900">
          {supabaseEnabled
            ? 'Guest mode saves text reports locally on this device. Sign in to publish reports to the shared Supabase community feed.'
            : 'Supabase is not configured — reports submitted here are stored locally on your device. No fake community reports are fabricated.'}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Submit Report Form */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/80 p-5 space-y-4 self-start"
        >
          <h2 className="font-display text-base font-semibold text-slate-900 flex items-center gap-2">
            <MessageSquarePlus className="w-4 h-4 text-[#0F5E4D]" />
            <span>Submit local observation</span>
          </h2>

          <div>
            <label htmlFor="report-type" className="block text-xs font-medium text-slate-700 mb-1.5">
              Report type
            </label>
            <select
              id="report-type"
              value={reportType}
              onChange={(e) => setReportType(e.target.value as ReportType)}
              className="w-full min-h-[44px] px-3 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0D9488]"
            >
              {REPORT_TYPES.map((rt) => (
                <option key={rt.value} value={rt.value}>
                  {rt.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="report-loc" className="block text-xs font-medium text-slate-700 mb-1.5">
              Approximate location (e.g., neighborhood or major crossing)
            </label>
            <input
              id="report-loc"
              type="text"
              maxLength={120}
              value={approxLocation}
              onChange={(e) => setApproxLocation(e.target.value)}
              placeholder={`e.g. Near central market, ${profile.city}`}
              className="w-full min-h-[44px] px-3.5 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0D9488]"
            />
            <p className="mt-1 text-[11px] text-slate-400">
              For privacy, never enter your street number or apartment address.
            </p>
          </div>

          <div>
            <label htmlFor="report-desc" className="block text-xs font-medium text-slate-700 mb-1.5">
              Short description
            </label>
            <textarea
              id="report-desc"
              rows={3}
              maxLength={500}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe visible smoke, dust, traffic buildup, or clear air conditions…"
              className="w-full p-3 rounded-xl border border-slate-200 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#0D9488]"
            />
          </div>

          {formError && (
            <div className="rounded-xl bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-800">
              {formError}
            </div>
          )}

          {formSuccess && (
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs text-emerald-800">
              {formSuccess}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full min-h-[44px] rounded-xl bg-[#0F5E4D] text-white text-sm font-semibold hover:bg-[#0B4A3D] transition-colors cursor-pointer disabled:opacity-60"
          >
            {submitting ? 'Submitting…' : 'Post observation'}
          </button>
        </form>

        {/* Reports Feed */}
        <section className="lg:col-span-7 space-y-4">
          {/* Filter Tabs */}
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setFilter('all')}
              className={`min-h-[36px] px-3 rounded-lg text-xs font-medium border cursor-pointer ${
                filter === 'all'
                  ? 'bg-[#0F5E4D] text-white border-[#0F5E4D]'
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
              }`}
            >
              All ({communityReports.length})
            </button>
            {REPORT_TYPES.map((rt) => (
              <button
                key={rt.value}
                type="button"
                onClick={() => setFilter(rt.value)}
                className={`min-h-[36px] px-3 rounded-lg text-xs font-medium border cursor-pointer ${
                  filter === rt.value
                    ? 'bg-[#0F5E4D] text-white border-[#0F5E4D]'
                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                }`}
              >
                {rt.label}
              </button>
            ))}
          </div>

          {filteredReports.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200/80 p-8 text-center">
              <Users className="w-8 h-8 text-slate-300 mx-auto mb-2" />
              <h3 className="font-display text-base font-semibold text-slate-900">
                No community reports yet
              </h3>
              <p className="mt-1 text-xs text-slate-500 max-w-sm mx-auto">
                Be the first to log an air quality observation in your area using the form.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredReports.map((rep) => {
                const label =
                  REPORT_TYPES.find((r) => r.value === rep.reportType)?.label ?? rep.reportType;
                return (
                  <article
                    key={rep.id}
                    className="bg-white rounded-2xl border border-slate-200/80 p-4 sm:p-5 space-y-2.5"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                      <span className="font-semibold text-[#0F5E4D]">{label}</span>
                      <span>
                        {new Date(rep.createdAt).toLocaleString([], {
                          dateStyle: 'medium',
                          timeStyle: 'short',
                        })}
                        {rep.isLocalOnly ? ' · Saved locally' : ''}
                      </span>
                    </div>

                    <p className="text-sm text-slate-800 leading-relaxed">{rep.description}</p>

                    <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-3">
                      <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
                        <MapPin className="w-3.5 h-3.5 text-[#0D9488]" />
                        {rep.approximateLocation}
                      </span>

                      <button
                        type="button"
                        onClick={() => acknowledgeReport(rep.id)}
                        className="inline-flex items-center gap-1.5 min-h-[36px] px-3 rounded-lg border border-slate-200 bg-slate-50 text-xs font-medium text-slate-700 hover:bg-teal-50 hover:text-[#0F5E4D] hover:border-teal-200 transition-colors cursor-pointer"
                      >
                        <ThumbsUp className="w-3.5 h-3.5" />
                        <span>Acknowledge ({rep.acknowledgements})</span>
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
