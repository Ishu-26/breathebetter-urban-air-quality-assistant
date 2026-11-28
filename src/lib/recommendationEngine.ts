import {findBestVentilationWindow} from '@/src/lib/aqiUtils';
import {
  AirQualitySnapshot,
  AssistantStructuredResponse,
  DailyPlan,
  IndoorSetup,
  RoutineStep,
  UserProfile,
  WeatherSnapshot,
} from '@/src/types';

export interface IndoorRecommendation {
  id: string;
  title: string;
  description: string;
  category: 'exposure_reduction' | 'emission_reduction';
  cost: 'free' | 'low_cost' | 'optional_purchase';
  impactSummary: string;
}

function commuteLabel(method: UserProfile['commuteMethod']): string {
  switch (method) {
    case 'walking':
      return 'walking';
    case 'cycling':
      return 'cycling';
    case 'public_transport':
      return 'public transport';
    case 'two_wheeler':
      return 'two-wheeler';
    case 'car':
      return 'car';
    case 'work_from_home':
      return 'working from home';
  }
}

export function generateDailyPlan(params: {
  profile: UserProfile;
  airQuality: AirQualitySnapshot | null;
  weather: WeatherSnapshot | null;
}): DailyPlan {
  const {profile, airQuality, weather} = params;
  const aqi = airQuality?.usAqi ?? null;
  const pm25 = airQuality?.pm25 ?? null;
  const isHighPollution = aqi !== null && aqi >= 151;
  const isElevated = aqi !== null && aqi >= 101;
  const isColdOrStill = (weather?.windSpeed ?? 10) < 7 || (weather?.temperature ?? 20) < 15;
  const {bestHour} = airQuality ? findBestVentilationWindow(airQuality.hourly) : {bestHour: null};
  const hi = profile.language === 'hi';

  const steps: RoutineStep[] = [];

  // 1. Morning
  steps.push({
    id: 'morning-check',
    period: 'Morning',
    action: isElevated
      ? hi
        ? `सुबह बाहर निकलने से पहले ${profile.city} का AQI जांचें और खिड़कियां बंद रखें।`
        : `Check ${profile.city} air quality before leaving and keep morning windows closed during peak haze.`
      : hi
        ? `सुबह ${profile.city} की ताजी हवा की जांच करें और कम प्रदूषण होने पर क्रॉस-वेंटिलेशन करें।`
        : `Check morning AQI in ${profile.city} and briefly air out bedrooms while outdoor concentrations are lower.`,
    reason:
      aqi !== null
        ? `Current US AQI is ${Math.round(aqi)}${pm25 !== null ? ` with PM2.5 at ${pm25.toFixed(1)} µg/m³` : ''}${isColdOrStill ? ', and cooler/calm air can trap morning emissions near ground level' : ''}.`
        : 'Live AQI is currently unavailable; checking before morning departure prevents unguarded peak-hour exposure.',
    impact: 'Reduces early-morning inhalation of stagnant traffic and heating particulates.',
    cost: 'free',
    priority: isHighPollution ? 'high' : 'medium',
  });

  // 2. Commute
  if (profile.commuteMethod === 'walking' || profile.commuteMethod === 'cycling') {
    steps.push({
      id: 'commute-active',
      period: 'Commute',
      action: isHighPollution
        ? 'Shift to public transport or shaded low-traffic side streets today, and wear a well-fitted N95/KN95 mask.'
        : 'Keep walking/cycling on quieter inner lanes away from heavy diesel corridors; avoid rush-hour intersections.',
      reason: `Active ${commuteLabel(profile.commuteMethod)} increases breathing rate, which multiplies particle intake near busy roads.`,
      impact: 'Lowers personal respiratory dose while maintaining zero tailpipe emissions.',
      cost: isHighPollution ? 'low_cost' : 'free',
      priority: isHighPollution ? 'high' : 'medium',
    });
  } else if (profile.commuteMethod === 'two_wheeler' || profile.commuteMethod === 'car') {
    steps.push({
      id: 'commute-motorized',
      period: 'Commute',
      action:
        profile.commuteMethod === 'two_wheeler'
          ? 'Switch to metro/bus or shared transit if practical; if riding, use a snug N95 mask under your helmet and avoid idling.'
          : 'Use carpooling or metro/bus when practical; switch off the engine at signals over 30s and keep cabin air on recirculate in heavy traffic.',
      reason: `Private ${commuteLabel(profile.commuteMethod)} travel contributes directly to urban NO₂ and PM2.5 exhaust.`,
      impact: 'Cuts local tailpipe emissions and lowers cabin/roadside pollutant exposure.',
      cost: 'free',
      priority: isElevated ? 'high' : 'medium',
    });
  } else if (profile.commuteMethod === 'public_transport') {
    steps.push({
      id: 'commute-transit',
      period: 'Commute',
      action: isElevated
        ? 'Travel off-peak if flexible and wear a well-fitted N95/KN95 mask at open bus stops or street crossings.'
        : 'Continue using public transit to keep private vehicle emissions off neighborhood roads.',
      reason: 'Public transit keeps per-passenger emissions low while limiting exposure on open roads when masked.',
      impact: 'Reduces community transport emissions and shields airways during waiting periods.',
      cost: isElevated ? 'low_cost' : 'free',
      priority: isHighPollution ? 'high' : 'low',
    });
  } else {
    steps.push({
      id: 'commute-wfh',
      period: 'Commute',
      action: 'Batch essential errands into one off-peak trip and combine trips with household members.',
      reason: 'Working from home already avoids peak-hour commuting exposure and tailpipe emissions.',
      impact: 'Prevents unnecessary cold-start vehicle trips during stagnant winter hours.',
      cost: 'free',
      priority: 'low',
    });
  }

  // 3. Afternoon / Outdoor Activity
  const sensitiveLifestyle =
    profile.lifestyle === 'family' || profile.lifestyle === 'senior_citizen';
  steps.push({
    id: 'afternoon-outdoor',
    period: 'Afternoon',
    action: isHighPollution
      ? sensitiveLifestyle
        ? 'Move children’s play and senior walks indoors today; avoid outdoor exertion.'
        : 'Reschedule vigorous outdoor running or sports to an indoor workout session.'
      : bestHour && bestHour.usAqi !== null
        ? `Schedule outdoor errands or light exercise near ${bestHour.hourLabel} (lowest forecast US AQI ~${Math.round(bestHour.usAqi)}).`
        : 'Choose parks or residential streets away from main roads for afternoon outdoor breaks.',
    reason:
      profile.lifestyle === 'student'
        ? 'Timing campus sports or walks away from peak smog lowers cumulative lung irritation.'
        : `Tailored for your ${profile.lifestyle.replace('_', ' ')} routine and household size of ${profile.householdSize}.`,
    impact: 'Reduces peak particulate inhalation during deeper breathing.',
    cost: 'free',
    priority: isHighPollution ? 'high' : 'medium',
  });

  // 4. Indoor Air Care
  steps.push({
    id: 'indoor-care',
    period: 'Indoor Air',
    action: profile.indoorSetup.hasPurifier
      ? 'Run your HEPA purifier on medium/auto in occupied rooms, use wet mopping instead of dry sweeping, and avoid incense or indoor smoke.'
      : 'Wet mop floors instead of dry dusting, keep kitchen exhaust on while cooking, and eliminate indoor smoking, incense, or candle soot.',
    reason: `Household of ${profile.householdSize} generates indoor resuspension dust and cooking particles that add to outdoor smog seepage.`,
    impact: 'Reduces indoor particle buildup without increasing energy waste.',
    cost: 'free',
    priority: 'high',
  });

  // 5. Evening
  steps.push({
    id: 'evening-winddown',
    period: 'Evening',
    action:
      bestHour && bestHour.usAqi !== null && bestHour.usAqi <= 100
        ? `Open windows briefly around ${bestHour.hourLabel} if outdoor air clears, then close before overnight temperature inversion.`
        : 'Seal window gaps with damp cloth/draft tape before nightfall, prep tomorrow’s mask/transit pass, and avoid burning yard waste.',
    reason: 'Winter evenings frequently experience thermal inversions that trap smoke and dust near ground level.',
    impact: 'Prevents overnight smog infiltration indoors and eliminates neighborhood open-burning smoke.',
    cost: 'free',
    priority: isElevated ? 'high' : 'medium',
  });

  return {
    date: new Date().toISOString().slice(0, 10),
    city: profile.city,
    aqiAtGeneration: aqi !== null ? Math.round(aqi) : null,
    aqiStandardLabel: 'US AQI',
    steps,
    completedIds: [],
    generatedAt: new Date().toISOString(),
  };
}

