export type Lifestyle =
  | 'student'
  | 'working_professional'
  | 'family'
  | 'senior_citizen'
  | 'other';

export type CommuteMethod =
  | 'walking'
  | 'cycling'
  | 'public_transport'
  | 'two_wheeler'
  | 'car'
  | 'work_from_home';

export type Concern =
  | 'outdoor_pollution'
  | 'indoor_dust'
  | 'smoke'
  | 'allergies'
  | 'general_awareness';

export type Language = 'en' | 'hi';

export type AqiStandard = 'us_aqi' | 'indian_naqi';

export type CostTier = 'free' | 'low_cost' | 'optional_purchase';
export type PriorityLevel = 'high' | 'medium' | 'low';

export interface NotificationPreferences {
  highAqiAlert: boolean;
  ventilationWindow: boolean;
  dailyPlanReminder: boolean;
}

export interface IndoorSetup {
  hasPurifier: boolean;
  budget: 'free' | 'limited' | 'flexible';
}

export interface UserProfile {
  id: string;
  displayName: string;
  city: string;
  latitude: number;
  longitude: number;
  householdSize: number;
  lifestyle: Lifestyle;
  commuteMethod: CommuteMethod;
  concerns: Concern[];
  language: Language;
  aqiStandard: AqiStandard;
  notifications: NotificationPreferences;
  indoorSetup: IndoorSetup;
  onboardingCompleted: boolean;
  updatedAt: string;
}

export interface CitySearchResult {
  id: number;
  name: string;
  country: string;
  admin1?: string;
  latitude: number;
  longitude: number;
}

export interface HourlyAirPoint {
  time: string;
  hourLabel: string;
  usAqi: number | null;
  pm25: number | null;
  pm10: number | null;
  no2: number | null;
  ozone: number | null;
}

export interface IndianNaqiResult {
  value: number;
  category: string;
  dominantPollutant: string;
  pollutantsUsed: string[];
}

export interface AirQualitySnapshot {
  usAqi: number | null;
  europeanAqi: number | null;
  indianNaqi: IndianNaqiResult | null;
  pm25: number | null;
  pm10: number | null;
  no2: number | null;
  ozone: number | null;
  so2: number | null;
  co: number | null;
  hourly: HourlyAirPoint[];
  fetchedAt: string;
  source: string;
  isCached: boolean;
}

export interface WeatherSnapshot {
  temperature: number | null;
  apparentTemperature: number | null;
  humidity: number | null;
  windSpeed: number | null;
  weatherCode: number | null;
  conditionLabel: string;
  fetchedAt: string;
  source: string;
  isCached: boolean;
}

export interface PollutionAlert {
  id: string;
  severity: 'info' | 'warning' | 'danger';
  title: string;
  message: string;
}

export interface RoutineStep {
  id: string;
  period: 'Morning' | 'Commute' | 'Afternoon' | 'Indoor Air' | 'Evening';
  action: string;
  reason: string;
  impact: string;
  cost: CostTier;
  priority: PriorityLevel;
}

export interface DailyPlan {
  date: string;
  city: string;
  aqiAtGeneration: number | null;
  aqiStandardLabel: string;
  steps: RoutineStep[];
  completedIds: string[];
  generatedAt: string;
}

export type ImpactActionType =
  | 'public_transport'
  | 'carpool'
  | 'walk_cycle'
  | 'no_idling'
  | 'reduce_indoor_smoke';

export interface ImpactLog {
  id: string;
  actionType: ImpactActionType;
  distanceKm: number;
  estimatedCo2Kg: number | null;
  estimatedPmGrams: number | null;
  notes?: string;
  createdAt: string;
}

export type ReportType =
  | 'smoke'
  | 'dust'
  | 'vehicle_exhaust'
  | 'waste_burning'
  | 'industrial_odor'
  | 'clean_air';

export interface CommunityReport {
  id: string;
  reportType: ReportType;
  description: string;
  approximateLocation: string;
  city: string;
  acknowledgements: number;
  createdAt: string;
  isLocalOnly?: boolean;
}

export type ChatMode = 'standard' | 'fast';

export interface GroundingSource {
  title: string;
  uri: string;
}

export interface AssistantStructuredResponse {
  directAnswer: string;
  recommendations: string[];
  reasons: string[];
  expectedImpact: string;
  exposureVsEmissionNote: string;
  dataLimitations: string;
  source: 'local-engine' | 'gemini-enhanced';
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  modelUsed?: string;
  groundingSources?: GroundingSource[];
  searchNotice?: string;
  structured?: AssistantStructuredResponse;
  createdAt: string;
}

