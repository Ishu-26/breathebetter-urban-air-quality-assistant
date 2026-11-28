import React, {createContext, useCallback, useContext, useEffect, useState} from 'react';
import {useOnlineStatus} from '@/src/hooks/useOnlineStatus';
import {fetchEnvironmentData, readCachedEnvironment} from '@/src/lib/openMeteo';
import {generateDailyPlan} from '@/src/lib/recommendationEngine';
import {
  acknowledgeSupabaseReport,
  createSupabaseCommunityReport,
  fetchSupabaseCommunityReports,
  fetchSupabaseDailyPlan,
  fetchSupabaseImpactLogs,
  fetchSupabaseProfile,
  insertSupabaseImpactLog,
  isSupabaseConfigured,
  saveSupabaseDailyPlan,
  supabase,
  upsertSupabaseProfile,
} from '@/src/lib/supabase';
import {
  AirQualitySnapshot,
  CommunityReport,
  DailyPlan,
  ImpactLog,
  ReportType,
  UserProfile,
  WeatherSnapshot,
} from '@/src/types';

const STORAGE_KEYS = {
  PROFILE: 'bb_profile_v1',
  AUTH_MODE: 'bb_auth_mode_v1',
  DAILY_PLAN: 'bb_daily_plan_v1',
  IMPACT_LOGS: 'bb_impact_logs_v1',
  COMMUNITY_REPORTS: 'bb_community_reports_v1',
};

export const DEFAULT_PROFILE: UserProfile = {
  id: 'guest-local',
  displayName: 'Guest User',
  city: 'New Delhi',
  latitude: 28.6139,
  longitude: 77.209,
  householdSize: 3,
  lifestyle: 'family',
  commuteMethod: 'public_transport',
  concerns: ['outdoor_pollution', 'indoor_dust'],
  language: 'en',
  aqiStandard: 'us_aqi',
  notifications: {
    highAqiAlert: true,
    ventilationWindow: true,
    dailyPlanReminder: false,
  },
  indoorSetup: {
    hasPurifier: false,
    budget: 'limited',
  },
  onboardingCompleted: false,
  updatedAt: new Date().toISOString(),
};

interface AuthState {
  mode: 'none' | 'guest' | 'authenticated';
  userId: string | null;
  email: string | null;
}

