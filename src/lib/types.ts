import { z } from "zod";

export const USER_ROLES = ["resident", "caregiver", "clinician"] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const ACTIVITY_CATEGORIES = [
  "wake_up",
  "sleep_rest",
  "kitchen_activity",
  "meal_preparation",
  "refrigerator_interaction",
  "bathroom_visit",
  "room_transition",
  "daily_movement",
  "medication_routine",
  "inactivity_alert",
] as const;
export type ActivityCategory = (typeof ACTIVITY_CATEGORIES)[number];

export const DEVICE_TYPES = [
  "touch_sensor",
  "ir_sensor",
  "ultrasonic_sensor",
  "fall_detector",
  "pir_motion",
  "door_contact",
  "fridge_contact",
  "smart_plug",
  "bed_pressure",
  "lidar_room",
  "uwb_radar",
  "floor_vibration",
  "medication_dispenser",
] as const;
export type DeviceType = (typeof DEVICE_TYPES)[number];

export const DATA_PROVENANCE = [
  "simulated",
  "manual_entry",
  "consented_integration",
] as const;
export type DataProvenance = (typeof DATA_PROVENANCE)[number];

export const CONSENT_SCOPES = [
  "routine_monitoring",
  "anomaly_analysis",
  "lotar_trends",
  "caregiver_alerts",
  "clinician_sharing",
  "medication_log",
  "synthetic_simulation",
] as const;
export type ConsentScope = (typeof CONSENT_SCOPES)[number];

export const SCENARIO_IDS = [
  "normal_routine",
  "delayed_routine",
  "repeated_activity",
  "gradual_decline",
  "unexpected_inactivity",
] as const;
export type ScenarioId = (typeof SCENARIO_IDS)[number];

export const CONTEXT_TAGS = [
  "long_shower",
  "meditation",
  "visitors",
  "routine_change",
  "travel",
  "rest_day",
] as const;
export type ContextTag = (typeof CONTEXT_TAGS)[number];

export const ALERT_CATEGORIES = [
  "critical_event",
  "routine_deviation",
  "repeated_anomaly",
  "long_term_trend",
  "positive_check_in",
] as const;
export type AlertCategory = (typeof ALERT_CATEGORIES)[number];

export const ALERT_SEVERITIES = [
  "positive",
  "low",
  "medium",
  "high",
  "critical",
] as const;
export type AlertSeverity = (typeof ALERT_SEVERITIES)[number];

export const ALERT_STATUSES = [
  "open",
  "acknowledged",
  "resolved",
  "snoozed",
  "expected",
] as const;
export type AlertStatus = (typeof ALERT_STATUSES)[number];

export const LOTAR_CLASSIFICATIONS = [
  "temporary_variation",
  "repeated_short_term_anomaly",
  "persistent_behavioural_deviation",
  "potential_long_term_decline",
] as const;
export type LotarClassification = (typeof LOTAR_CLASSIFICATIONS)[number];

export const ROOMS = [
  "Bedroom",
  "Kitchen",
  "Bathroom",
  "Living Room",
  "Hallway",
  "Front Door",
] as const;
export type RoomName = (typeof ROOMS)[number];

export interface NormalizedEventInput {
  eventId: string;
  residentId: string;
  deviceId?: string | null;
  timestamp: string; // ISO-8601
  eventType: string;
  activityCategory: ActivityCategory;
  sourceDevice: string;
  sourceType: DeviceType | "manual_form" | "check_in_button";
  room?: string | null;
  durationSeconds?: number | null;
  confidence: number; // 0..1
  provenance: DataProvenance;
  consentScope: ConsentScope;
  scenarioTag?: string | null;
  metadata?: Record<string, unknown>;
}

export interface StoredEventLike {
  eventId: string;
  residentId: string;
  deviceId?: string | null;
  timestamp: Date;
  localDate: string;
  minuteOfDay: number;
  bucket5Min: number;
  eventType: string;
  activityCategory: ActivityCategory;
  sourceDevice: string;
  sourceType: string;
  room: string | null;
  durationSeconds: number | null;
  confidence: number;
  provenance: DataProvenance;
  consentScope: ConsentScope;
  scenarioTag?: string | null;
  metadataJson?: string | null;
}

export interface SystemThresholds {
  robustZThreshold: number;
  iqrMultiplier: number;
  delayedWakeMinutes: number;
  repeatedBurstWindowMin: number;
  repeatedBurstMinCount: number;
  lotarWindowDays: number;
  minCorroborationSources: number;
  aggregationIntervalMin: number;
  showClinicalDisclaimer: boolean;
}

export interface DailyActivitySummary {
  localDate: string; // YYYY-MM-DD
  dayOfWeek: number; // 0=Sun..6=Sat
  isWeekend: boolean;
  eventCount: number;
  wakeMinute: number | null;
  sleepMinute: number | null;
  firstActivityMinute: number | null;
  lastActivityMinute: number | null;
  longestInactivityMinutes: number;
  nighttimeVisits: number;
  mealCount: number;
  kitchenCount: number;
  fridgeCount: number;
  bathroomCount: number;
  movementCount: number;
  roomTransitions: number;
  medicationEvents: number;
  inactivityAlerts: number;
  categoryCounts: Record<ActivityCategory, number>;
  roomCounts: Record<string, number>;
  buckets5Min: number[]; // length 288
  buckets30Min: number[]; // length 48 for days x time heatmap
  sourcesUsed: string[];
  missingDataGaps: Array<{ startMin: number; endMin: number; durationMin: number }>;
  dataCompletenessPct: number;
  provenanceMix: Record<DataProvenance, number>;
}

export interface DistributionStats {
  count: number;
  mean: number;
  median: number;
  stdDev: number;
  mad: number;
  q1: number;
  q3: number;
  iqr: number;
  min: number;
  max: number;
  lowerFence: number;
  upperFence: number;
}

