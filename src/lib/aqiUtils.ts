import {
  AirQualitySnapshot,
  AqiStandard,
  HourlyAirPoint,
  IndianNaqiResult,
  Language,
  PollutionAlert,
  WeatherSnapshot,
} from '@/src/types';

interface Breakpoint {
  cLow: number;
  cHigh: number;
  iLow: number;
  iHigh: number;
}

const CPCB_PM25: Breakpoint[] = [
  {cLow: 0, cHigh: 30, iLow: 0, iHigh: 50},
  {cLow: 30, cHigh: 60, iLow: 51, iHigh: 100},
  {cLow: 60, cHigh: 90, iLow: 101, iHigh: 200},
  {cLow: 90, cHigh: 120, iLow: 201, iHigh: 300},
  {cLow: 120, cHigh: 250, iLow: 301, iHigh: 400},
  {cLow: 250, cHigh: 500, iLow: 401, iHigh: 500},
];

const CPCB_PM10: Breakpoint[] = [
  {cLow: 0, cHigh: 50, iLow: 0, iHigh: 50},
  {cLow: 50, cHigh: 100, iLow: 51, iHigh: 100},
  {cLow: 100, cHigh: 250, iLow: 101, iHigh: 200},
  {cLow: 250, cHigh: 350, iLow: 201, iHigh: 300},
  {cLow: 350, cHigh: 430, iLow: 301, iHigh: 400},
  {cLow: 430, cHigh: 600, iLow: 401, iHigh: 500},
];

const CPCB_NO2: Breakpoint[] = [
  {cLow: 0, cHigh: 40, iLow: 0, iHigh: 50},
  {cLow: 40, cHigh: 80, iLow: 51, iHigh: 100},
  {cLow: 80, cHigh: 180, iLow: 101, iHigh: 200},
  {cLow: 180, cHigh: 280, iLow: 201, iHigh: 300},
  {cLow: 280, cHigh: 400, iLow: 301, iHigh: 400},
  {cLow: 400, cHigh: 600, iLow: 401, iHigh: 500},
];

const CPCB_O3: Breakpoint[] = [
  {cLow: 0, cHigh: 50, iLow: 0, iHigh: 50},
  {cLow: 50, cHigh: 100, iLow: 51, iHigh: 100},
  {cLow: 100, cHigh: 168, iLow: 101, iHigh: 200},
  {cLow: 168, cHigh: 208, iLow: 201, iHigh: 300},
  {cLow: 208, cHigh: 748, iLow: 301, iHigh: 400},
  {cLow: 748, cHigh: 1000, iLow: 401, iHigh: 500},
];

const CPCB_SO2: Breakpoint[] = [
  {cLow: 0, cHigh: 40, iLow: 0, iHigh: 50},
  {cLow: 40, cHigh: 80, iLow: 51, iHigh: 100},
  {cLow: 80, cHigh: 380, iLow: 101, iHigh: 200},
  {cLow: 380, cHigh: 800, iLow: 201, iHigh: 300},
  {cLow: 800, cHigh: 1600, iLow: 301, iHigh: 400},
  {cLow: 1600, cHigh: 2000, iLow: 401, iHigh: 500},
];

const CPCB_CO_MG: Breakpoint[] = [
  {cLow: 0, cHigh: 1.0, iLow: 0, iHigh: 50},
  {cLow: 1.0, cHigh: 2.0, iLow: 51, iHigh: 100},
  {cLow: 2.0, cHigh: 10.0, iLow: 101, iHigh: 200},
  {cLow: 10.0, cHigh: 17.0, iLow: 201, iHigh: 300},
  {cLow: 17.0, cHigh: 34.0, iLow: 301, iHigh: 400},
  {cLow: 34.0, cHigh: 50.0, iLow: 401, iHigh: 500},
];

function computeSubIndex(value: number, table: Breakpoint[]): number {
  const clamped = Math.max(0, value);
  for (const bp of table) {
    if (clamped <= bp.cHigh) {
      const ratio = (clamped - bp.cLow) / (bp.cHigh - bp.cLow || 1);
      return Math.round(bp.iLow + ratio * (bp.iHigh - bp.iLow));
    }
  }
  return 500;
}

