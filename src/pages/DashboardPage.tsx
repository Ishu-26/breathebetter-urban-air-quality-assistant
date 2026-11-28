import React, {useState} from 'react';
import {useNavigate} from 'react-router-dom';
import {
  AlertTriangle,
  Box,
  CalendarCheck2,
  Droplets,
  ExternalLink,
  Globe,
  Info,
  Leaf,
  MapPin,
  MessageSquareText,
  RefreshCw,
  ShieldCheck,
  Thermometer,
  Wind,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {CitySelector} from '@/src/components/CitySelector';
import {useApp} from '@/src/context/AppContext';
import {generatePollutionAlerts, getActiveAqiDisplay} from '@/src/lib/aqiUtils';
import {getTranslations} from '@/src/lib/i18n';
import {stripMarkdownFormatting} from '@/src/lib/textFormat';
import {AqiStandard, GroundingSource} from '@/src/types';

function formatMetric(value: number | null, unit: string, decimals = 1): string {
  if (value === null || !Number.isFinite(value)) return 'Unavailable';
  return `${value.toFixed(decimals)} ${unit}`;
}

export const DashboardPage: React.FC = () => {
  const {
    profile,
    updateProfile,
    airQuality,
    weather,
    envLoading,
    envError,
    refreshEnvironment,
    auth,
    supabaseEnabled,
    regenerateDailyPlan,
    isOnline,
  } = useApp();
  const navigate = useNavigate();
  const t = getTranslations(profile.language);
  const [showCityPicker, setShowCityPicker] = useState(false);

  const [advisoryLoading, setAdvisoryLoading] = useState(false);
  const [advisorySummary, setAdvisorySummary] = useState<string | null>(null);
  const [advisorySources, setAdvisorySources] = useState<GroundingSource[]>([]);
  const [advisoryNotice, setAdvisoryNotice] = useState<string | null>(null);
  const [advisoryError, setAdvisoryError] = useState<string | null>(null);

  const aqiDisplay = getActiveAqiDisplay(airQuality, profile.aqiStandard, profile.language);
  const alerts = generatePollutionAlerts(airQuality, weather, profile.language);

  const chartData = (airQuality?.hourly ?? []).map((pt) => ({
    time: pt.hourLabel,
    usAqi: pt.usAqi,
    pm25: pt.pm25,
  }));

  const handleStandardChange = (std: AqiStandard) => {
    updateProfile({aqiStandard: std});
  };

  const handleGeneratePlan = async () => {
    await regenerateDailyPlan();
    navigate('/daily-plan');
  };

  const handleFetchWebAdvisories = async () => {
    if (!isOnline) {
      setAdvisoryError('Live advisory search requires an active internet connection.');
      return;
    }
    setAdvisoryLoading(true);
    setAdvisoryError(null);
    setAdvisoryNotice(null);

    const buildLocalTelemetryFallback = (reason: string) => {
      const localSummaryLines = [
        `Advisory for ${profile.city} (based on live Open-Meteo readings):`,
        `• Current ${aqiDisplay.standardName}: ${aqiDisplay.value !== null ? Math.round(aqiDisplay.value) : 'Unavailable'} (${aqiDisplay.appearance.label})`,
        `• PM2.5: ${formatMetric(airQuality?.pm25 ?? null, 'µg/m³')}, Wind: ${weather?.windSpeed !== null && weather ? `${weather.windSpeed.toFixed(1)} km/h` : 'Unavailable'}`,
        ...alerts.map((a) => `• ${a.title}: ${a.message}`),
      ];
      setAdvisoryNotice(reason);
      setAdvisorySummary(localSummaryLines.join('\n'));
      setAdvisorySources([]);
    };

    try {
      const res = await fetch('/api/search-advisories', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          city: profile.city,
          language: profile.language,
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
        buildLocalTelemetryFallback(
          'Live backend advisory endpoint returned a non-JSON page in this preview; showing real-time advisory from Open-Meteo telemetry instead.',
        );
        return;
      }

      const data = JSON.parse(rawBody) as {
        fallback?: boolean;
        reason?: string;
        notice?: string;
        summary?: string;
        sources?: GroundingSource[];
        error?: string;
      };

      if (!res.ok) {
        setAdvisoryError(data.error ?? `Unable to search advisories (${res.status}).`);
        return;
      }
      if (data.fallback) {
        buildLocalTelemetryFallback(
          data.reason ?? 'Server AI key is not configured; showing live Open-Meteo advisory.',
        );
        return;
      }
      setAdvisoryNotice(data.notice ?? null);
      setAdvisorySummary(stripMarkdownFormatting(data.summary ?? ''));
      setAdvisorySources(data.sources ?? []);
    } catch (err) {
      buildLocalTelemetryFallback(
        err instanceof Error
          ? `${err.message} Showing real-time advisory from live Open-Meteo readings.`
          : 'Unable to reach web advisory service; showing live Open-Meteo advisory.',
      );
    } finally {
      setAdvisoryLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Header & Location Strip */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900">
            {t.dashboard.currentAirQuality}
          </h1>
          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
            <span className="inline-flex items-center gap-1 font-medium text-slate-700">
              <MapPin className="w-3.5 h-3.5 text-[#0D9488]" />
              {profile.city}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {airQuality
                ? `${t.dashboard.lastUpdated} ${new Date(airQuality.fetchedAt).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}`
                : 'Not yet fetched'}
            </span>
            {airQuality?.isCached && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-amber-700 font-medium">{t.dashboard.cachedNotice}</span>
              </>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowCityPicker((prev) => !prev)}
            className="min-h-[44px] px-3.5 rounded-xl border border-slate-200 bg-white text-slate-700 text-sm font-medium hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
          >
            Change city
          </button>
          <button
            type="button"
            onClick={() => refreshEnvironment(true)}
            disabled={envLoading}
            className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 rounded-xl bg-[#0F5E4D] text-white text-sm font-medium hover:bg-[#0B4A3D] transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
          >
            <RefreshCw className={`w-4 h-4 ${envLoading ? 'animate-spin' : ''}`} />
            <span>{t.actions.refresh}</span>
          </button>
        </div>
      </div>

      {/* Guest / Cloud Sync Notice */}
      {auth.mode === 'guest' && (
        <div className="rounded-xl bg-[#EBF5F2] border border-teal-200/70 px-4 py-2.5 text-xs text-[#0F5E4D] flex items-center justify-between gap-3">
          <span>
            {supabaseEnabled
              ? 'Guest mode active — preferences and plans are saved on this device. Sign in anytime for cloud sync.'
              : t.status.guestBanner}
          </span>
        </div>
      )}

      {/* Expandable City Selector */}
      {showCityPicker && (
        <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-display text-sm font-semibold text-slate-900">
              Select location for live Open-Meteo readings
            </h2>
            <button
              type="button"
              onClick={() => setShowCityPicker(false)}
              className="text-xs font-medium text-slate-500 hover:text-slate-800 cursor-pointer px-2 py-1"
            >
              Close
            </button>
          </div>
          <CitySelector
            currentCity={profile.city}
            onSelect={async (loc) => {
              await updateProfile(loc);
              setShowCityPicker(false);
            }}
          />
        </div>
      )}

      {/* Error / Fallback Banner */}
      {envError && (
        <div
          role="alert"
          className="rounded-2xl bg-amber-50 border border-amber-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-start gap-2.5 text-sm text-amber-900">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
            <span>{envError}</span>
          </div>
          <button
            type="button"
            onClick={() => refreshEnvironment(true)}
            className="min-h-[40px] px-4 rounded-xl bg-amber-700 text-white text-xs font-semibold hover:bg-amber-800 cursor-pointer whitespace-nowrap self-start sm:self-auto"
          >
            Retry
          </button>
        </div>
      )}

      {/* Primary Hero Grid: AQI Card + Weather Card */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="lg:col-span-8 bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-6 flex flex-col justify-between">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
            <div>
              <div className="text-xs font-medium text-slate-500">{aqiDisplay.standardName}</div>
              <div className="mt-1 flex items-baseline gap-3">
                <span className="font-mono-num text-4xl sm:text-5xl font-bold text-slate-900">
                  {envLoading && !airQuality
                    ? '—'
                    : aqiDisplay.value !== null
                      ? Math.round(aqiDisplay.value)
                      : 'N/A'}
                </span>
                <span
                  className={`inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-semibold ${aqiDisplay.appearance.badgeBg} ${aqiDisplay.appearance.badgeText}`}
                >
                  {aqiDisplay.appearance.label}
                </span>
              </div>
            </div>

            <div
              role="group"
              aria-label="AQI Standard"
              className="inline-flex p-1 bg-slate-100 rounded-xl self-start"
            >
              <button
                type="button"
                onClick={() => handleStandardChange('us_aqi')}
                className={`min-h-[36px] px-3 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  profile.aqiStandard === 'us_aqi'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                US AQI
              </button>
              <button
                type="button"
                onClick={() => handleStandardChange('indian_naqi')}
                className={`min-h-[36px] px-3 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  profile.aqiStandard === 'indian_naqi'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Indian NAQI
              </button>
            </div>
          </div>

          <p className="mt-4 text-sm text-slate-700 leading-relaxed">
            {aqiDisplay.appearance.guidance}
          </p>

          {profile.aqiStandard === 'indian_naqi' && airQuality?.indianNaqi && (
            <p className="mt-2 text-xs text-slate-500">
              Calculated via CPCB sub-index breakpoints using Open-Meteo 24h/8h rolling averages (
              {airQuality.indianNaqi.pollutantsUsed.join(', ')}; dominant:{' '}
              {airQuality.indianNaqi.dominantPollutant}). US AQI:{' '}
              <span className="font-mono-num">
                {airQuality.usAqi !== null ? Math.round(airQuality.usAqi) : 'N/A'}
              </span>
              .
            </p>
          )}

          <div className="mt-5 grid grid-cols-2 sm:grid-cols-4 gap-3 pt-4 border-t border-slate-100">
            <div>
              <div className="text-xs text-slate-500">PM2.5</div>
              <div className="mt-1 font-mono-num text-base font-semibold text-slate-900">
                {formatMetric(airQuality?.pm25 ?? null, 'µg/m³')}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">PM10</div>
              <div className="mt-1 font-mono-num text-base font-semibold text-slate-900">
                {formatMetric(airQuality?.pm10 ?? null, 'µg/m³')}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">NO₂</div>
              <div className="mt-1 font-mono-num text-base font-semibold text-slate-900">
                {formatMetric(airQuality?.no2 ?? null, 'µg/m³')}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Ozone (O₃)</div>
              <div className="mt-1 font-mono-num text-base font-semibold text-slate-900">
                {formatMetric(airQuality?.ozone ?? null, 'µg/m³')}
              </div>
            </div>
          </div>

          <div className="mt-4 text-[11px] text-slate-400">
            Source: {airQuality?.source ?? 'Open-Meteo Air Quality API'}
          </div>
        </section>

        <section className="lg:col-span-4 bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-6 flex flex-col justify-between">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              {t.dashboard.weatherConditions}
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              {weather?.conditionLabel ?? (envLoading ? 'Loading weather…' : 'Unavailable')}
            </p>

            <div className="mt-5 space-y-4">
              <div className="flex items-center justify-between py-2 border-b border-slate-100">
                <span className="flex items-center gap-2 text-sm text-slate-600">
                  <Thermometer className="w-4 h-4 text-[#0284C7]" />
                  Temperature
                </span>
                <span className="font-mono-num text-base font-semibold text-slate-900">
                  {weather?.temperature !== null && weather
                    ? `${weather.temperature.toFixed(1)} °C`
                    : 'Unavailable'}
                </span>
              </div>

              <div className="flex items-center justify-between py-2 border-b border-slate-100">
                <span className="flex items-center gap-2 text-sm text-slate-600">
                  <Droplets className="w-4 h-4 text-[#0D9488]" />
                  Humidity
                </span>
                <span className="font-mono-num text-base font-semibold text-slate-900">
                  {weather?.humidity !== null && weather
                    ? `${Math.round(weather.humidity)}%`
                    : 'Unavailable'}
                </span>
              </div>

              <div className="flex items-center justify-between py-2">
                <span className="flex items-center gap-2 text-sm text-slate-600">
                  <Wind className="w-4 h-4 text-[#0F5E4D]" />
                  Wind speed
                </span>
                <span className="font-mono-num text-base font-semibold text-slate-900">
                  {weather?.windSpeed !== null && weather
                    ? `${weather.windSpeed.toFixed(1)} km/h`
                    : 'Unavailable'}
                </span>
              </div>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-100 text-[11px] text-slate-400">
            Source: {weather?.source ?? 'Open-Meteo Forecast API'}
          </div>
        </section>
      </div>

      {/* Quick Actions */}
      <section>
        <h2 className="font-display text-base font-semibold text-slate-900 mb-3">
          {t.dashboard.quickActions}
        </h2>
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
          <button
            type="button"
            onClick={() => refreshEnvironment(true)}
            className="bg-white rounded-2xl border border-slate-200/80 p-4 text-left hover:border-teal-300 transition-colors cursor-pointer min-h-[88px] flex flex-col justify-between"
          >
            <RefreshCw className="w-5 h-5 text-[#0F5E4D]" />
            <span className="mt-3 text-sm font-semibold text-slate-900">{t.actions.checkAir}</span>
          </button>

          <button
            type="button"
            onClick={handleGeneratePlan}
            className="bg-white rounded-2xl border border-slate-200/80 p-4 text-left hover:border-teal-300 transition-colors cursor-pointer min-h-[88px] flex flex-col justify-between"
          >
            <CalendarCheck2 className="w-5 h-5 text-[#0D9488]" />
            <span className="mt-3 text-sm font-semibold text-slate-900">
              {t.actions.generatePlan}
            </span>
          </button>

          <button
            type="button"
            onClick={() => navigate('/assistant')}
            className="bg-white rounded-2xl border border-slate-200/80 p-4 text-left hover:border-teal-300 transition-colors cursor-pointer min-h-[88px] flex flex-col justify-between"
          >
            <MessageSquareText className="w-5 h-5 text-[#0284C7]" />
            <span className="mt-3 text-sm font-semibold text-slate-900">
              {t.actions.askAssistant}
            </span>
          </button>

          <button
            type="button"
            onClick={() => navigate('/indoor-air')}
            className="bg-white rounded-2xl border border-slate-200/80 p-4 text-left hover:border-teal-300 transition-colors cursor-pointer min-h-[88px] flex flex-col justify-between"
          >
            <ShieldCheck className="w-5 h-5 text-[#0F5E4D]" />
            <span className="mt-3 text-sm font-semibold text-slate-900">
              {t.actions.improveIndoor}
            </span>
          </button>

          <button
            type="button"
            onClick={() => navigate('/3d-scene')}
            className="col-span-2 lg:col-span-1 bg-[#E6F4F0] rounded-2xl border border-teal-200 p-4 text-left hover:bg-[#D7ECE6] transition-colors cursor-pointer min-h-[88px] flex flex-col justify-between"
          >
            <Box className="w-5 h-5 text-[#0F5E4D]" />
            <span className="mt-3 text-sm font-semibold text-[#0F5E4D]">
              3D Air Dispersion
            </span>
          </button>
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => navigate('/impact')}
            className="inline-flex items-center gap-2 min-h-[44px] px-4 rounded-xl bg-white border border-slate-200 text-[#0F5E4D] text-sm font-semibold hover:bg-slate-50 transition-colors cursor-pointer"
          >
            <Leaf className="w-4 h-4" />
            <span>Open Environmental Impact Calculator</span>
          </button>
        </div>
      </section>

      {/* Google Search Grounded Local Air Advisories */}
      <section className="bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-6 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 flex items-center gap-2">
              <Globe className="w-4 h-4 text-[#0284C7]" />
              <span>Local Smog &amp; Civic Advisories (Google Search Grounding)</span>
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Fetch up-to-date public health notices, school/outdoor advisories, and transit alerts
              for {profile.city}.
            </p>
          </div>
          <button
            type="button"
            onClick={handleFetchWebAdvisories}
            disabled={advisoryLoading}
            className="min-h-[40px] px-4 rounded-xl bg-[#0284C7] text-white text-xs font-semibold hover:bg-sky-700 transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap self-start sm:self-auto"
          >
            {advisoryLoading ? 'Searching web…' : `Check advisories for ${profile.city}`}
          </button>
        </div>

        {advisoryError && (
          <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs text-amber-900">
            {advisoryError}
          </div>
        )}

        {advisoryNotice && (
          <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2 text-xs text-amber-900">
            {advisoryNotice}
          </div>
        )}

        {advisorySummary && (
          <div className="rounded-xl bg-[#F6FAF8] border border-slate-200/80 p-4 space-y-3">
            <p className="text-sm text-slate-800 leading-relaxed whitespace-pre-line">
              {advisorySummary}
            </p>
            {advisorySources.length > 0 && (
              <div className="pt-2 border-t border-slate-200/70 flex flex-wrap gap-2">
                {advisorySources.map((src) => (
                  <a
                    key={src.uri}
                    href={src.uri}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-xs text-[#0284C7] hover:underline"
                  >
                    <span className="truncate max-w-[220px]">{src.title}</span>
                    <ExternalLink className="w-3 h-3 shrink-0" />
                  </a>
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      {/* Alerts + 24h Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-6">
          <h2 className="font-display text-base font-semibold text-slate-900">
            {t.dashboard.pollutionAlerts}
          </h2>
          {alerts.length === 0 ? (
            <p className="mt-4 text-sm text-slate-500">
              Alerts appear here once environmental data is loaded for {profile.city}.
            </p>
          ) : (
            <div className="mt-4 space-y-3">
              {alerts.map((alert) => {
                const styles =
                  alert.severity === 'danger'
                    ? 'bg-red-50 border-red-200 text-red-900'
                    : alert.severity === 'warning'
                      ? 'bg-amber-50 border-amber-200 text-amber-900'
                      : 'bg-sky-50 border-sky-200 text-sky-900';
                return (
                  <div key={alert.id} className={`rounded-xl border p-3.5 ${styles}`}>
                    <div className="flex items-start gap-2.5">
                      {alert.severity === 'info' ? (
                        <Info className="w-4 h-4 shrink-0 mt-0.5" />
                      ) : (
                        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                      )}
                      <div>
                        <div className="text-sm font-semibold">{alert.title}</div>
                        <p className="mt-1 text-xs leading-relaxed opacity-90">{alert.message}</p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h2 className="font-display text-base font-semibold text-slate-900">
              {t.dashboard.hourlyForecast}
            </h2>
            <span className="text-xs text-slate-500">US AQI &amp; PM2.5 (µg/m³)</span>
          </div>

          {chartData.length > 0 ? (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData} margin={{top: 8, right: 8, left: -16, bottom: 0}}>
                  <defs>
                    <linearGradient id="aqiFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#0D9488" stopOpacity={0.25} />
                      <stop offset="95%" stopColor="#0D9488" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis
                    dataKey="time"
                    tick={{fontSize: 11, fill: '#64748B'}}
                    interval={3}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{fontSize: 11, fill: '#64748B'}}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      borderRadius: '12px',
                      border: '1px solid #E2E8F0',
                      fontSize: '12px',
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="usAqi"
                    name="US AQI"
                    stroke="#0F5E4D"
                    strokeWidth={2}
                    fill="url(#aqiFill)"
                  />
                  <Area
                    type="monotone"
                    dataKey="pm25"
                    name="PM2.5 (µg/m³)"
                    stroke="#0284C7"
                    strokeWidth={2}
                    fill="transparent"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-64 flex items-center justify-center rounded-xl bg-slate-50 text-sm text-slate-500">
              {envLoading ? 'Loading hourly trend…' : 'Hourly forecast unavailable'}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
