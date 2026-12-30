import {
  normalizedEventSchema,
  type ActivityCategory,
  type ConsentScope,
  type DailyActivitySummary,
  type DataProvenance,
  type NormalizedEventInput,
  type StoredEventLike,
} from "@/lib/types";
import { ACTIVITY_CATEGORIES, DATA_PROVENANCE } from "@/lib/types";
import { getLocalDateParts } from "@/lib/utils";

export interface ValidationResult {
  valid: boolean;
  data?: NormalizedEventInput & {
    timestampDate: Date;
    localDate: string;
    minuteOfDay: number;
    bucket5Min: number;
  };
  errors?: string[];
}

/**
 * Validates and normalizes an incoming sensor, manual, or simulated event.
 * Enforces explicit guardrails: e.g., passive motion sensors cannot assert medication intake.
 */
export function validateAndNormalizeEvent(
  raw: unknown,
  timezone = "Asia/Kolkata",
  aggregationIntervalMin = 5
): ValidationResult {
  const parsed = normalizedEventSchema.safeParse(raw);
  if (!parsed.success) {
    return {
      valid: false,
      errors: parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`),
    };
  }

  const evt = parsed.data;
  // Architectural guardrail: motion sensors cannot infer medication intake
  if (
    evt.activityCategory === "medication_routine" &&
    !["medication_dispenser", "manual_form", "check_in_button"].includes(evt.sourceType)
  ) {
    return {
      valid: false,
      errors: [
        "activityCategory 'medication_routine' cannot be inferred from passive motion/environmental sensors. Use an explicit medication_dispenser or manual_form source.",
      ],
    };
  }

  const timestampDate = new Date(evt.timestamp);
  if (Number.isNaN(timestampDate.getTime())) {
    return { valid: false, errors: ["timestamp: Invalid ISO-8601 date string."] };
  }

  const parts = getLocalDateParts(timestampDate, timezone);
  const safeInterval = Math.max(1, Math.min(60, aggregationIntervalMin));
  const bucket5Min = Math.min(287, Math.floor(parts.minuteOfDay / safeInterval));

  return {
    valid: true,
    data: {
      ...evt,
      timestampDate,
      localDate: parts.localDate,
      minuteOfDay: parts.minuteOfDay,
      bucket5Min,
    },
  };
}

/**
 * Deduplicates events that share identical eventId OR same device/category inside a 15-second jitter window.
 */
export function deduplicateAndAlignEvents<T extends StoredEventLike>(
  events: T[]
): T[] {
  const sorted = [...events].sort(
    (a, b) => a.timestamp.getTime() - b.timestamp.getTime()
  );
  const seenIds = new Set<string>();
  const lastByKey = new Map<string, number>();
  const result: T[] = [];

  for (const evt of sorted) {
    if (seenIds.has(evt.eventId)) continue;
    const dedupeKey = `${evt.residentId}|${evt.sourceDevice}|${evt.activityCategory}|${evt.room ?? ""}`;
    const ts = evt.timestamp.getTime();
    const prevTs = lastByKey.get(dedupeKey);
    if (prevTs !== undefined && ts - prevTs < 15_000) {
      continue;
    }
    seenIds.add(evt.eventId);
    lastByKey.set(dedupeKey, ts);
    result.push(evt);
  }
  return result;
}

export function buildDailySummaries(
  events: StoredEventLike[],
  timezone = "Asia/Kolkata"
): DailyActivitySummary[] {
  const aligned = deduplicateAndAlignEvents(events);
  const byDate = new Map<string, StoredEventLike[]>();

  for (const evt of aligned) {
    const key = evt.localDate || getLocalDateParts(evt.timestamp, timezone).localDate;
    const list = byDate.get(key) ?? [];
    list.push(evt);
    byDate.set(key, list);
  }

  const dates = [...byDate.keys()].sort();
  return dates.map((localDate) => {
    const dayEvents = (byDate.get(localDate) ?? []).sort(
      (a, b) => a.minuteOfDay - b.minuteOfDay
    );
    const [y, m, d] = localDate.split("-").map(Number);
    const dayOfWeek = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
    const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;

    const categoryCounts = Object.fromEntries(
      ACTIVITY_CATEGORIES.map((c) => [c, 0])
    ) as Record<ActivityCategory, number>;
    const provenanceMix = Object.fromEntries(
      DATA_PROVENANCE.map((p) => [p, 0])
    ) as Record<DataProvenance, number>;
    const roomCounts: Record<string, number> = {};
    const buckets5Min = new Array<number>(288).fill(0);
    const buckets30Min = new Array<number>(48).fill(0);
    const sourcesSet = new Set<string>();

    const nonSleepMinutes: number[] = [];
    let explicitWake: number | null = null;
    let explicitSleep: number | null = null;
    let nighttimeVisits = 0;

    for (const evt of dayEvents) {
      categoryCounts[evt.activityCategory] =
        (categoryCounts[evt.activityCategory] ?? 0) + 1;
      provenanceMix[evt.provenance] = (provenanceMix[evt.provenance] ?? 0) + 1;
      if (evt.room) {
        roomCounts[evt.room] = (roomCounts[evt.room] ?? 0) + 1;
      }
      sourcesSet.add(evt.sourceDevice);

      const b5 = Math.max(0, Math.min(287, Math.floor(evt.minuteOfDay / 5)));
      buckets5Min[b5] += 1;
      const b30 = Math.max(0, Math.min(47, Math.floor(evt.minuteOfDay / 30)));
      buckets30Min[b30] += 1;

      if (evt.activityCategory === "wake_up") {
        if (explicitWake === null || evt.minuteOfDay < explicitWake) {
          explicitWake = evt.minuteOfDay;
        }
      }
      if (evt.activityCategory === "sleep_rest" && evt.minuteOfDay >= 1080) {
        explicitSleep = evt.minuteOfDay;
      }
      if (evt.activityCategory !== "sleep_rest" && evt.activityCategory !== "inactivity_alert") {
        nonSleepMinutes.push(evt.minuteOfDay);
      }
      // Nighttime visits: between 00:00-05:00 or 23:00-23:59 (excluding wake/sleep)
      if (
        (evt.minuteOfDay < 300 || evt.minuteOfDay >= 1380) &&
        (evt.activityCategory === "bathroom_visit" ||
          evt.activityCategory === "room_transition" ||
          evt.activityCategory === "kitchen_activity")
      ) {
        nighttimeVisits += 1;
      }
    }

    const firstActivityMinute =
      explicitWake ??
      nonSleepMinutes.find((min) => min >= 240) ??
      nonSleepMinutes[0] ??
      null;
    const lastActivityMinute =
      explicitSleep ??
      (nonSleepMinutes.length > 0 ? nonSleepMinutes[nonSleepMinutes.length - 1] : null);

    // Measure daytime inactivity gaps (between wake/first activity and sleep/last activity)
    const missingDataGaps: Array<{ startMin: number; endMin: number; durationMin: number }> = [];
    let longestInactivityMinutes = 0;

    const daytimeEvents = nonSleepMinutes.filter(
      (min) =>
        firstActivityMinute !== null &&
        lastActivityMinute !== null &&
        min >= firstActivityMinute &&
        min <= lastActivityMinute
    );

    for (let i = 1; i < daytimeEvents.length; i++) {
      const gap = daytimeEvents[i] - daytimeEvents[i - 1];
      if (gap > longestInactivityMinutes) {
        longestInactivityMinutes = gap;
      }
      if (gap >= 150) {
        missingDataGaps.push({
          startMin: daytimeEvents[i - 1],
          endMin: daytimeEvents[i],
          durationMin: gap,
        });
      }
    }

    // Account for explicit inactivity events (e.g., sensor reported extended stillness)
    for (const evt of dayEvents) {
      if (evt.activityCategory === "inactivity_alert" && evt.durationSeconds) {
        const durMin = Math.round(evt.durationSeconds / 60);
        if (durMin > longestInactivityMinutes) longestInactivityMinutes = durMin;
      }
    }

    // Estimate completeness from active daytime coverage and distinct sensor types
    const expectedActiveSources = 4;
    const sourceCoverage = Math.min(1, sourcesSet.size / expectedActiveSources);
    const eventCoverage = Math.min(1, dayEvents.length / 24);
    const dataCompletenessPct = Math.round((sourceCoverage * 0.4 + eventCoverage * 0.6) * 100);

    return {
      localDate,
      dayOfWeek,
      isWeekend,
      eventCount: dayEvents.length,
      wakeMinute: explicitWake ?? firstActivityMinute,
      sleepMinute: explicitSleep ?? lastActivityMinute,
      firstActivityMinute,
      lastActivityMinute,
      longestInactivityMinutes,
      nighttimeVisits,
      mealCount: categoryCounts.meal_preparation,
      kitchenCount: categoryCounts.kitchen_activity,
      fridgeCount: categoryCounts.refrigerator_interaction,
      bathroomCount: categoryCounts.bathroom_visit,
      movementCount: categoryCounts.daily_movement,
      roomTransitions: categoryCounts.room_transition,
      medicationEvents: categoryCounts.medication_routine,
      inactivityAlerts: categoryCounts.inactivity_alert,
      categoryCounts,
      roomCounts,
      buckets5Min,
      buckets30Min,
      sourcesUsed: [...sourcesSet].sort(),
      missingDataGaps,
      dataCompletenessPct,
      provenanceMix,
    };
  });
}

export function isConsentGranted(
  consents: Array<{ scope: string; granted: boolean }>,
  scope: ConsentScope
): boolean {
  const row = consents.find((c) => c.scope === scope);
  return row ? row.granted : false;
}