export function getIndianNaqiCategory(value: number): string {
  if (value <= 50) return 'Good';
  if (value <= 100) return 'Satisfactory';
  if (value <= 200) return 'Moderate';
  if (value <= 300) return 'Poor';
  if (value <= 400) return 'Very Poor';
  return 'Severe';
}

export function calculateIndianNaqi(params: {
  pm25Avg24h: number | null;
  pm10Avg24h: number | null;
  no2Avg24h: number | null;
  o3Avg8h: number | null;
  so2Avg24h: number | null;
  coAvg8hMg: number | null;
}): IndianNaqiResult | null {
  const subs: Array<{name: string; score: number}> = [];

  if (params.pm25Avg24h !== null && Number.isFinite(params.pm25Avg24h)) {
    subs.push({name: 'PM2.5', score: computeSubIndex(params.pm25Avg24h, CPCB_PM25)});
  }
  if (params.pm10Avg24h !== null && Number.isFinite(params.pm10Avg24h)) {
    subs.push({name: 'PM10', score: computeSubIndex(params.pm10Avg24h, CPCB_PM10)});
  }
  if (params.no2Avg24h !== null && Number.isFinite(params.no2Avg24h)) {
    subs.push({name: 'NO₂', score: computeSubIndex(params.no2Avg24h, CPCB_NO2)});
  }
  if (params.o3Avg8h !== null && Number.isFinite(params.o3Avg8h)) {
    subs.push({name: 'O₃', score: computeSubIndex(params.o3Avg8h, CPCB_O3)});
  }
  if (params.so2Avg24h !== null && Number.isFinite(params.so2Avg24h)) {
    subs.push({name: 'SO₂', score: computeSubIndex(params.so2Avg24h, CPCB_SO2)});
  }
  if (params.coAvg8hMg !== null && Number.isFinite(params.coAvg8hMg)) {
    subs.push({name: 'CO', score: computeSubIndex(params.coAvg8hMg, CPCB_CO_MG)});
  }

  const hasParticulate = subs.some((s) => s.name === 'PM2.5' || s.name === 'PM10');
  if (!hasParticulate || subs.length < 3) {
    return null;
  }

  subs.sort((a, b) => b.score - a.score);
  const top = subs[0];

  return {
    value: top.score,
    category: getIndianNaqiCategory(top.score),
    dominantPollutant: top.name,
    pollutantsUsed: subs.map((s) => s.name),
  };
}

export interface AqiAppearance {
  label: string;
  guidance: string;
  tone: 'good' | 'moderate' | 'warning' | 'danger';
  badgeBg: string;
  badgeText: string;
  accentColor: string;
}