export interface PersonalBaseline {
  residentId: string;
  computedAt: string;
  daysAnalyzed: number;
  weekdayDays: number;
  weekendDays: number;
  sufficiency: "insufficient" | "emerging" | "established";
  sufficiencyNote: string;
  overall: {
    wakeMinute: DistributionStats;
    sleepMinute: DistributionStats;
    eventCount: DistributionStats;
    longestInactivityMinutes: DistributionStats;
    nighttimeVisits: DistributionStats;
    mealCount: DistributionStats;
    bathroomCount: DistributionStats;
    kitchenCount: DistributionStats;
    fridgeCount: DistributionStats;
    movementCount: DistributionStats;
    roomTransitions: DistributionStats;
  };
  weekday: {
    wakeMinute: DistributionStats;
    eventCount: DistributionStats;
    mealCount: DistributionStats;
    longestInactivityMinutes: DistributionStats;
  };
  weekend: {
    wakeMinute: DistributionStats;
    eventCount: DistributionStats;
    mealCount: DistributionStats;
    longestInactivityMinutes: DistributionStats;
  };
  hourlyProfile: number[]; // length 24, median events per hour
  roomDistributionPct: Record<string, number>;
  categoryDailyMedian: Record<ActivityCategory, number>;
  regularityReferencePct: number;
  methodologyNote: string;
}

export interface AnomalyFinding {
  id: string;
  localDate: string;
  timestamp: string;
  type:
    | "delayed_wake"
    | "missing_expected_meal"
    | "repeated_activity_burst"
    | "activity_frequency_drop"
    | "activity_frequency_spike"
    | "extended_inactivity"
    | "nighttime_restlessness"
    | "explicit_inactivity_event";
  activityCategory: ActivityCategory;
  severity: "low" | "medium" | "high" | "critical";
  title: string;
  observedValue: number;
  observedUnit: string;
  baselineMedian: number;
  baselineIqr: number;
  robustZ: number;
  deviationPercent: number;
  windowLabel: string;
  isIsolated: boolean;
  repeatCountInWindow: number;
  confidence: number;
  explanation: string;
  formulaNote: string;
  supportingSources: string[];
  corroborated: boolean;
  suppressed: boolean;
  suppressionReason?: string;
}

export interface LotarMetricTrend {
  metric: string;
  label: string;
  unit: string;
  baselineMean: number;
  recentMean: number;
  deltaAbsolute: number;
  deltaPercent: number;
  slopePerDay: number;
  effectSize: number; // Cohen's d
  direction: "stable" | "increasing" | "decreasing";
  concernLevel: "none" | "mild" | "moderate" | "elevated";
}

export interface LotarAnalysis {
  residentId: string;
  windowDays: number;
  baselineWindowRange: { start: string; end: string; days: number };
  recentWindowRange: { start: string; end: string; days: number };
  classification: LotarClassification;
  classificationLabel: string;
  classificationSummary: string;
  severity: "low" | "medium" | "high";
  confidence: number;
  confidenceFactors: string[];
  regularityIndexPct: number;
  baselineRegularityPct: number;
  regularityDeltaPct: number;
  persistentAnomalousDays: number;
  pctDaysOutsideIqr: number;
  metrics: LotarMetricTrend[];
  dailySeries: Array<{
    localDate: string;
    eventCount: number;
    baselineMedian: number;
    iqrLow: number;
    iqrHigh: number;
    wakeMinute: number | null;
    baselineWakeMedian: number;
    regularityScore: number;
    mealCount: number;
    bathroomCount: number;
    longestInactivityMinutes: number;
    isOutsideIqr: boolean;
    windowSegment: "baseline" | "recent";
  }>;
  clinicalCautionNote: string;
  futureModelRoadmap: string[];
}

export interface GeneratedAlertCandidate {
  dedupeKey: string;
  residentId: string;
  category: AlertCategory;
  severity: AlertSeverity;
  title: string;
  relevantActivity: string;
  timestamp: Date;
  historicalComparison: string;
  confidence: number;
  reasonForDetection: string;
  supportingSensors: string[];
  recommendedAction: string;
  mitigationTags: string[];
  evidence: Record<string, unknown>;
  suppressed: boolean;
  suppressionReason?: string;
}

export interface SafeUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  title: string | null;
  avatarInitials: string;
}

export const normalizedEventSchema = z.object({
  eventId: z.string().min(3).max(120),
  residentId: z.string().min(2).max(80),
  deviceId: z.string().max(80).nullable().optional(),
  timestamp: z.string().datetime({ offset: true }),
  eventType: z.string().min(2).max(80),
  activityCategory: z.enum(ACTIVITY_CATEGORIES),
  sourceDevice: z.string().min(2).max(120),
  sourceType: z.enum([
    ...DEVICE_TYPES,
    "manual_form",
    "check_in_button",
  ]),
  room: z.string().max(60).nullable().optional(),
  durationSeconds: z.number().int().min(0).max(86400).nullable().optional(),
  confidence: z.number().min(0).max(1),
  provenance: z.enum(DATA_PROVENANCE),
  consentScope: z.enum(CONSENT_SCOPES),
  scenarioTag: z.string().max(60).nullable().optional(),
  metadata: z.record(z.unknown()).optional(),
});

export const defaultThresholds: SystemThresholds = {
  robustZThreshold: 2.5,
  iqrMultiplier: 1.5,
  delayedWakeMinutes: 60,
  repeatedBurstWindowMin: 90,
  repeatedBurstMinCount: 4,
  lotarWindowDays: 15,
  minCorroborationSources: 2,
  aggregationIntervalMin: 5,
  showClinicalDisclaimer: true,
};
