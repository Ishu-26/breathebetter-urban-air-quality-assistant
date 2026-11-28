import {calculateIndianNaqi} from '@/src/lib/aqiUtils';
import {
  AirQualitySnapshot,
  CitySearchResult,
  HourlyAirPoint,
  WeatherSnapshot,
} from '@/src/types';

const CACHE_KEY_PREFIX = 'bb_env_cache_v1_';
const SOFT_CACHE_MS = 5 * 60 * 1000;

interface CachedEnvPayload {
  latitude: number;
  longitude: number;
  airQuality: AirQualitySnapshot;
  weather: WeatherSnapshot;
  savedAt: number;
}

export function describeWeatherCode(code: number | null): string {
  if (code === null) return 'Unavailable';
  if (code === 0) return 'Clear sky';
  if (code <= 3) return 'Partly cloudy';
  if (code === 45 || code === 48) return 'Fog or mist';
  if (code <= 57) return 'Drizzle';
  if (code <= 67) return 'Rain';
  if (code <= 77) return 'Snow';
  if (code <= 82) return 'Rain showers';
  if (code <= 86) return 'Snow showers';
  if (code >= 95) return 'Thunderstorm';
  return 'Variable conditions';
}

function getCacheKey(lat: number, lon: number): string {
  return `${CACHE_KEY_PREFIX}${lat.toFixed(2)}_${lon.toFixed(2)}`;
}

export function readCachedEnvironment(lat: number, lon: number): CachedEnvPayload | null {
  try {
    const raw = localStorage.getItem(getCacheKey(lat, lon));
    if (!raw) return null;
    return JSON.parse(raw) as CachedEnvPayload;
  } catch {
    return null;
  }
}

function saveCachedEnvironment(payload: CachedEnvPayload): void {
  try {
    localStorage.setItem(getCacheKey(payload.latitude, payload.longitude), JSON.stringify(payload));
  } catch {
    // Ignore storage quota errors
  }
}

function averageValid(values: Array<number | null | undefined>): number | null {
  const valid = values.filter((v): v is number => typeof v === 'number' && Number.isFinite(v));
  if (valid.length === 0) return null;
  return valid.reduce((sum, v) => sum + v, 0) / valid.length;
}

function toNum(val: unknown): number | null {
  return typeof val === 'number' && Number.isFinite(val) ? val : null;
}

export async function searchCities(query: string): Promise<CitySearchResult[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) return [];

  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
    trimmed,
  )}&count=6&language=en&format=json`;

  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Geocoding failed (${response.status})`);
  }
  const data = (await response.json()) as {
    results?: Array<{
      id: number;
      name: string;
      country: string;
      admin1?: string;
      latitude: number;
      longitude: number;
    }>;
  };

  return (data.results ?? []).map((item) => ({
    id: item.id,
    name: item.name,
    country: item.country,
    admin1: item.admin1,
    latitude: item.latitude,
    longitude: item.longitude,
  }));
}

