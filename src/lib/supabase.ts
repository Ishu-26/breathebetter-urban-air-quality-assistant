import {createClient, SupabaseClient} from '@supabase/supabase-js';
import {
  CommunityReport,
  DailyPlan,
  ImpactLog,
  ReportType,
  UserProfile,
} from '@/src/types';

const rawSupabaseUrl =
  (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim().replace(/^["']|["']$/g, '') ??
  '';
const supabaseAnonKey =
  (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)
    ?.trim()
    .replace(/^["']|["']$/g, '') ?? '';

function normalizeSupabaseUrl(raw: string): {url: string; error: string | null} {
  if (!raw) return {url: '', error: null};
  const dashboardMatch = raw.match(
    /^https?:\/\/(?:app\.)?supabase\.com\/(?:dashboard\/)?project\/([a-z0-9-]+)/i,
  );
  if (dashboardMatch) {
    return {url: `https://${dashboardMatch[1]}.supabase.co`, error: null};
  }
  try {
    const withProtocol = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
    const parsed = new URL(withProtocol);
    if (
      parsed.protocol !== 'https:' &&
      parsed.hostname !== 'localhost' &&
      parsed.hostname !== '127.0.0.1'
    ) {
      return {url: '', error: 'Supabase URL must use https://'};
    }
    return {url: parsed.origin, error: null};
  } catch {
    return {
      url: '',
      error: 'Invalid VITE_SUPABASE_URL. Expected https://<project-ref>.supabase.co',
    };
  }
}

const normalizedUrl = normalizeSupabaseUrl(rawSupabaseUrl);
export const supabaseUrlError = normalizedUrl.error;
const supabaseUrl = normalizedUrl.url;

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey)
  : null;

export async function fetchSupabaseProfile(userId: string): Promise<UserProfile | null> {
  if (!supabase) return null;
  const {data, error} = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle();

  if (error || !data) return null;

  const prefs = (data.preferences as Record<string, unknown>) ?? {};
  return {
    id: data.id as string,
    displayName: (data.display_name as string) || 'Community Member',
    city: (data.city as string) || 'New Delhi',
    latitude: Number(data.latitude ?? 28.6139),
    longitude: Number(data.longitude ?? 77.209),
    householdSize: Number(data.household_size ?? 2),
    lifestyle: (data.lifestyle as UserProfile['lifestyle']) || 'working_professional',
    commuteMethod:
      (data.commute_method as UserProfile['commuteMethod']) || 'public_transport',
    concerns: Array.isArray(prefs.concerns)
      ? (prefs.concerns as UserProfile['concerns'])
      : ['outdoor_pollution'],
    language: prefs.language === 'hi' ? 'hi' : 'en',
    aqiStandard: prefs.aqiStandard === 'indian_naqi' ? 'indian_naqi' : 'us_aqi',
    notifications: (prefs.notifications as UserProfile['notifications']) ?? {
      highAqiAlert: true,
      ventilationWindow: true,
      dailyPlanReminder: false,
    },
    indoorSetup: (prefs.indoorSetup as UserProfile['indoorSetup']) ?? {
      hasPurifier: false,
      budget: 'free',
    },
    onboardingCompleted: true,
    updatedAt: (data.updated_at as string) || new Date().toISOString(),
  };
}

export async function upsertSupabaseProfile(
  profile: UserProfile,
  email?: string | null,
): Promise<void> {
  if (!supabase) return;
  const {error} = await supabase.from('profiles').upsert({
    id: profile.id,
    ...(email ? {email} : {}),
    display_name: profile.displayName,
    city: profile.city,
    latitude: profile.latitude,
    longitude: profile.longitude,
    household_size: profile.householdSize,
    lifestyle: profile.lifestyle,
    commute_method: profile.commuteMethod,
    preferences: {
      concerns: profile.concerns,
      language: profile.language,
      aqiStandard: profile.aqiStandard,
      notifications: profile.notifications,
      indoorSetup: profile.indoorSetup,
    },
    updated_at: new Date().toISOString(),
  });
  if (error) {
    throw error;
  }
}

export async function saveSupabaseDailyPlan(userId: string, plan: DailyPlan): Promise<void> {
  if (!supabase) return;
  const {error} = await supabase.from('daily_plans').upsert(
    {
      user_id: userId,
      plan_date: plan.date,
      plan_data: {
        city: plan.city,
        aqiAtGeneration: plan.aqiAtGeneration,
        aqiStandardLabel: plan.aqiStandardLabel,
        steps: plan.steps,
        generatedAt: plan.generatedAt,
      },
      completed_actions: plan.completedIds,
      updated_at: new Date().toISOString(),
    },
    {onConflict: 'user_id,plan_date'},
  );
  if (error) throw error;
}

export async function fetchSupabaseDailyPlan(
  userId: string,
  planDate: string,
): Promise<DailyPlan | null> {
  if (!supabase) return null;
  const {data, error} = await supabase
    .from('daily_plans')
    .select('*')
    .eq('user_id', userId)
    .eq('plan_date', planDate)
    .maybeSingle();
  if (error || !data) return null;
  const planData = data.plan_data as Omit<DailyPlan, 'date' | 'completedIds'>;
  return {
    date: data.plan_date as string,
    city: planData.city,
    aqiAtGeneration: planData.aqiAtGeneration,
    aqiStandardLabel: planData.aqiStandardLabel,
    steps: planData.steps,
    completedIds: (data.completed_actions as string[]) ?? [],
    generatedAt: planData.generatedAt,
  };
}

export async function fetchSupabaseImpactLogs(userId: string): Promise<ImpactLog[]> {
  if (!supabase) return [];
  const {data, error} = await supabase
    .from('impact_logs')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', {ascending: false})
    .limit(100);
  if (error || !data) return [];
  return data.map((row) => {
    const est = (row.estimated_impact as Record<string, unknown>) ?? {};
    return {
      id: row.id as string,
      actionType: row.action_type as ImpactLog['actionType'],
      distanceKm: Number(row.distance_km ?? 0),
      estimatedCo2Kg:
        typeof est.estimatedCo2Kg === 'number' ? est.estimatedCo2Kg : null,
      estimatedPmGrams:
        typeof est.estimatedPmGrams === 'number' ? est.estimatedPmGrams : null,
      notes: typeof est.notes === 'string' ? est.notes : undefined,
      createdAt: row.created_at as string,
    };
  });
}

export async function insertSupabaseImpactLog(
  userId: string,
  log: Omit<ImpactLog, 'id'>,
): Promise<ImpactLog | null> {
  if (!supabase) return null;
  const {data, error} = await supabase
    .from('impact_logs')
    .insert({
      user_id: userId,
      action_type: log.actionType,
      distance_km: log.distanceKm,
      estimated_impact: {
        estimatedCo2Kg: log.estimatedCo2Kg,
        estimatedPmGrams: log.estimatedPmGrams,
        notes: log.notes,
      },
      created_at: log.createdAt,
    })
    .select()
    .single();
  if (error || !data) throw error ?? new Error('Failed to save impact log');
  return {
    ...log,
    id: data.id as string,
  };
}

export async function fetchSupabaseCommunityReports(): Promise<CommunityReport[]> {
  if (!supabase) return [];
  const {data, error} = await supabase
    .from('community_reports')
    .select('id,report_type,description,approximate_location,city,acknowledgements,created_at')
    .order('created_at', {ascending: false})
    .limit(40);
  if (error || !data) return [];
  return data.map((row) => ({
    id: row.id as string,
    reportType: row.report_type as ReportType,
    description: row.description as string,
    approximateLocation: row.approximate_location as string,
    city: (row.city as string) || '',
    acknowledgements: Number(row.acknowledgements ?? 0),
    createdAt: row.created_at as string,
  }));
}

export async function createSupabaseCommunityReport(
  userId: string,
  payload: {
    reportType: ReportType;
    description: string;
    approximateLocation: string;
    city: string;
  },
): Promise<CommunityReport> {
  if (!supabase) throw new Error('Supabase is not configured');
  const {data, error} = await supabase
    .from('community_reports')
    .insert({
      user_id: userId,
      report_type: payload.reportType,
      description: payload.description,
      approximate_location: payload.approximateLocation,
      city: payload.city,
    })
    .select('id,report_type,description,approximate_location,city,acknowledgements,created_at')
    .single();
  if (error || !data) throw error ?? new Error('Failed to publish report');
  return {
    id: data.id as string,
    reportType: data.report_type as ReportType,
    description: data.description as string,
    approximateLocation: data.approximate_location as string,
    city: (data.city as string) || '',
    acknowledgements: Number(data.acknowledgements ?? 0),
    createdAt: data.created_at as string,
  };
}

export async function acknowledgeSupabaseReport(reportId: string): Promise<number> {
  if (!supabase) return 0;
  const {data, error} = await supabase.rpc('acknowledge_community_report', {
    report_id: reportId,
  });
  if (error) throw error;
  return Number(data ?? 0);
}