export function getUsAqiAppearance(aqi: number | null, lang: Language = 'en'): AqiAppearance {
  if (aqi === null) {
    return {
      label: lang === 'hi' ? 'अनुपलब्ध' : 'Unavailable',
      guidance:
        lang === 'hi'
          ? 'लाइव डेटा अभी उपलब्ध नहीं है।'
          : 'Live AQI reading is currently unavailable.',
      tone: 'moderate',
      badgeBg: 'bg-slate-100',
      badgeText: 'text-slate-700',
      accentColor: '#64748B',
    };
  }
  if (aqi <= 50) {
    return {
      label: lang === 'hi' ? 'अच्छा (Good)' : 'Good',
      guidance:
        lang === 'hi'
          ? 'बाहरी गतिविधियों और घर में वेंटिलेशन के लिए अनुकूल हवा।'
          : 'Clean outdoor air. Ideal for normal outdoor activity and window ventilation.',
      tone: 'good',
      badgeBg: 'bg-emerald-50',
      badgeText: 'text-emerald-800',
      accentColor: '#0F5E4D',
    };
  }
  if (aqi <= 100) {
    return {
      label: lang === 'hi' ? 'मध्यम (Moderate)' : 'Moderate',
      guidance:
        lang === 'hi'
          ? 'सामान्यतः ठीक, लेकिन संवेदनशील लोगों को लंबे समय तक भारी व्यायाम से बचना चाहिए।'
          : 'Acceptable for most people; sensitive groups should monitor symptoms during prolonged outdoor exertion.',
      tone: 'moderate',
      badgeBg: 'bg-teal-50',
      badgeText: 'text-teal-800',
      accentColor: '#0D9488',
    };
  }
  if (aqi <= 150) {
    return {
      label: lang === 'hi' ? 'संवेदनशील समूहों के लिए अस्वस्थ' : 'Unhealthy for Sensitive Groups',
      guidance:
        lang === 'hi'
          ? 'बच्चे, बुजुर्ग और अस्थमा रोगी बाहरी समय सीमित रखें।'
          : 'Children, older adults, and people with asthma or heart conditions should reduce prolonged outdoor exertion.',
      tone: 'warning',
      badgeBg: 'bg-amber-50',
      badgeText: 'text-amber-800',
      accentColor: '#D97706',
    };
  }
  if (aqi <= 200) {
    return {
      label: lang === 'hi' ? 'अस्वस्थ (Unhealthy)' : 'Unhealthy',
      guidance:
        lang === 'hi'
          ? 'बाहर भारी व्यायाम टालें और घर की खिड़कियां बंद रखें।'
          : 'Reduce strenuous outdoor activity, keep windows closed during peaks, and wear a well-fitted N95/KN95 outside.',
      tone: 'warning',
      badgeBg: 'bg-orange-50',
      badgeText: 'text-orange-800',
      accentColor: '#EA580C',
    };
  }
  if (aqi <= 300) {
    return {
      label: lang === 'hi' ? 'बहुत अस्वस्थ (Very Unhealthy)' : 'Very Unhealthy',
      guidance:
        lang === 'hi'
          ? 'अनावश्यक बाहर जाना टालें और घर के अंदर स्वच्छ हवा बनाए रखें।'
          : 'Avoid unnecessary outdoor exertion. Keep windows sealed and focus on indoor exposure reduction.',
      tone: 'danger',
      badgeBg: 'bg-red-50',
      badgeText: 'text-red-800',
      accentColor: '#DC2626',
    };
  }
  return {
    label: lang === 'hi' ? 'खतरनाक (Hazardous)' : 'Hazardous',
    guidance:
      lang === 'hi'
        ? 'गंभीर स्मॉग चेतावनी: घर के अंदर रहें और बाहरी जोखिम कम से कम करें।'
        : 'Severe pollution alert: stay indoors, avoid outdoor exercise, and use filtration if available.',
    tone: 'danger',
    badgeBg: 'bg-red-100',
    badgeText: 'text-red-900',
    accentColor: '#991B1B',
  };
}