interface AppContextValue {
  auth: AuthState;
  profile: UserProfile;
  isOnline: boolean;
  supabaseEnabled: boolean;
  airQuality: AirQualitySnapshot | null;
  weather: WeatherSnapshot | null;
  envLoading: boolean;
  envError: string | null;
  dailyPlan: DailyPlan | null;
  impactLogs: ImpactLog[];
  communityReports: CommunityReport[];
  reportsLoading: boolean;
  startGuestMode: () => void;
  signInWithSupabase: (email: string, password: string) => Promise<string | null>;
  signUpWithSupabase: (
    email: string,
    password: string,
    displayName: string,
  ) => Promise<string | null>;
  logout: () => Promise<void>;
  updateProfile: (patch: Partial<UserProfile>) => Promise<void>;
  refreshEnvironment: (force?: boolean) => Promise<void>;
  regenerateDailyPlan: () => Promise<void>;
  togglePlanStep: (stepId: string) => Promise<void>;
  addImpactLog: (log: Omit<ImpactLog, 'id'>) => Promise<void>;
  addCommunityReport: (payload: {
    reportType: ReportType;
    description: string;
    approximateLocation: string;
  }) => Promise<string | null>;
  acknowledgeReport: (reportId: string) => Promise<void>;
  refreshCommunityReports: () => Promise<void>;
  clearLocalData: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

function safeReadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export const AppProvider: React.FC<{children: React.ReactNode}> = ({children}) => {
  const isOnline = useOnlineStatus();

  // In-memory Bearer token for built-in SQLite auth (never stored in localStorage/sessionStorage)
  const [authToken, setAuthToken] = useState<string | null>(null);

  const [auth, setAuth] = useState<AuthState>(() => {
    const savedMode = localStorage.getItem(STORAGE_KEYS.AUTH_MODE);
    return {
      mode: savedMode === 'guest' ? 'guest' : 'none',
      userId: null,
      email: null,
    };
  });

  const [profile, setProfile] = useState<UserProfile>(() =>
    safeReadJson<UserProfile>(STORAGE_KEYS.PROFILE, DEFAULT_PROFILE),
  );
  const [airQuality, setAirQuality] = useState<AirQualitySnapshot | null>(null);
  const [weather, setWeather] = useState<WeatherSnapshot | null>(null);
  const [envLoading, setEnvLoading] = useState(false);
  const [envError, setEnvError] = useState<string | null>(null);

  const [dailyPlan, setDailyPlan] = useState<DailyPlan | null>(() =>
    safeReadJson<DailyPlan | null>(STORAGE_KEYS.DAILY_PLAN, null),
  );
  const [impactLogs, setImpactLogs] = useState<ImpactLog[]>(() =>
    safeReadJson<ImpactLog[]>(STORAGE_KEYS.IMPACT_LOGS, []),
  );
  const [communityReports, setCommunityReports] = useState<CommunityReport[]>(() =>
    safeReadJson<CommunityReport[]>(STORAGE_KEYS.COMMUNITY_REPORTS, []),
  );
  const [reportsLoading, setReportsLoading] = useState(false);

  // Sync Supabase auth session if configured
  useEffect(() => {
    if (!supabase) return;

    supabase.auth
      .getSession()
      .then(async ({data}) => {
        const session = data.session;
        if (session?.user) {
          setAuth({
            mode: 'authenticated',
            userId: session.user.id,
            email: session.user.email ?? null,
          });
          const cloudProfile = await fetchSupabaseProfile(session.user.id);
          if (cloudProfile) {
            setProfile(cloudProfile);
            localStorage.setItem(STORAGE_KEYS.PROFILE, JSON.stringify(cloudProfile));
          }
          const today = new Date().toISOString().slice(0, 10);
          const cloudPlan = await fetchSupabaseDailyPlan(session.user.id, today);
          if (cloudPlan) {
            setDailyPlan(cloudPlan);
            localStorage.setItem(STORAGE_KEYS.DAILY_PLAN, JSON.stringify(cloudPlan));
          }
          const cloudLogs = await fetchSupabaseImpactLogs(session.user.id);
          if (cloudLogs.length > 0) {
            setImpactLogs(cloudLogs);
            localStorage.setItem(STORAGE_KEYS.IMPACT_LOGS, JSON.stringify(cloudLogs));
          }
        }
      })
      .catch(() => {
        // Ignore session bootstrap errors
      });

    const {data: listener} = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        setAuth({
          mode: 'authenticated',
          userId: session.user.id,
          email: session.user.email ?? null,
        });
      }
    });

