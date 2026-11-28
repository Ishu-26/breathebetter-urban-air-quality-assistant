import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {DatabaseSync} from 'node:sqlite';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_PATH = path.join(DATA_DIR, 'breathebetter.db');

fs.mkdirSync(DATA_DIR, {recursive: true});

const db = new DatabaseSync(DB_PATH, {enableForeignKeyConstraints: true});
db.exec('PRAGMA journal_mode = WAL;');

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email TEXT UNIQUE NOT NULL,
    display_name TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS profiles (
    user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    display_name TEXT NOT NULL,
    city TEXT NOT NULL DEFAULT 'New Delhi',
    latitude REAL NOT NULL DEFAULT 28.6139,
    longitude REAL NOT NULL DEFAULT 77.2090,
    household_size INTEGER NOT NULL DEFAULT 3,
    lifestyle TEXT NOT NULL DEFAULT 'family',
    commute_method TEXT NOT NULL DEFAULT 'public_transport',
    preferences_json TEXT NOT NULL,
    onboarding_completed INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS daily_plans (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    plan_date TEXT NOT NULL,
    plan_data_json TEXT NOT NULL,
    completed_actions_json TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    UNIQUE (user_id, plan_date)
  );

  CREATE TABLE IF NOT EXISTS impact_logs (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    action_type TEXT NOT NULL,
    distance_km REAL NOT NULL,
    estimated_impact_json TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS community_reports (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    report_type TEXT NOT NULL,
    description TEXT NOT NULL,
    approximate_location TEXT NOT NULL,
    city TEXT NOT NULL,
    acknowledgements INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  );
`);

const SESSION_SECRET = process.env.SESSION_SECRET?.trim() || crypto.randomBytes(32).toString('hex');
const TOKEN_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64, {N: 16384, r: 8, p: 1}).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, hexHash] = parts;
  if (!salt || !hexHash) return false;
  try {
    const expected = Buffer.from(hexHash, 'hex');
    const derived = crypto.scryptSync(password, salt, 64, {N: 16384, r: 8, p: 1});
    if (expected.length !== derived.length) return false;
    return crypto.timingSafeEqual(expected, derived);
  } catch {
    return false;
  }
}

export function signSessionToken(user: {id: string; email: string}): string {
  const payload = Buffer.from(
    JSON.stringify({
      sub: user.id,
      email: user.email,
      exp: Date.now() + TOKEN_TTL_MS,
    }),
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

export function verifySessionToken(token: string): {id: string; email: string; displayName: string} | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payloadB64, sigB64] = parts;
  if (!payloadB64 || !sigB64) return null;
  try {
    const expectedSig = crypto
      .createHmac('sha256', SESSION_SECRET)
      .update(payloadB64)
      .digest('base64url');
    const sigBuf = Buffer.from(sigB64);
    const expBuf = Buffer.from(expectedSig);
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return null;
    }
    const parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as {
      sub?: string;
      email?: string;
      exp?: number;
    };
    if (!parsed.sub || !parsed.exp || Date.now() > parsed.exp) {
      return null;
    }
    const row = db
      .prepare('SELECT id, email, display_name FROM users WHERE id = ?')
      .get(parsed.sub) as {id: string; email: string; display_name: string} | undefined;
    if (!row) return null;
    return {id: row.id, email: row.email, displayName: row.display_name};
  } catch {
    return null;
  }
}

export interface DbUserRecord {
  id: string;
  email: string;
  displayName: string;
  passwordHash: string;
}

export interface DbProfilePayload {
  id: string;
  displayName: string;
  city: string;
  latitude: number;
  longitude: number;
  householdSize: number;
  lifestyle: string;
  commuteMethod: string;
  concerns: string[];
  language: 'en' | 'hi';
  aqiStandard: 'us_aqi' | 'indian_naqi';
  notifications: {
    highAqiAlert: boolean;
    ventilationWindow: boolean;
    dailyPlanReminder: boolean;
  };
  indoorSetup: {
    hasPurifier: boolean;
    budget: 'free' | 'limited' | 'flexible';
  };
  onboardingCompleted: boolean;
  updatedAt: string;
}

export function findUserByEmail(email: string): DbUserRecord | null {
  const row = db
    .prepare('SELECT id, email, display_name, password_hash FROM users WHERE email = ?')
    .get(email.trim().toLowerCase()) as
    | {id: string; email: string; display_name: string; password_hash: string}
    | undefined;
  if (!row) return null;
  return {
    id: row.id,
    email: row.email,
    displayName: row.display_name,
    passwordHash: row.password_hash,
  };
}

export function createUserAccount(params: {
  email: string;
  password: string;
  displayName: string;
}): {id: string; email: string; displayName: string} {
  const normalizedEmail = params.email.trim().toLowerCase();
  const cleanName = params.displayName.trim().slice(0, 80) || normalizedEmail.split('@')[0];
  const now = new Date().toISOString();
  const id = crypto.randomUUID();
  const passwordHash = hashPassword(params.password);

  db.prepare(
    'INSERT INTO users (id, email, display_name, password_hash, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
  ).run(id, normalizedEmail, cleanName, passwordHash, now, now);

  const defaultPrefs = JSON.stringify({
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
  });

  db.prepare(
    `INSERT INTO profiles (
      user_id, display_name, city, latitude, longitude, household_size,
      lifestyle, commute_method, preferences_json, onboarding_completed, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    id,
    cleanName,
    'New Delhi',
    28.6139,
    77.209,
    3,
    'family',
    'public_transport',
    defaultPrefs,
    0,
    now,
  );

  return {id, email: normalizedEmail, displayName: cleanName};
}

export function getUserProfile(userId: string): DbProfilePayload | null {
  const row = db
    .prepare('SELECT * FROM profiles WHERE user_id = ?')
    .get(userId) as
    | {
        user_id: string;
        display_name: string;
        city: string;
        latitude: number;
        longitude: number;
        household_size: number;
        lifestyle: string;
        commute_method: string;
        preferences_json: string;
        onboarding_completed: number;
        updated_at: string;
      }
    | undefined;
  if (!row) return null;

  let prefs: Record<string, unknown> = {};
  try {
    prefs = JSON.parse(row.preferences_json) as Record<string, unknown>;
  } catch {
    prefs = {};
  }

  return {
    id: row.user_id,
    displayName: row.display_name,
    city: row.city,
    latitude: row.latitude,
    longitude: row.longitude,
    householdSize: row.household_size,
    lifestyle: row.lifestyle,
    commuteMethod: row.commute_method,
    concerns: Array.isArray(prefs.concerns)
      ? (prefs.concerns as string[])
      : ['outdoor_pollution', 'indoor_dust'],
    language: prefs.language === 'hi' ? 'hi' : 'en',
    aqiStandard: prefs.aqiStandard === 'indian_naqi' ? 'indian_naqi' : 'us_aqi',
    notifications: (prefs.notifications as DbProfilePayload['notifications']) ?? {
      highAqiAlert: true,
      ventilationWindow: true,
      dailyPlanReminder: false,
    },
    indoorSetup: (prefs.indoorSetup as DbProfilePayload['indoorSetup']) ?? {
      hasPurifier: false,
      budget: 'limited',
    },
    onboardingCompleted: Boolean(row.onboarding_completed),
    updatedAt: row.updated_at,
  };
}

export function upsertUserProfile(userId: string, profile: Partial<DbProfilePayload>): DbProfilePayload | null {
  const existing = getUserProfile(userId);
  if (!existing) return null;

  const definedPatch = Object.fromEntries(
    Object.entries(profile).filter(([, v]) => v !== undefined),
  ) as Partial<DbProfilePayload>;

  const merged: DbProfilePayload = {
    ...existing,
    ...definedPatch,
    id: userId,
    updatedAt: new Date().toISOString(),
  };

  const prefsJson = JSON.stringify({
    concerns: merged.concerns,
    language: merged.language,
    aqiStandard: merged.aqiStandard,
    notifications: merged.notifications,
    indoorSetup: merged.indoorSetup,
  });

  db.prepare(
    `UPDATE profiles
     SET display_name = ?, city = ?, latitude = ?, longitude = ?, household_size = ?,
         lifestyle = ?, commute_method = ?, preferences_json = ?, onboarding_completed = ?, updated_at = ?
     WHERE user_id = ?`,
  ).run(
    merged.displayName,
    merged.city,
    merged.latitude,
    merged.longitude,
    merged.householdSize,
    merged.lifestyle,
    merged.commuteMethod,
    prefsJson,
    merged.onboardingCompleted ? 1 : 0,
    merged.updatedAt,
    userId,
  );

  return merged;
}

export function getUserDailyPlan(userId: string, planDate: string) {
  const row = db
    .prepare('SELECT * FROM daily_plans WHERE user_id = ? AND plan_date = ?')
    .get(userId, planDate) as
    | {
        plan_date: string;
        plan_data_json: string;
        completed_actions_json: string;
      }
    | undefined;
  if (!row) return null;
  const planData = JSON.parse(row.plan_data_json) as Record<string, unknown>;
  const completedIds = JSON.parse(row.completed_actions_json) as string[];
  return {
    date: row.plan_date,
    ...planData,
    completedIds,
  };
}

export function saveUserDailyPlan(
  userId: string,
  plan: {
    date: string;
    city: string;
    aqiAtGeneration: number | null;
    aqiStandardLabel: string;
    steps: unknown[];
    completedIds: string[];
    generatedAt: string;
  },
) {
  const now = new Date().toISOString();
  const planDataJson = JSON.stringify({
    city: plan.city,
    aqiAtGeneration: plan.aqiAtGeneration,
    aqiStandardLabel: plan.aqiStandardLabel,
    steps: plan.steps,
    generatedAt: plan.generatedAt,
  });
  const completedJson = JSON.stringify(plan.completedIds ?? []);

  db.prepare(
    `INSERT INTO daily_plans (id, user_id, plan_date, plan_data_json, completed_actions_json, updated_at)
     VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(user_id, plan_date) DO UPDATE SET
       plan_data_json = excluded.plan_data_json,
       completed_actions_json = excluded.completed_actions_json,
       updated_at = excluded.updated_at`,
  ).run(crypto.randomUUID(), userId, plan.date, planDataJson, completedJson, now);
}

export function listUserImpactLogs(userId: string) {
  const rows = db
    .prepare(
      'SELECT id, action_type, distance_km, estimated_impact_json, created_at FROM impact_logs WHERE user_id = ? ORDER BY created_at DESC LIMIT 100',
    )
    .all(userId) as Array<{
    id: string;
    action_type: string;
    distance_km: number;
    estimated_impact_json: string;
    created_at: string;
  }>;

  return rows.map((row) => {
    const est = JSON.parse(row.estimated_impact_json) as Record<string, unknown>;
    return {
      id: row.id,
      actionType: row.action_type,
      distanceKm: row.distance_km,
      estimatedCo2Kg: typeof est.estimatedCo2Kg === 'number' ? est.estimatedCo2Kg : null,
      estimatedPmGrams: typeof est.estimatedPmGrams === 'number' ? est.estimatedPmGrams : null,
      notes: typeof est.notes === 'string' ? est.notes : undefined,
      createdAt: row.created_at,
    };
  });
}

export function insertUserImpactLog(
  userId: string,
  log: {
    actionType: string;
    distanceKm: number;
    estimatedCo2Kg: number | null;
    estimatedPmGrams: number | null;
    notes?: string;
    createdAt: string;
  },
) {
  const id = crypto.randomUUID();
  const estJson = JSON.stringify({
    estimatedCo2Kg: log.estimatedCo2Kg,
    estimatedPmGrams: log.estimatedPmGrams,
    notes: log.notes,
  });
  db.prepare(
    'INSERT INTO impact_logs (id, user_id, action_type, distance_km, estimated_impact_json, created_at) VALUES (?, ?, ?, ?, ?, ?)',
  ).run(id, userId, log.actionType, log.distanceKm, estJson, log.createdAt);
  return {id, ...log};
}

export function listCommunityReports() {
  const rows = db
    .prepare(
      'SELECT id, report_type, description, approximate_location, city, acknowledgements, created_at FROM community_reports ORDER BY created_at DESC LIMIT 40',
    )
    .all() as Array<{
    id: string;
    report_type: string;
    description: string;
    approximate_location: string;
    city: string;
    acknowledgements: number;
    created_at: string;
  }>;

  return rows.map((r) => ({
    id: r.id,
    reportType: r.report_type,
    description: r.description,
    approximateLocation: r.approximate_location,
    city: r.city,
    acknowledgements: r.acknowledgements,
    createdAt: r.created_at,
  }));
}

export function insertCommunityReport(
  userId: string,
  payload: {
    reportType: string;
    description: string;
    approximateLocation: string;
    city: string;
  },
) {
  const id = crypto.randomUUID();
  const createdAt = new Date().toISOString();
  db.prepare(
    'INSERT INTO community_reports (id, user_id, report_type, description, approximate_location, city, acknowledgements, created_at) VALUES (?, ?, ?, ?, ?, ?, 0, ?)',
  ).run(
    id,
    userId,
    payload.reportType,
    payload.description,
    payload.approximateLocation,
    payload.city,
    createdAt,
  );
  return {
    id,
    reportType: payload.reportType,
    description: payload.description,
    approximateLocation: payload.approximateLocation,
    city: payload.city,
    acknowledgements: 0,
    createdAt,
  };
}

export function incrementCommunityReportAck(reportId: string): number {
  db.prepare(
    'UPDATE community_reports SET acknowledgements = acknowledgements + 1 WHERE id = ?',
  ).run(reportId);
  const row = db
    .prepare('SELECT acknowledgements FROM community_reports WHERE id = ?')
    .get(reportId) as {acknowledgements: number} | undefined;
  return row?.acknowledgements ?? 0;
}