export function generateIndoorRecommendations(params: {
  setup: IndoorSetup;
  airQuality: AirQualitySnapshot | null;
}): IndoorRecommendation[] {
  const {setup, airQuality} = params;
  const aqi = airQuality?.usAqi ?? null;
  const isSmoggy = aqi !== null && aqi >= 120;

  const list: IndoorRecommendation[] = [
    {
      id: 'no-indoor-smoke',
      title: 'Eliminate indoor smoking, incense, and coil burning',
      description:
        'Cigarette smoke, agarbatti/incense, mosquito coils, and open biomass flames release concentrated PM2.5 and VOCs indoors.',
      category: 'emission_reduction',
      cost: 'free',
      impactSummary: 'Stops major indoor particulate emissions at the source.',
    },
    {
      id: 'wet-mopping',
      title: 'Wet mop and wipe surfaces instead of dry sweeping',
      description:
        'Dry brooms and feather dusters kick settled PM10 and allergens back into breathing height. Damp microfiber cloths trap dust cleanly.',
      category: 'exposure_reduction',
      cost: 'free',
      impactSummary: 'Reduces indoor particle resuspension without purchasing hardware.',
    },
    {
      id: 'smart-ventilation',
      title: isSmoggy
        ? 'Keep windows closed during smog peaks; ventilate only in cleaner windows'
        : 'Cross-ventilate for 15–20 minutes while outdoor air is relatively clear',
      description: isSmoggy
        ? 'Check the 24-hour trend before opening windows so you do not pull high outdoor PM2.5 indoors.'
        : 'Opening opposite windows briefly flushes stale indoor CO₂ and cooking moisture.',
      category: 'exposure_reduction',
      cost: 'free',
      impactSummary: 'Balances indoor CO₂ buildup against outdoor particulate infiltration.',
    },
    {
      id: 'cooking-exhaust',
      title: 'Use lids and exhaust fans while frying or high-heat cooking',
      description:
        'Frying oils and gas burners spike indoor PM2.5 and NO₂. Cover pans, run an exhaust hood if available, and keep living areas separated.',
      category: 'emission_reduction',
      cost: 'free',
      impactSummary: 'Reduces indoor cooking aerosol and nitrogen dioxide spikes.',
    },
    {
      id: 'seal-drafts',
      title: 'Keep outdoor pollution sources away from windows and seal visible door gaps',
      description:
        'Use inexpensive weatherstripping or a rolled towel under entry doors facing busy streets or parking areas.',
      category: 'exposure_reduction',
      cost: setup.budget === 'free' ? 'free' : 'low_cost',
      impactSummary: 'Slows outdoor smoke seepage into sleeping spaces.',
    },
    {
      id: 'avoid-ozone',
      title: 'Avoid ozone-generating "ionizer" air cleaners',
      description:
        'Ozone generators and unverified ionizers can react with indoor chemicals to form lung-irritating ozone gas. Stick to mechanical filtration only.',
      category: 'exposure_reduction',
      cost: 'free',
      impactSummary: 'Prevents secondary indoor ozone irritation.',
    },
  ];

  if (setup.hasPurifier) {
    list.unshift({
      id: 'hepa-maintenance',
      title: 'Keep your HEPA purifier sized to one closed room and replace filters on schedule',
      description:
        'Close doors and windows in the bedroom where the purifier runs, place it away from walls, and vacuum/replace pre-filters per manufacturer guidelines.',
      category: 'exposure_reduction',
      cost: 'low_cost',
      impactSummary: 'Maximizes indoor CADR particle capture where your family sleeps.',
    });
  } else if (setup.budget !== 'free') {
    list.push({
      id: 'hepa-optional',
      title: 'Consider a properly sized true-HEPA purifier for the primary bedroom',
      description:
        'Look for a mechanical true-HEPA (H13/H14) unit matched to room square footage with affordable replacement filters—never an ozone-emitting device.',
      category: 'exposure_reduction',
      cost: 'optional_purchase',
      impactSummary: 'Can meaningfully lower indoor PM2.5 in a sealed sleeping space when affordable.',
    });
  }

  return list;
}