    return () => {
      listener.subscription.unsubscribe();
    };
  }, []);

  const refreshEnvironment = useCallback(
    async (force = false) => {
      const {latitude, longitude} = profile;
      if (!isOnline) {
        const cached = readCachedEnvironment(latitude, longitude);
        if (cached) {
          setAirQuality({...cached.airQuality, isCached: true});
          setWeather({...cached.weather, isCached: true});
          setEnvError(
            'You are currently offline. Displaying your last saved environmental reading instead of live data.',
          );
        } else {
          setAirQuality(null);
          setWeather(null);
          setEnvError('You are offline and no saved readings exist for this location yet.');
        }
        return;
      }

      setEnvLoading(true);
      setEnvError(null);
      try {
        const data = await fetchEnvironmentData(latitude, longitude, {forceRefresh: force});
        setAirQuality(data.airQuality);
        setWeather(data.weather);
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : 'Unable to fetch Open-Meteo environmental data.';
        const cached = readCachedEnvironment(latitude, longitude);
        if (cached) {
          setAirQuality({...cached.airQuality, isCached: true});
          setWeather({...cached.weather, isCached: true});
          setEnvError(`Live update failed (${msg}). Showing cached reading from earlier.`);
        } else {
          setAirQuality(null);
          setWeather(null);
          setEnvError(`Unable to load air quality data (${msg}). Please retry.`);
        }
      } finally {
        setEnvLoading(false);
      }
    },
    [profile.latitude, profile.longitude, isOnline],
  );

  useEffect(() => {
    if (auth.mode !== 'none' && profile.onboardingCompleted) {
      refreshEnvironment(false);
    }
  }, [auth.mode, profile.onboardingCompleted, profile.latitude, profile.longitude, refreshEnvironment]);

  const refreshCommunityReports = useCallback(async () => {
    if (!isOnline) return;
    setReportsLoading(true);
    try {
      if (supabase && isSupabaseConfigured) {
        const remote = await fetchSupabaseCommunityReports();
        setCommunityReports(remote);
        localStorage.setItem(STORAGE_KEYS.COMMUNITY_REPORTS, JSON.stringify(remote));
      } else {
        const res = await fetch('/api/community-reports');
        const text = await res.text();
        if (res.ok && !text.trimStart().startsWith('<')) {
          const payload = JSON.parse(text) as {reports?: CommunityReport[]};
          if (Array.isArray(payload.reports)) {
            setCommunityReports(payload.reports);
            localStorage.setItem(STORAGE_KEYS.COMMUNITY_REPORTS, JSON.stringify(payload.reports));
          }
        }
      }
    } catch {
      // Keep cached reports on transient error
    } finally {
      setReportsLoading(false);
    }
  }, [isOnline]);

  useEffect(() => {
    if (auth.mode !== 'none' && isOnline) {
      refreshCommunityReports();
    }
  }, [auth.mode, isOnline, refreshCommunityReports]);

  const startGuestMode = () => {
    setAuthToken(null);
    localStorage.setItem(STORAGE_KEYS.AUTH_MODE, 'guest');
    setAuth({mode: 'guest', userId: 'guest-local', email: null});
  };

  const cleanEmailInput = (raw: string) =>
    raw.replace(/[\u200B-\u200D\uFEFF]/g, '').trim().toLowerCase();

  const loginWithLocalDb = async (
    email: string,
    password: string,
  ): Promise<{ok: boolean; error: string | null}> => {
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({email, password}),
      });
      const text = await res.text();
      if (text.trimStart().startsWith('<')) {
        return {ok: false, error: 'Authentication server endpoint is unavailable in this preview.'};
      }
      const payload = JSON.parse(text) as {
        error?: string;
        token?: string;
        user?: {id: string; email: string; displayName: string};
        profile?: UserProfile | null;
        dailyPlan?: DailyPlan | null;
        impactLogs?: ImpactLog[];
      };
      if (!res.ok || !payload.token || !payload.user) {
        return {ok: false, error: payload.error ?? 'Invalid email or password.'};
      }
      localStorage.removeItem(STORAGE_KEYS.AUTH_MODE);
      setAuthToken(payload.token);
      setAuth({mode: 'authenticated', userId: payload.user.id, email: payload.user.email});
      if (payload.profile) {
        setProfile(payload.profile);
        localStorage.setItem(STORAGE_KEYS.PROFILE, JSON.stringify(payload.profile));
      }
      if (payload.dailyPlan) {
        setDailyPlan(payload.dailyPlan);
        localStorage.setItem(STORAGE_KEYS.DAILY_PLAN, JSON.stringify(payload.dailyPlan));
      }
      if (Array.isArray(payload.impactLogs)) {
        setImpactLogs(payload.impactLogs);
        localStorage.setItem(STORAGE_KEYS.IMPACT_LOGS, JSON.stringify(payload.impactLogs));
      }
      return {ok: true, error: null};
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Unable to reach authentication server.',
      };
    }
  };

  const signUpWithLocalDb = async (
    email: string,
    password: string,
    displayName: string,
  ): Promise<string | null> => {
    try {
      const res = await fetch('/api/auth/signup', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({email, password, displayName}),
      });
      const text = await res.text();
      if (text.trimStart().startsWith('<')) {
        return 'Authentication server endpoint is unavailable in this preview.';
      }
      const payload = JSON.parse(text) as {
        error?: string;
        token?: string;
        user?: {id: string; email: string; displayName: string};
        profile?: UserProfile | null;
      };
      if (!res.ok || !payload.token || !payload.user) {
        return payload.error ?? 'Unable to create account.';
      }
      localStorage.removeItem(STORAGE_KEYS.AUTH_MODE);
      setAuthToken(payload.token);
      setAuth({mode: 'authenticated', userId: payload.user.id, email: payload.user.email});
      if (payload.profile) {
        setProfile(payload.profile);
        localStorage.setItem(STORAGE_KEYS.PROFILE, JSON.stringify(payload.profile));
      }
      return null;
    } catch (err) {
      return err instanceof Error ? err.message : 'Unable to reach authentication server.';
    }
  };

  const signInWithSupabase = async (email: string, password: string): Promise<string | null> => {
    const cleanEmail = cleanEmailInput(email);
    if (supabase) {
      try {
        const {data, error} = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password,
        });
        if (!error && data.user) {
          setAuthToken(null);
          localStorage.removeItem(STORAGE_KEYS.AUTH_MODE);
          setAuth({mode: 'authenticated', userId: data.user.id, email: data.user.email ?? null});
          const cloudProfile = await fetchSupabaseProfile(data.user.id);
          if (cloudProfile) {
            setProfile(cloudProfile);
            localStorage.setItem(STORAGE_KEYS.PROFILE, JSON.stringify(cloudProfile));
          }
          return null;
        }
        // If user was stored in built-in SQLite DB (e.g., Supabase email bounce block), verify there
        const localAttempt = await loginWithLocalDb(cleanEmail, password);
        if (localAttempt.ok) {
          return null;
        }
        if (error) {
          if (error.message.toLowerCase().includes('invalid path')) {
            return 'Invalid Supabase URL configuration. Ensure VITE_SUPABASE_URL is set to https://<project-ref>.supabase.co.';
          }
          return error.message;
        }
        return localAttempt.error ?? 'Invalid email or password.';
      } catch (err) {
        const localAttempt = await loginWithLocalDb(cleanEmail, password);
        if (localAttempt.ok) return null;
        return err instanceof Error ? err.message : 'Unable to sign in.';
      }
    }

    const localAttempt = await loginWithLocalDb(cleanEmail, password);
    return localAttempt.error;
  };

  const signUpWithSupabase = async (
    email: string,
    password: string,
    displayName: string,
  ): Promise<string | null> => {
    const cleanEmail = cleanEmailInput(email);
    if (supabase) {
      try {
        const {data, error} = await supabase.auth.signUp({
          email: cleanEmail,
          password,
          options: {data: {display_name: displayName}},
        });
        if (error) {
          const msgLower = error.message.toLowerCase();
          if (msgLower.includes('invalid path')) {
            return 'Invalid Supabase URL configuration. Ensure VITE_SUPABASE_URL is set to https://<project-ref>.supabase.co.';
          }
          // Supabase's shared SMTP rejects unverified/bounced demo emails with "Email address ... is invalid"
          // or rate-limit errors. Store securely in the built-in SQLite DB instead when that happens.
          if (
            (msgLower.includes('email') && msgLower.includes('invalid')) ||
            msgLower.includes('rate limit')
          ) {
            return await signUpWithLocalDb(cleanEmail, password, displayName);
          }
          return error.message;
        }
        if (data.user) {
          setAuthToken(null);
          localStorage.removeItem(STORAGE_KEYS.AUTH_MODE);
          setAuth({mode: 'authenticated', userId: data.user.id, email: data.user.email ?? null});
          const nextProfile: UserProfile = {
            ...profile,
            id: data.user.id,
            displayName: displayName.trim() || cleanEmail.split('@')[0],
          };
          setProfile(nextProfile);
          localStorage.setItem(STORAGE_KEYS.PROFILE, JSON.stringify(nextProfile));
          if (data.session) {
            try {
              await upsertSupabaseProfile(nextProfile, cleanEmail);
            } catch {
              // Profile will sync again on onboarding completion
            }
          }
        }
        return null;
      } catch (err) {
        return err instanceof Error ? err.message : 'Unable to create Supabase account.';
      }
    }

    return await signUpWithLocalDb(cleanEmail, password, displayName);
  };

  const logout = async () => {
    if (supabase && auth.mode === 'authenticated' && !authToken) {
      await supabase.auth.signOut();
    }
    setAuthToken(null);
    localStorage.removeItem(STORAGE_KEYS.AUTH_MODE);
    setAuth({mode: 'none', userId: null, email: null});
  };

  const updateProfile = async (patch: Partial<UserProfile>) => {
    const next: UserProfile = {
      ...profile,
      ...patch,
      id: auth.userId ?? profile.id,
      updatedAt: new Date().toISOString(),
    };
    setProfile(next);
    localStorage.setItem(STORAGE_KEYS.PROFILE, JSON.stringify(next));
    if (auth.mode === 'authenticated' && authToken) {
      try {
        await fetch('/api/user/profile', {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`,
          },
          body: JSON.stringify(next),
        });
      } catch {
        // Local copy remains saved
      }
    } else if (supabase && auth.mode === 'authenticated' && auth.userId) {
      try {
        await upsertSupabaseProfile({...next, id: auth.userId}, auth.email);
      } catch {
        // Local copy remains saved even if cloud sync fails
      }
    }
  };

  const regenerateDailyPlan = async () => {
    const newPlan = generateDailyPlan({profile, airQuality, weather});
    setDailyPlan(newPlan);
    localStorage.setItem(STORAGE_KEYS.DAILY_PLAN, JSON.stringify(newPlan));
    if (auth.mode === 'authenticated' && authToken) {
      try {
        await fetch('/api/user/daily-plan', {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`,
          },
          body: JSON.stringify(newPlan),
        });
      } catch {
        // Ignore sync error
      }
    } else if (supabase && auth.mode === 'authenticated' && auth.userId) {
      try {
        await saveSupabaseDailyPlan(auth.userId, newPlan);
      } catch {
        // Ignore cloud sync error while keeping local plan
      }
    }
  };

  const togglePlanStep = async (stepId: string) => {
    if (!dailyPlan) return;
    const exists = dailyPlan.completedIds.includes(stepId);
    const updatedCompleted = exists
      ? dailyPlan.completedIds.filter((id) => id !== stepId)
      : [...dailyPlan.completedIds, stepId];
    const updatedPlan: DailyPlan = {...dailyPlan, completedIds: updatedCompleted};
    setDailyPlan(updatedPlan);
    localStorage.setItem(STORAGE_KEYS.DAILY_PLAN, JSON.stringify(updatedPlan));
    if (auth.mode === 'authenticated' && authToken) {
      try {
        await fetch('/api/user/daily-plan', {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`,
          },
          body: JSON.stringify(updatedPlan),
        });
      } catch {
        // Ignore sync error
      }
    } else if (supabase && auth.mode === 'authenticated' && auth.userId) {
      try {
        await saveSupabaseDailyPlan(auth.userId, updatedPlan);
      } catch {
        // Ignore sync error
      }
    }
  };

  const addImpactLog = async (log: Omit<ImpactLog, 'id'>) => {
    const localEntry: ImpactLog = {
      ...log,
      id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    };
    let finalEntry = localEntry;
    if (auth.mode === 'authenticated' && authToken && isOnline) {
      try {
        const res = await fetch('/api/user/impact-logs', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`,
          },
          body: JSON.stringify(log),
        });
        if (res.ok) {
          const data = (await res.json()) as {log?: ImpactLog};
          if (data.log) finalEntry = data.log;
        }
      } catch {
        // Fallback to local entry
      }
    } else if (supabase && auth.mode === 'authenticated' && auth.userId && isOnline) {
      try {
        const cloud = await insertSupabaseImpactLog(auth.userId, log);
        if (cloud) finalEntry = cloud;
      } catch {
        // Fallback to local entry
      }
    }
    const next = [finalEntry, ...impactLogs];
    setImpactLogs(next);
    localStorage.setItem(STORAGE_KEYS.IMPACT_LOGS, JSON.stringify(next));
  };

  const addCommunityReport = async (payload: {
    reportType: ReportType;
    description: string;
    approximateLocation: string;
  }): Promise<string | null> => {
    const cleanDesc = payload.description.trim().slice(0, 500);
    const cleanLoc = payload.approximateLocation.trim().slice(0, 120);
    if (cleanDesc.length < 5 || cleanLoc.length < 2) {
      return 'Please enter a valid description (5+ characters) and approximate area.';
    }

    if (auth.mode === 'authenticated' && authToken && isOnline) {
      try {
        const res = await fetch('/api/community-reports', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${authToken}`,
          },
          body: JSON.stringify({
            reportType: payload.reportType,
            description: cleanDesc,
            approximateLocation: cleanLoc,
            city: profile.city,
          }),
        });
        if (res.ok) {
          const data = (await res.json()) as {report?: CommunityReport};
          if (data.report) {
            const next = [data.report, ...communityReports];
            setCommunityReports(next);
            localStorage.setItem(STORAGE_KEYS.COMMUNITY_REPORTS, JSON.stringify(next));
            return null;
          }
        }
      } catch {
        // Fall through to local guest entry
      }
    } else if (supabase && auth.mode === 'authenticated' && auth.userId && isOnline) {
      try {
        const created = await createSupabaseCommunityReport(auth.userId, {
          reportType: payload.reportType,
          description: cleanDesc,
          approximateLocation: cleanLoc,
          city: profile.city,
        });
        const next = [created, ...communityReports];
        setCommunityReports(next);
        localStorage.setItem(STORAGE_KEYS.COMMUNITY_REPORTS, JSON.stringify(next));
        return null;
      } catch (err) {
        return err instanceof Error ? err.message : 'Unable to save report to Supabase.';
      }
    }

    // Local-only guest report
    const localReport: CommunityReport = {
      id: `local-rep-${Date.now()}`,
      reportType: payload.reportType,
      description: cleanDesc,
      approximateLocation: cleanLoc,
      city: profile.city,
      acknowledgements: 0,
      createdAt: new Date().toISOString(),
      isLocalOnly: true,
    };
    const next = [localReport, ...communityReports];
    setCommunityReports(next);
    localStorage.setItem(STORAGE_KEYS.COMMUNITY_REPORTS, JSON.stringify(next));
    return null;
  };

  const acknowledgeReport = async (reportId: string) => {
    setCommunityReports((prev) => {
      const updated = prev.map((r) =>
        r.id === reportId ? {...r, acknowledgements: r.acknowledgements + 1} : r,
      );
      localStorage.setItem(STORAGE_KEYS.COMMUNITY_REPORTS, JSON.stringify(updated));
      return updated;
    });

    if (supabase && !reportId.startsWith('local-rep-') && isOnline) {
      try {
        const newCount = await acknowledgeSupabaseReport(reportId);
        setCommunityReports((prev) =>
          prev.map((r) => (r.id === reportId ? {...r, acknowledgements: newCount} : r)),
        );
      } catch {
        // Optimistic count remains locally
      }
    } else if (!supabase && !reportId.startsWith('local-rep-') && isOnline) {
      try {
        const res = await fetch(`/api/community-reports/${encodeURIComponent(reportId)}/acknowledge`, {
          method: 'POST',
        });
        if (res.ok) {
          const data = (await res.json()) as {acknowledgements?: number};
          if (typeof data.acknowledgements === 'number') {
            setCommunityReports((prev) =>
              prev.map((r) =>
                r.id === reportId ? {...r, acknowledgements: data.acknowledgements!} : r,
              ),
            );
          }
        }
      } catch {
        // Optimistic count remains locally
      }
    }
  };

  const clearLocalData = () => {
    Object.values(STORAGE_KEYS).forEach((k) => localStorage.removeItem(k));
    Object.keys(localStorage)
      .filter((k) => k.startsWith('bb_env_cache_v1_'))
      .forEach((k) => localStorage.removeItem(k));
    setProfile(DEFAULT_PROFILE);
    setDailyPlan(null);
    setImpactLogs([]);
    setCommunityReports([]);
    setAirQuality(null);
    setWeather(null);
    setAuthToken(null);
    setAuth({mode: 'none', userId: null, email: null});
  };

  return (
    <AppContext.Provider
      value={{
        auth,
        profile,
        isOnline,
        supabaseEnabled: isSupabaseConfigured,
        airQuality,
        weather,
        envLoading,
        envError,
        dailyPlan,
        impactLogs,
        communityReports,
        reportsLoading,
        startGuestMode,
        signInWithSupabase,
        signUpWithSupabase,
        logout,
        updateProfile,
        refreshEnvironment,
        regenerateDailyPlan,
        togglePlanStep,
        addImpactLog,
        addCommunityReport,
        acknowledgeReport,
        refreshCommunityReports,
        clearLocalData,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) {
    throw new Error('useApp must be used inside AppProvider');
  }
  return ctx;
}