export function getIndianNaqiAppearance(
  naqi: IndianNaqiResult | null,
  lang: Language = 'en',
): AqiAppearance {
  if (!naqi) {
    return getUsAqiAppearance(null, lang);
  }
  const v = naqi.value;
  if (v <= 50) {
    return {
      label: lang === 'hi' ? 'अच्छा (CPCB Good)' : 'Good (CPCB)',
      guidance:
        lang === 'hi'
          ? 'न्यूनतम प्रभाव; बाहरी गतिविधि और वेंटिलेशन के लिए उपयुक्त।'
          : 'Minimal impact. Suitable for outdoor activity and natural home ventilation.',
      tone: 'good',
      badgeBg: 'bg-emerald-50',
      badgeText: 'text-emerald-800',
      accentColor: '#0F5E4D',
    };
  }
  if (v <= 100) {
    return {
      label: lang === 'hi' ? 'संतोषजनक (Satisfactory)' : 'Satisfactory (CPCB)',
      guidance:
        lang === 'hi'
          ? 'संवेदनशील लोगों को हल्की सांस की परेशानी हो सकती है।'
          : 'Minor breathing discomfort possible for very sensitive individuals.',
      tone: 'moderate',
      badgeBg: 'bg-teal-50',
      badgeText: 'text-teal-800',
      accentColor: '#0D9488',
    };
  }
  if (v <= 200) {
    return {
      label: lang === 'hi' ? 'मध्यम (CPCB Moderate)' : 'Moderate (CPCB)',
      guidance:
        lang === 'hi'
          ? 'फेफड़ों और हृदय रोगियों, बच्चों और बुजुर्गों के लिए असुविधाजनक हो सकता है।'
          : 'Breathing discomfort possible for people with asthma, lung or heart disease, children, and older adults.',
      tone: 'warning',
      badgeBg: 'bg-amber-50',
      badgeText: 'text-amber-800',
      accentColor: '#D97706',
    };
  }
  if (v <= 300) {
    return {
      label: lang === 'hi' ? 'खराब (Poor)' : 'Poor (CPCB)',
      guidance:
        lang === 'hi'
          ? 'लंबे समय तक बाहर रहने पर अधिकांश लोगों को सांस में परेशानी हो सकती है।'
          : 'Breathing discomfort on prolonged exposure. Limit strenuous outdoor work and keep windows closed.',
      tone: 'warning',
      badgeBg: 'bg-orange-50',
      badgeText: 'text-orange-800',
      accentColor: '#EA580C',
    };
  }
  if (v <= 400) {
    return {
      label: lang === 'hi' ? 'बहुत खराब (Very Poor)' : 'Very Poor (CPCB)',
      guidance:
        lang === 'hi'
          ? 'लंबे संपर्क से श्वसन संबंधी समस्या बढ़ सकती है; बाहर जाना सीमित करें।'
          : 'May cause respiratory illness on prolonged exposure. Minimize outdoor travel and seal drafts.',
      tone: 'danger',
      badgeBg: 'bg-red-50',
      badgeText: 'text-red-800',
      accentColor: '#DC2626',
    };
  }
  return {
    label: lang === 'hi' ? 'गंभीर (Severe)' : 'Severe (CPCB)',
    guidance:
      lang === 'hi'
        ? 'स्वस्थ लोगों पर भी असर; घर के अंदर रहें और आवश्यक होने पर N95 मास्क पहनें।'
        : 'Affects healthy people too and seriously impacts sensitive groups. Stay indoors as much as possible.',
    tone: 'danger',
    badgeBg: 'bg-red-100',
    badgeText: 'text-red-900',
    accentColor: '#991B1B',
  };
}

export function getActiveAqiDisplay(
  airQuality: AirQualitySnapshot | null,
  standard: AqiStandard,
  lang: Language,
) {
  if (!airQuality) {
    return {
      value: null as number | null,
      standardName: standard === 'indian_naqi' ? 'Indian NAQI (CPCB)' : 'US AQI',
      appearance: getUsAqiAppearance(null, lang),
      fallbackUsed: false,
    };
  }

  if (standard === 'indian_naqi') {
    if (airQuality.indianNaqi) {
      return {
        value: airQuality.indianNaqi.value,
        standardName: 'Indian NAQI (CPCB 24h/8h est.)',
        appearance: getIndianNaqiAppearance(airQuality.indianNaqi, lang),
        fallbackUsed: false,
      };
    }
    return {
      value: airQuality.usAqi,
      standardName: 'US AQI (Indian NAQI unavailable — missing required CPCB pollutants)',
      appearance: getUsAqiAppearance(airQuality.usAqi, lang),
      fallbackUsed: true,
    };
  }

  return {
    value: airQuality.usAqi,
    standardName: 'US AQI (Open-Meteo)',
    appearance: getUsAqiAppearance(airQuality.usAqi, lang),
    fallbackUsed: false,
  };
}

export function findBestVentilationWindow(hourly: HourlyAirPoint[]): {
  bestHour: HourlyAirPoint | null;
  worstHour: HourlyAirPoint | null;
} {
  const valid = hourly.filter((h) => h.usAqi !== null);
  if (valid.length === 0) {
    return {bestHour: null, worstHour: null};
  }
  let best = valid[0];
  let worst = valid[0];
  for (const pt of valid) {
    if ((pt.usAqi ?? 999) < (best.usAqi ?? 999)) best = pt;
    if ((pt.usAqi ?? -1) > (worst.usAqi ?? -1)) worst = pt;
  }
  return {bestHour: best, worstHour: worst};
}