export function generateRuleBasedAssistantResponse(params: {
  question: string;
  profile: UserProfile;
  airQuality: AirQualitySnapshot | null;
  weather: WeatherSnapshot | null;
}): AssistantStructuredResponse {
  const {question, profile, airQuality, weather} = params;
  const q = question.toLowerCase();
  const aqi = airQuality?.usAqi ?? null;
  const pm25 = airQuality?.pm25 ?? null;
  const pm10 = airQuality?.pm10 ?? null;
  const no2 = airQuality?.no2 ?? null;
  const ozone = airQuality?.ozone ?? null;
  const {bestHour, worstHour} = airQuality
    ? findBestVentilationWindow(airQuality.hourly)
    : {bestHour: null, worstHour: null};

  const pollutantSummary = airQuality
    ? [
        aqi !== null ? `US AQI ${Math.round(aqi)}` : null,
        pm25 !== null ? `PM2.5 ${pm25.toFixed(1)} µg/m³` : null,
        pm10 !== null ? `PM10 ${pm10.toFixed(1)} µg/m³` : null,
        no2 !== null ? `NO₂ ${no2.toFixed(1)} µg/m³` : null,
        ozone !== null ? `O₃ ${ozone.toFixed(1)} µg/m³` : null,
      ]
        .filter(Boolean)
        .join(', ')
    : 'Live pollutant readings are currently unavailable';

  const weatherSummary = weather
    ? `${weather.temperature !== null ? `${Math.round(weather.temperature)}°C` : 'Temp N/A'}, humidity ${
        weather.humidity !== null ? `${Math.round(weather.humidity)}%` : 'N/A'
      }, wind ${weather.windSpeed !== null ? `${weather.windSpeed.toFixed(1)} km/h` : 'N/A'}`
    : 'Weather readings unavailable';

  const limitations = !airQuality
    ? 'Live Open-Meteo environmental readings could not be retrieved right now, so guidance below relies on general respiratory safety rules rather than live station readings.'
    : 'Open-Meteo provides modeled/assimilated regional air quality (~11–40 km grid) rather than hyper-local street-corner sensors; roadside levels next to heavy traffic can be higher.';

  if (q.includes('window') || q.includes('ventilat') || q.includes('open') || q.includes('खिड़की')) {
    const canOpenNow = aqi !== null && aqi <= 100;
    return {
      directAnswer:
        aqi === null
          ? `Live air quality for ${profile.city} is unavailable right now. Only open windows if outdoor air looks clear and free of visible smoke or road dust.`
          : canOpenNow
            ? `Yes, brief ventilation is reasonable in ${profile.city} right now (${pollutantSummary}). Open opposite windows for 15–20 minutes.`
            : `Keep windows mostly closed right now in ${profile.city} (${pollutantSummary}).${
                bestHour && bestHour.usAqi !== null
                  ? ` The cleanest forecast window over the next 24h is around ${bestHour.hourLabel} (est. US AQI ${Math.round(bestHour.usAqi)}).`
                  : ''
              }`,
      recommendations: [
        bestHour && bestHour.usAqi !== null
          ? `Target ${bestHour.hourLabel} for short cross-ventilation when forecast US AQI dips near ${Math.round(bestHour.usAqi)}.`
          : 'Ventilate briefly during midday warmth when winds typically disperse ground-level haze.',
        worstHour && worstHour.usAqi !== null
          ? `Keep windows shut around ${worstHour.hourLabel} when pollution is forecast to peak (US AQI ~${Math.round(worstHour.usAqi)}).`
          : 'Close windows before dusk when winter cooling traps smoke.',
        'Turn on kitchen exhaust or crack a single kitchen window briefly only while cooking.',
      ],
      reasons: [
        `Current conditions: ${pollutantSummary}; Weather: ${weatherSummary}.`,
        'Natural cross-ventilation clears indoor CO₂ and cooking fumes, but pulling in high-PM2.5 outdoor air raises indoor particle levels.',
      ],
      expectedImpact:
        'Timing ventilation lowers indoor particulate infiltration while still refreshing stale indoor air.',
      exposureVsEmissionNote:
        'Window timing reduces your personal indoor exposure; avoiding indoor incense, smoking, and open waste burning reduces actual emissions.',
      dataLimitations: limitations,
      source: 'local-engine',
    };
  }

  if (
    q.includes('indoor') ||
    q.includes('expensive') ||
    q.includes('purifier') ||
    q.includes('house') ||
    q.includes('घर')
  ) {
    return {
      directAnswer: `You can meaningfully lower indoor particle buildup in ${profile.city} without expensive gadgets by eliminating indoor smoke sources, switching to wet mopping, and timing ventilation.`,
      recommendations: [
        'Stop indoor smoking, incense sticks (agarbatti), scented candles, and mosquito coils—these create intense indoor PM2.5 spikes.',
        'Use wet mopping and damp cloths instead of dry brooms so settled dust is removed rather than kicked back into the air.',
        'Cover pots and run kitchen ventilation while frying to reduce cooking aerosols and NO₂.',
        'Seal visible gaps under main doors with inexpensive draft stoppers or damp towels during severe smog.',
      ],
      reasons: [
        `For a household of ${profile.householdSize} in ${profile.city} (${pollutantSummary}), indoor dust resuspension and cooking combine with outdoor smog seepage.`,
        'Note: Houseplants and simple DIY hacks do not clean severe urban smog fast enough to replace source control or sealed rooms.',
      ],
      expectedImpact:
        'Reduces indoor particle peaks and irritants at zero or minimal cost, though no household measure completely eliminates pollution exposure.',
      exposureVsEmissionNote:
        'Wet mopping and door sealing reduce personal exposure; eliminating indoor combustion reduces actual particle emissions.',
      dataLimitations: limitations,
      source: 'local-engine',
    };
  }

  if (
    q.includes('travel') ||
    q.includes('commute') ||
    q.includes('college') ||
    q.includes('office') ||
    q.includes('route') ||
    q.includes('यात्रा')
  ) {
    const elevated = aqi !== null && aqi >= 120;
    return {
      directAnswer: elevated
        ? `With ${profile.city} at ${pollutantSummary}, enclosed public transport (metro or AC/closed-window bus) or carpooling is safer for respiratory exposure than open two-wheeler or heavy-traffic cycling today.`
        : `Air quality in ${profile.city} is manageable (${pollutantSummary}). Walking, cycling on quieter side streets, or public transit are good low-emission choices today.`,
      recommendations: [
        elevated
          ? 'Prefer metro or shared bus over open two-wheelers on arterial roads, and wear a well-fitted N95/KN95 mask while walking to stops.'
          : 'Choose tree-lined or low-traffic residential streets instead of main highway corridors.',
        'Travel slightly before or after peak rush hours when vehicle exhaust (NO₂ and PM2.5) concentrates.',
        'Never idle a car or scooter engine while waiting outside schools or colleges.',
      ],
      reasons: [
        `Your typical commute is ${commuteLabel(profile.commuteMethod)} as a ${profile.lifestyle.replace('_', ' ')}.`,
        `Current readings: ${pollutantSummary}; Wind: ${weather?.windSpeed !== null && weather ? `${weather.windSpeed.toFixed(1)} km/h` : 'unavailable'}.`,
      ],
      expectedImpact:
        'Reduces both roadside exhaust inhalation and per-person transport emissions (masks lower exposure when fitted tightly, though they never eliminate 100% of pollutants).',
      exposureVsEmissionNote:
        'Choosing enclosed transit + an N95 lowers personal exposure; choosing metro/bus/carpool/walking over solo driving reduces emissions.',
      dataLimitations: limitations,
      source: 'local-engine',
    };
  }

  if (q.includes('smog') || q.includes('winter') || q.includes('family') || q.includes('परिवार')) {
    return {
      directAnswer: `During winter smog in ${profile.city} (${pollutantSummary}), protect your household of ${profile.householdSize} by keeping vulnerable members indoors during morning/evening peaks, sealing drafts, and cutting all local burning.`,
      recommendations: [
        'Keep children, older adults, and anyone with asthma indoors for exercise when US AQI exceeds 150.',
        'Designate one cleaner sleeping room: keep its door/windows closed, wet-mop daily, and run a true-HEPA purifier if you already own one.',
        'Wear well-fitted N95/KN95 masks during unavoidable outdoor errands; cloth or loose surgical masks leak fine PM2.5.',
        'Report open waste or biomass burning to local civic channels and switch commutes to shared/public transit.',
      ],
      reasons: [
        `Winter conditions (${weatherSummary}) frequently create thermal inversions that trap smoke and traffic exhaust near breathing height.`,
        `Your selected concerns (${profile.concerns.join(', ').replace(/_/g, ' ')}) prioritize both indoor particulate control and community smoke reduction.`,
      ],
      expectedImpact:
        'Lowers cumulative daily PM2.5 dose across your household while avoiding actions that worsen neighborhood smoke.',
      exposureVsEmissionNote:
        'Staying indoors during peaks and wearing N95s reduces personal exposure; skipping open burning and private car trips reduces community emissions.',
      dataLimitations: limitations,
      source: 'local-engine',
    };
  }

  // Default / "Is it safe to go outside today?"
  const isSafe = aqi !== null && aqi <= 100;
  const isCaution = aqi !== null && aqi > 100 && aqi <= 150;
  return {
    directAnswer:
      aqi === null
        ? `Live air quality data for ${profile.city} is currently unavailable, so verify local visibility and avoid heavy roadside traffic before prolonged outdoor activity.`
        : isSafe
          ? `Yes, outdoor conditions in ${profile.city} are generally favorable right now (${pollutantSummary}). Normal outdoor activities are fine.`
          : isCaution
            ? `Use caution outdoors in ${profile.city} (${pollutantSummary}). Healthy adults can do light errands, while sensitive groups should limit prolonged exertion.`
            : `Outdoor air in ${profile.city} is unhealthy right now (${pollutantSummary}). Avoid strenuous outdoor exercise and shorten non-essential outdoor time.`,
    recommendations: [
      aqi !== null && aqi > 150
        ? 'Move workouts indoors and wear a snug N95/KN95 mask for essential commutes.'
        : 'Prefer morning-to-midday parks away from busy intersections for outdoor walks.',
      bestHour && bestHour.usAqi !== null
        ? `Plan outdoor errands near ${bestHour.hourLabel} when forecast pollution dips (US AQI ~${Math.round(bestHour.usAqi)}).`
        : 'Monitor symptoms like throat irritation or coughing and head indoors if smog thickens.',
      `Adjust your ${commuteLabel(profile.commuteMethod)} routine to avoid idling near traffic signals.`,
    ],
    reasons: [
      `Live data: ${pollutantSummary}. Weather: ${weatherSummary}.`,
      `Personalized for your ${profile.lifestyle.replace('_', ' ')} schedule in ${profile.city}.`,
    ],
    expectedImpact:
      'Matches outdoor timing to cleaner forecast hours to lower inhaled PM2.5 and NO₂ without eliminating all exposure.',
    exposureVsEmissionNote:
      'Rescheduling outdoor exercise reduces your personal exposure; opting for walking, cycling (in clean air), or public transit reduces emissions.',
    dataLimitations: limitations,
    source: 'local-engine',
  };
}
