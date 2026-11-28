import {ImpactActionType, ImpactLog} from '@/src/types';

export interface EmissionFactorSpec {
  type: ImpactActionType;
  label: string;
  description: string;
  requiresDistance: boolean;
  co2KgPerKm?: number;
  co2KgPerEvent?: number;
  pmGramsPerKm?: number;
  assumptionNote: string;
}

/**
 * Conservative, documented urban transport emission-avoidance assumptions:
 * - Average urban petrol passenger car tailpipe baseline: ~0.17 kg CO2e/km (DEFRA/IPCC range 0.16–0.19).
 * - Urban bus/metro average per passenger-km: ~0.06 kg CO2e/km -> net avoided ~0.11 kg CO2e/km.
 * - Exhaust PM2.5+PM10 tailpipe factor for older mixed urban fleet (excluding non-exhaust brake/tire wear): ~0.004 g/km avoided when shifting to metro/walking/cycling.
 * - Idling petrol engine (~10 min avoided): ~0.35 kg CO2e per event; PM factor omitted because cold/hot idle PM varies widely by fuel & catalytic state.
 * - Indoor smoke reduction: tracked by action count only; exact grams depend on fuel/incense mass not measured here.
 */
export const EMISSION_FACTORS: Record<ImpactActionType, EmissionFactorSpec> = {
  public_transport: {
    type: 'public_transport',
    label: 'Used public transport instead of private vehicle',
    description: 'Metro, bus, or suburban rail replacing a solo car or two-wheeler trip.',
    requiresDistance: true,
    co2KgPerKm: 0.11,
    pmGramsPerKm: 0.004,
    assumptionNote:
      'Assumes 0.17 kg CO₂e/km average private car baseline minus ~0.06 kg CO₂e/km transit share, and ~0.004 g/km tailpipe PM.',
  },
  carpool: {
    type: 'carpool',
    label: 'Shared a ride / carpooled',
    description: 'Splitting a motorized trip with 2+ passengers instead of driving separately.',
    requiresDistance: true,
    co2KgPerKm: 0.085,
    pmGramsPerKm: 0.002,
    assumptionNote:
      'Assumes 50% per-rider share of a 0.17 kg CO₂e/km baseline car trip and ~0.002 g/km tailpipe PM avoided.',
  },
  walk_cycle: {
    type: 'walk_cycle',
    label: 'Walked or cycled instead of motorized trip',
    description: 'Zero-tailpipe active trip replacing a short car or two-wheeler journey.',
    requiresDistance: true,
    co2KgPerKm: 0.15,
    pmGramsPerKm: 0.005,
    assumptionNote:
      'Assumes 0.15 kg CO₂e/km conservative mixed car/two-wheeler baseline and ~0.005 g/km exhaust PM avoided.',
  },
  no_idling: {
    type: 'no_idling',
    label: 'Avoided unnecessary vehicle idling',
    description: 'Switched off engine at long signals, gates, or pickups (approx. 10 min total).',
    requiresDistance: false,
    co2KgPerEvent: 0.35,
    assumptionNote:
      'Assumes ~0.35 kg CO₂e per 10 minutes of avoided passenger vehicle idling. PM is not estimated without fuel/engine specs.',
  },
  reduce_indoor_smoke: {
    type: 'reduce_indoor_smoke',
    label: 'Reduced indoor smoke sources',
    description: 'Skipped incense, indoor smoking, or open biomass/waste burning for the day.',
    requiresDistance: false,
    assumptionNote:
      'Tracked by action count only—exact CO₂e and PM2.5 mass depend on unmeasured fuel type and burn duration.',
  },
};

export function calculateActionImpact(
  actionType: ImpactActionType,
  distanceKm: number,
): {estimatedCo2Kg: number | null; estimatedPmGrams: number | null} {
  const spec = EMISSION_FACTORS[actionType];
  const safeDistance = Math.max(0, Math.min(500, Number.isFinite(distanceKm) ? distanceKm : 0));

  if (spec.requiresDistance) {
    if (safeDistance <= 0) {
      return {estimatedCo2Kg: null, estimatedPmGrams: null};
    }
    return {
      estimatedCo2Kg: Number(((spec.co2KgPerKm ?? 0) * safeDistance).toFixed(2)),
      estimatedPmGrams:
        spec.pmGramsPerKm !== undefined
          ? Number((spec.pmGramsPerKm * safeDistance).toFixed(3))
          : null,
    };
  }

  return {
    estimatedCo2Kg: spec.co2KgPerEvent ?? null,
    estimatedPmGrams: null,
  };
}

export function summarizeImpactLogs(logs: ImpactLog[]) {
  const now = Date.now();
  const sevenDaysAgo = now - 7 * 24 * 60 * 60 * 1000;
  const thirtyDaysAgo = now - 30 * 24 * 60 * 60 * 1000;

  let totalCo2Kg = 0;
  let totalPmGrams = 0;
  let hasPmEstimate = false;
  let weeklyActions = 0;
  let monthlyActions = 0;
  let monthlyCo2Kg = 0;

  for (const log of logs) {
    const t = new Date(log.createdAt).getTime();
    if (log.estimatedCo2Kg !== null) totalCo2Kg += log.estimatedCo2Kg;
    if (log.estimatedPmGrams !== null) {
      totalPmGrams += log.estimatedPmGrams;
      hasPmEstimate = true;
    }
    if (t >= sevenDaysAgo) weeklyActions += 1;
    if (t >= thirtyDaysAgo) {
      monthlyActions += 1;
      if (log.estimatedCo2Kg !== null) monthlyCo2Kg += log.estimatedCo2Kg;
    }
  }

  // Build 7-day chart series
  const dailyBuckets: Array<{day: string; co2Kg: number; actions: number}> = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now - i * 24 * 60 * 60 * 1000);
    const key = d.toISOString().slice(0, 10);
    const label = d.toLocaleDateString([], {weekday: 'short'});
    const dayLogs = logs.filter((l) => l.createdAt.slice(0, 10) === key);
    dailyBuckets.push({
      day: label,
      co2Kg: Number(
        dayLogs.reduce((acc, l) => acc + (l.estimatedCo2Kg ?? 0), 0).toFixed(2),
      ),
      actions: dayLogs.length,
    });
  }

  return {
    totalActions: logs.length,
    totalCo2Kg: Number(totalCo2Kg.toFixed(2)),
    totalPmGrams: hasPmEstimate ? Number(totalPmGrams.toFixed(3)) : null,
    weeklyActions,
    monthlyActions,
    monthlyCo2Kg: Number(monthlyCo2Kg.toFixed(2)),
    weeklySeries: dailyBuckets,
  };
}
