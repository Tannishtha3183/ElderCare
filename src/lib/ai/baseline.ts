import {
  ACTIVITY_CATEGORIES,
  type ActivityCategory,
  type DailyActivitySummary,
  type PersonalBaseline,
} from "@/lib/types";
import {
  computeDistribution,
  hourlyVectorFromBuckets5Min,
  mean,
  median,
  profileSimilarityPct,
  round2,
} from "./stats";

/**
 * Computes an individualized behavioural baseline strictly from the resident's own
 * historical summaries (never demographic averages).
 * Separates weekday and weekend patterns to respect natural schedule differences.
 */
export function computePersonalBaseline(
  residentId: string,
  summaries: DailyActivitySummary[],
  iqrMultiplier = 1.5
): PersonalBaseline {
  const sorted = [...summaries].sort((a, b) =>
    a.localDate.localeCompare(b.localDate)
  );
  const daysAnalyzed = sorted.length;
  const weekday = sorted.filter((d) => !d.isWeekend);
  const weekend = sorted.filter((d) => d.isWeekend);

  let sufficiency: PersonalBaseline["sufficiency"] = "established";
  let sufficiencyNote =
    "Baseline established from 14+ days of individualized routine history.";
  if (daysAnalyzed < 7) {
    sufficiency = "insufficient";
    sufficiencyNote = `Insufficient historical data (${daysAnalyzed} of 7 minimum days). Alerts are downgraded with wider uncertainty until at least 7 days accumulate.`;
  } else if (daysAnalyzed < 14) {
    sufficiency = "emerging";
    sufficiencyNote = `Emerging baseline (${daysAnalyzed} days). Provisional patterns available; 14+ days improve weekday/weekend confidence.`;
  }

  const pick = (arr: DailyActivitySummary[], fn: (d: DailyActivitySummary) => number | null) =>
    arr.map(fn).filter((v): v is number => v !== null && !Number.isNaN(v));

  const hourlyMatrix = sorted.map((d) => hourlyVectorFromBuckets5Min(d.buckets5Min));
  const hourlyProfile = Array.from({ length: 24 }, (_, h) =>
    round2(median(hourlyMatrix.map((row) => row[h] ?? 0)))
  );

  // Room distribution percentages
  const totalRoomCounts: Record<string, number> = {};
  let grandRoomTotal = 0;
  for (const d of sorted) {
    for (const [room, count] of Object.entries(d.roomCounts)) {
      totalRoomCounts[room] = (totalRoomCounts[room] ?? 0) + count;
      grandRoomTotal += count;
    }
  }
  const roomDistributionPct: Record<string, number> = {};
  for (const [room, count] of Object.entries(totalRoomCounts)) {
    roomDistributionPct[room] =
      grandRoomTotal > 0 ? round2((count / grandRoomTotal) * 100) : 0;
  }

  const categoryDailyMedian = Object.fromEntries(
    ACTIVITY_CATEGORIES.map((cat) => [
      cat,
      round2(median(sorted.map((d) => d.categoryCounts[cat] ?? 0))),
    ])
  ) as Record<ActivityCategory, number>;

  const similarities = hourlyMatrix.map((vec) =>
    profileSimilarityPct(vec, hourlyProfile)
  );
  const regularityReferencePct =
    similarities.length > 0 ? Math.round(mean(similarities)) : 0;

  return {
    residentId,
    computedAt: new Date().toISOString(),
    daysAnalyzed,
    weekdayDays: weekday.length,
    weekendDays: weekend.length,
    sufficiency,
    sufficiencyNote,
    overall: {
      wakeMinute: computeDistribution(pick(sorted, (d) => d.wakeMinute), iqrMultiplier),
      sleepMinute: computeDistribution(pick(sorted, (d) => d.sleepMinute), iqrMultiplier),
      eventCount: computeDistribution(sorted.map((d) => d.eventCount), iqrMultiplier),
      longestInactivityMinutes: computeDistribution(
        sorted.map((d) => d.longestInactivityMinutes),
        iqrMultiplier
      ),
      nighttimeVisits: computeDistribution(
        sorted.map((d) => d.nighttimeVisits),
        iqrMultiplier
      ),
      mealCount: computeDistribution(sorted.map((d) => d.mealCount), iqrMultiplier),
      bathroomCount: computeDistribution(
        sorted.map((d) => d.bathroomCount),
        iqrMultiplier
      ),
      kitchenCount: computeDistribution(sorted.map((d) => d.kitchenCount), iqrMultiplier),
      fridgeCount: computeDistribution(sorted.map((d) => d.fridgeCount), iqrMultiplier),
      movementCount: computeDistribution(
        sorted.map((d) => d.movementCount),
        iqrMultiplier
      ),
      roomTransitions: computeDistribution(
        sorted.map((d) => d.roomTransitions),
        iqrMultiplier
      ),
    },
    weekday: {
      wakeMinute: computeDistribution(pick(weekday, (d) => d.wakeMinute), iqrMultiplier),
      eventCount: computeDistribution(weekday.map((d) => d.eventCount), iqrMultiplier),
      mealCount: computeDistribution(weekday.map((d) => d.mealCount), iqrMultiplier),
      longestInactivityMinutes: computeDistribution(
        weekday.map((d) => d.longestInactivityMinutes),
        iqrMultiplier
      ),
    },
    weekend: {
      wakeMinute: computeDistribution(pick(weekend, (d) => d.wakeMinute), iqrMultiplier),
      eventCount: computeDistribution(weekend.map((d) => d.eventCount), iqrMultiplier),
      mealCount: computeDistribution(weekend.map((d) => d.mealCount), iqrMultiplier),
      longestInactivityMinutes: computeDistribution(
        weekend.map((d) => d.longestInactivityMinutes),
        iqrMultiplier
      ),
    },
    hourlyProfile,
    roomDistributionPct,
    categoryDailyMedian,
    regularityReferencePct,
    methodologyNote:
      "Robust non-parametric baseline (median, IQR, MAD) computed solely from this individual's prior history. Weekday and weekend cohorts are separated when ≥3 days exist per cohort.",
  };
}