export async function fetchEnvironmentData(
  latitude: number,
  longitude: number,
  options?: {forceRefresh?: boolean},
): Promise<{
  airQuality: AirQualitySnapshot;
  weather: WeatherSnapshot;
}> {
  const cached = readCachedEnvironment(latitude, longitude);
  if (!options?.forceRefresh && cached && Date.now() - cached.savedAt < SOFT_CACHE_MS) {
    return {
      airQuality: cached.airQuality,
      weather: cached.weather,
    };
  }

  const aqParams = new URLSearchParams({
    latitude: String(latitude),
    longitude: String(longitude),
    current:
      'us_aqi,european_aqi,pm10,pm2_5,nitrogen_dioxide,ozone,carbon_monoxide,sulphur_dioxide',
    hourly: 'us_aqi,pm2_5,pm10,nitrogen_dioxide,ozone,carbon_monoxide,sulphur_dioxide',
    past_days: '1',
    forecast_days: '2',
    timezone: 'auto',
  });

  const weatherParams = new URLSearchParams({
    latitude: String(latitude),
    longitude: String(longitude),
    current: 'temperature_2m,relative_humidity_2m,apparent_temperature,wind_speed_10m,weather_code',
    timezone: 'auto',
  });

  const [aqRes, weatherRes] = await Promise.all([
    fetch(`https://air-quality-api.open-meteo.com/v1/air-quality?${aqParams.toString()}`),
    fetch(`https://api.open-meteo.com/v1/forecast?${weatherParams.toString()}`),
  ]);

  if (!aqRes.ok) {
    throw new Error(`Open-Meteo Air Quality API error (${aqRes.status})`);
  }
  if (!weatherRes.ok) {
    throw new Error(`Open-Meteo Weather API error (${weatherRes.status})`);
  }

  const aqJson = (await aqRes.json()) as {
    current?: Record<string, unknown>;
    hourly?: {
      time?: string[];
      us_aqi?: Array<number | null>;
      pm2_5?: Array<number | null>;
      pm10?: Array<number | null>;
      nitrogen_dioxide?: Array<number | null>;
      ozone?: Array<number | null>;
      carbon_monoxide?: Array<number | null>;
      sulphur_dioxide?: Array<number | null>;
    };
  };

  const weatherJson = (await weatherRes.json()) as {
    current?: Record<string, unknown>;
  };

  const times = aqJson.hourly?.time ?? [];
  const nowMs = Date.now();
  let currentIdx = times.findIndex((t) => new Date(t).getTime() >= nowMs);
  if (currentIdx < 0) currentIdx = Math.max(0, times.length - 1);

  const past24Start = Math.max(0, currentIdx - 24);
  const past8Start = Math.max(0, currentIdx - 8);

  const pm25Avg24h = averageValid(aqJson.hourly?.pm2_5?.slice(past24Start, currentIdx + 1) ?? []);
  const pm10Avg24h = averageValid(aqJson.hourly?.pm10?.slice(past24Start, currentIdx + 1) ?? []);
  const no2Avg24h = averageValid(
    aqJson.hourly?.nitrogen_dioxide?.slice(past24Start, currentIdx + 1) ?? [],
  );
  const so2Avg24h = averageValid(
    aqJson.hourly?.sulphur_dioxide?.slice(past24Start, currentIdx + 1) ?? [],
  );
  const o3Avg8h = averageValid(aqJson.hourly?.ozone?.slice(past8Start, currentIdx + 1) ?? []);
  const coAvg8hUg = averageValid(
    aqJson.hourly?.carbon_monoxide?.slice(past8Start, currentIdx + 1) ?? [],
  );

  const indianNaqi = calculateIndianNaqi({
    pm25Avg24h,
    pm10Avg24h,
    no2Avg24h,
    o3Avg8h,
    so2Avg24h,
    coAvg8hMg: coAvg8hUg !== null ? coAvg8hUg / 1000 : null,
  });

  const next24SliceEnd = Math.min(times.length, currentIdx + 24);
  const hourly: HourlyAirPoint[] = [];
  for (let i = currentIdx; i < next24SliceEnd; i++) {
    const iso = times[i];
    const dt = new Date(iso);
    const hourLabel = Number.isNaN(dt.getTime())
      ? iso.slice(11, 16)
      : dt.toLocaleTimeString([], {hour: '2-digit', minute: '2-digit'});

    hourly.push({
      time: iso,
      hourLabel,
      usAqi: toNum(aqJson.hourly?.us_aqi?.[i]),
      pm25: toNum(aqJson.hourly?.pm2_5?.[i]),
      pm10: toNum(aqJson.hourly?.pm10?.[i]),
      no2: toNum(aqJson.hourly?.nitrogen_dioxide?.[i]),
      ozone: toNum(aqJson.hourly?.ozone?.[i]),
    });
  }

  const nowIso = new Date().toISOString();
  const aqCurrent = aqJson.current ?? {};
  const wCurrent = weatherJson.current ?? {};
  const wCode = toNum(wCurrent.weather_code);

  const airQuality: AirQualitySnapshot = {
    usAqi: toNum(aqCurrent.us_aqi),
    europeanAqi: toNum(aqCurrent.european_aqi),
    indianNaqi,
    pm25: toNum(aqCurrent.pm2_5),
    pm10: toNum(aqCurrent.pm10),
    no2: toNum(aqCurrent.nitrogen_dioxide),
    ozone: toNum(aqCurrent.ozone),
    so2: toNum(aqCurrent.sulphur_dioxide),
    co: toNum(aqCurrent.carbon_monoxide),
    hourly,
    fetchedAt: nowIso,
    source: 'Open-Meteo Air Quality API',
    isCached: false,
  };

  const weather: WeatherSnapshot = {
    temperature: toNum(wCurrent.temperature_2m),
    apparentTemperature: toNum(wCurrent.apparent_temperature),
    humidity: toNum(wCurrent.relative_humidity_2m),
    windSpeed: toNum(wCurrent.wind_speed_10m),
    weatherCode: wCode,
    conditionLabel: describeWeatherCode(wCode),
    fetchedAt: nowIso,
    source: 'Open-Meteo Forecast API',
    isCached: false,
  };

  saveCachedEnvironment({
    latitude,
    longitude,
    airQuality,
    weather,
    savedAt: Date.now(),
  });

  return {airQuality, weather};
}

export async function reverseLookupCityLabel(lat: number, lon: number): Promise<string> {
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(
        lat,
      )}&lon=${encodeURIComponent(lon)}&zoom=10`,
    );
    if (!res.ok) throw new Error('Reverse lookup failed');
    const data = (await res.json()) as {
      address?: {city?: string; town?: string; village?: string; state?: string};
    };
    const place = data.address?.city || data.address?.town || data.address?.village;
    if (place && data.address?.state) return `${place}, ${data.address.state}`;
    if (place) return place;
  } catch {
    // Graceful fallback without failing geolocation
  }
  return `My Location (${lat.toFixed(2)}, ${lon.toFixed(2)})`;
}