export function generatePollutionAlerts(
  airQuality: AirQualitySnapshot | null,
  weather: WeatherSnapshot | null,
  lang: Language = 'en',
): PollutionAlert[] {
  if (!airQuality) {
    return [];
  }

  const alerts: PollutionAlert[] = [];
  const aqi = airQuality.usAqi;
  const pm25 = airQuality.pm25;
  const {bestHour} = findBestVentilationWindow(airQuality.hourly);

  if (aqi !== null && aqi >= 151) {
    alerts.push({
      id: 'high-aqi',
      severity: aqi >= 201 ? 'danger' : 'warning',
      title: lang === 'hi' ? 'उच्च बाहरी प्रदूषण चेतावनी' : 'Elevated outdoor pollution',
      message:
        lang === 'hi'
          ? `US AQI ${Math.round(aqi)} है। बाहर भारी व्यायाम कम करें और बाहर निकलते समय अच्छी तरह फिट होने वाला N95/KN95 मास्क पहनें।`
          : `US AQI is ${Math.round(aqi)}. Reduce strenuous outdoor activity and keep living room windows closed until air disperses.`,
    });
  } else if (aqi !== null && aqi >= 101) {
    alerts.push({
      id: 'moderate-high-aqi',
      severity: 'warning',
      title: lang === 'hi' ? 'संवेदनशील समूह सावधान रहें' : 'Moderate-to-elevated particulate levels',
      message:
        lang === 'hi'
          ? `US AQI ${Math.round(aqi)} पर है। अस्थमा रोगी, बच्चे और बुजुर्ग बाहरी समय सीमित रखें।`
          : `US AQI is ${Math.round(aqi)}. Sensitive individuals should avoid heavy traffic corridors and shorten vigorous outdoor workouts.`,
    });
  } else if (aqi !== null) {
    alerts.push({
      id: 'safe-aqi',
      severity: 'info',
      title: lang === 'hi' ? 'वेंटिलेशन के लिए बेहतर हवा' : 'Favorable outdoor air window',
      message:
        lang === 'hi'
          ? `US AQI ${Math.round(aqi)} है। घर में ताजी हवा लाने के लिए खिड़कियां खोलने का अच्छा समय है।`
          : `US AQI is ${Math.round(aqi)}. Cross-ventilate bedrooms and living areas while outdoor particle concentrations remain lower.`,
    });
  }

  if (pm25 !== null && pm25 > 55) {
    alerts.push({
      id: 'pm25-elevated',
      severity: pm25 > 120 ? 'danger' : 'warning',
      title: lang === 'hi' ? 'PM2.5 सूक्ष्म कण अधिक हैं' : 'Fine particulate (PM2.5) buildup',
      message:
        lang === 'hi'
          ? `PM2.5 स्तर ${pm25.toFixed(1)} µg/m³ है। सूखे झाड़ू के बजाय गीले पोंछे का उपयोग करें और वाहन का इंजन बेवजह चालू न रखें।`
          : `PM2.5 is ${pm25.toFixed(1)} µg/m³. Avoid dry sweeping, skip indoor incense or smoking, and avoid unnecessary vehicle idling.`,
    });
  }

  if (weather?.windSpeed !== null && weather !== null && weather.windSpeed < 7 && (aqi ?? 0) > 80) {
    alerts.push({
      id: 'low-wind',
      severity: 'warning',
      title: lang === 'hi' ? 'कम हवा के कारण धुंध ठहरी हुई है' : 'Low wind speed trapping urban pollutants',
      message:
        lang === 'hi'
          ? `हवा की गति केवल ${weather.windSpeed.toFixed(1)} km/h है, जिससे धुआं और धूल जमीन के पास रुक सकती है।`
          : `Wind speed is ${weather.windSpeed.toFixed(1)} km/h, limiting dispersion. Expect slower clearing during evening and early morning hours.`,
    });
  }

  if (bestHour && bestHour.usAqi !== null && (aqi ?? 0) > 100) {
    alerts.push({
      id: 'ventilation-window',
      severity: 'info',
      title: lang === 'hi' ? 'अनुशंसित वेंटिलेशन समय' : 'Recommended ventilation timing',
      message:
        lang === 'hi'
          ? `अगले 24 घंटों में सबसे कम अनुमानित प्रदूषण ${bestHour.hourLabel} के आसपास है (US AQI ~${Math.round(bestHour.usAqi)})।`
          : `Forecast indicates the lowest pollution window around ${bestHour.hourLabel} (est. US AQI ${Math.round(bestHour.usAqi)}). Brief cross-ventilation is safest then.`,
    });
  }

  return alerts;
}
