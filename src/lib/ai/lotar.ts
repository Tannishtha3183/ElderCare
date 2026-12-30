import type {
  DailyActivitySummary,
  LotarAnalysis,
  LotarClassification,
  LotarMetricTrend,
  PersonalBaseline,
} from "@/lib/types";
import { LOTAR_LABELS } from "@/lib/utils";
import {
  clamp,
  cohensD,
  computeDistribution,
  hourlyVectorFromBuckets5Min,
  linearSlope,
  mean,
  profileSimilarityPct,
  round2,
} from "./stats";

/**
 * LOTAR — Long-Term Behavioural Trend Analysis.
 * Uses configurable sliding windows (default 15 days) comparing recent routine
 * behaviour against the resident's own preceding baseline window.
 *
 * Strictly differentiates:
 *   1. temporary_variation
 *   2. repeated_short_term_anomaly
 *   3. persistent_behavioural_deviation
 *   4. potential_long_term_decline
 *
 * Never produces medical diagnoses.
 */
export function runLotarAnalysis(
  residentId: string,
  summaries: DailyActivitySummary[],
  baseline: PersonalBaseline,
  windowDays = 15,
  iqrMultiplier = 1.5
): LotarAnalysis {
  const sorted = [...summaries].sort((a, b) =>
    a.localDate.localeCompare(b.localDate)
  );
  const safeWindow = Math.max(5, Math.min(30, Math.floor(windowDays)));

  // Split available days into recent sliding window and preceding baseline window
  const recentSlice = sorted.slice(-safeWindow);
  const priorSlice = sorted.slice(0, Math.max(0, sorted.length - recentSlice.length));
  const fallbackBaseline =
    priorSlice.length >= 5
      ? priorSlice
      : sorted.slice(0, Math.max(3, Math.floor(sorted.length / 2)));

  const baseEventDist = computeDistribution(
    fallbackBaseline.map((d) => d.eventCount),
    iqrMultiplier
  );
  const baseWakeDist = computeDistribution(
    fallbackBaseline
      .map((d) => d.wakeMinute)
      .filter((v): v is number => v !== null),
    iqrMultiplier
  );

  // Reference 24-hour activity profile derived strictly from baseline window
  const baseHourlyMatrix = fallbackBaseline.map((d) =>
    hourlyVectorFromBuckets5Min(d.buckets5Min)
  );
  const baseHourlyAvg = Array.from({ length: 24 }, (_, h) =>
    mean(baseHourlyMatrix.map((row) => row[h] ?? 0))
  );

  const baselineRegs = baseHourlyMatrix.map((vec) =>
    profileSimilarityPct(vec, baseHourlyAvg)
  );
  const baselineRegularityPct =
    baselineRegs.length > 0 ? Math.round(mean(baselineRegs)) : 0;

  const dailySeries = sorted.map((d, idx) => {
    const seg: "baseline" | "recent" =
      idx >= sorted.length - recentSlice.length ? "recent" : "baseline";
    const reg = profileSimilarityPct(
      hourlyVectorFromBuckets5Min(d.buckets5Min),
      baseHourlyAvg
    );
    const outsideIqr =
      baseEventDist.count >= 3 &&
      (d.eventCount < baseEventDist.lowerFence ||
        d.eventCount > baseEventDist.upperFence);
    return {
      localDate: d.localDate,
      eventCount: d.eventCount,
      baselineMedian: baseEventDist.median,
      iqrLow: Math.max(0, round2(baseEventDist.lowerFence)),
      iqrHigh: round2(baseEventDist.upperFence),
      wakeMinute: d.wakeMinute,
      baselineWakeMedian: baseWakeDist.median,
      regularityScore: reg,
      mealCount: d.mealCount,
      bathroomCount: d.bathroomCount,
      longestInactivityMinutes: d.longestInactivityMinutes,
      isOutsideIqr: outsideIqr,
      windowSegment: seg,
    };
  });

  const recentSeries = dailySeries.filter((d) => d.windowSegment === "recent");
  const regularityIndexPct =
    recentSeries.length > 0
      ? Math.round(mean(recentSeries.map((d) => d.regularityScore)))
      : 0;
  const regularityDeltaPct = regularityIndexPct - baselineRegularityPct;

  const outsideDays = recentSeries.filter((d) => d.isOutsideIqr).length;
  const pctDaysOutsideIqr =
    recentSeries.length > 0
      ? Math.round((outsideDays / recentSeries.length) * 100)
      : 0;

  // Compute longest consecutive streak of anomalous/outside-IQR days in recent window
  let maxStreak = 0;
  let currStreak = 0;
  for (const d of recentSeries) {
    const mealDrop =
      fallbackBaseline.length >= 3 &&
      d.mealCount < mean(fallbackBaseline.map((x) => x.mealCount)) * 0.65;
    if (d.isOutsideIqr || mealDrop) {
      currStreak += 1;
      maxStreak = Math.max(maxStreak, currStreak);
    } else {
      currStreak = 0;
    }
  }

  const makeTrend = (
    metric: string,
    label: string,
    unit: string,
    baseVals: number[],
    recentVals: number[],
    invertConcern = false
  ): LotarMetricTrend => {
    const bMean = round2(mean(baseVals));
    const rMean = round2(mean(recentVals));
    const deltaAbs = round2(rMean - bMean);
    const deltaPct =
      Math.abs(bMean) > 0.01 ? round2(((rMean - bMean) / bMean) * 100) : 0;
    const slope = linearSlope(recentVals);
    const eff = cohensD(baseVals, recentVals);

    let direction: LotarMetricTrend["direction"] = "stable";
    if (Math.abs(deltaPct) >= 8 || Math.abs(eff) >= 0.45) {
      direction = deltaAbs > 0 ? "increasing" : "decreasing";
    }

    const adverseSignal = invertConcern ? eff : -eff;
    const adversePct = invertConcern ? deltaPct : -deltaPct;
    let concernLevel: LotarMetricTrend["concernLevel"] = "none";
    if (adverseSignal >= 1.2 && adversePct >= 20) concernLevel = "elevated";
    else if (adverseSignal >= 0.7 && adversePct >= 12) concernLevel = "moderate";
    else if (adverseSignal >= 0.4 && adversePct >= 8) concernLevel = "mild";

    return {
      metric,
      label,
      unit,
      baselineMean: bMean,
      recentMean: rMean,
      deltaAbsolute: deltaAbs,
      deltaPercent: deltaPct,
      slopePerDay: slope,
      effectSize: eff,
      direction,
      concernLevel,
    };
  };

  const metrics: LotarMetricTrend[] = [
    makeTrend(
      "eventCount",
      "Daily routine activity",
      "events/day",
      fallbackBaseline.map((d) => d.eventCount),
      recentSlice.map((d) => d.eventCount),
      false
    ),
    makeTrend(
      "mealCount",
      "Meal preparation events",
      "events/day",
      fallbackBaseline.map((d) => d.mealCount),
      recentSlice.map((d) => d.mealCount),
      false
    ),
    makeTrend(
      "kitchenCount",
      "Kitchen presence",
      "events/day",
      fallbackBaseline.map((d) => d.kitchenCount),
      recentSlice.map((d) => d.kitchenCount),
      false
    ),
    makeTrend(
      "movementCount",
      "Daily movement cues",
      "events/day",
      fallbackBaseline.map((d) => d.movementCount),
      recentSlice.map((d) => d.movementCount),
      false
    ),
    makeTrend(
      "wakeMinute",
      "Wake-up time drift",
      "min after midnight",
      fallbackBaseline
        .map((d) => d.wakeMinute)
        .filter((v): v is number => v !== null),
      recentSlice
        .map((d) => d.wakeMinute)
        .filter((v): v is number => v !== null),
      true
    ),
    makeTrend(
      "longestInactivityMinutes",
      "Longest daytime inactivity",
      "min/day",
      fallbackBaseline.map((d) => d.longestInactivityMinutes),
      recentSlice.map((d) => d.longestInactivityMinutes),
      true
    ),
    makeTrend(
      "nighttimeVisits",
      "Nighttime visits",
      "visits/night",
      fallbackBaseline.map((d) => d.nighttimeVisits),
      recentSlice.map((d) => d.nighttimeVisits),
      true
    ),
  ];

  // Classify strictly into the 4 LOTAR tiers
  const elevatedCount = metrics.filter((m) => m.concernLevel === "elevated").length;
  const moderateOrElevated = metrics.filter(
    (m) => m.concernLevel === "moderate" || m.concernLevel === "elevated"
  ).length;
  const downwardSlopeActivity =
    (metrics.find((m) => m.metric === "eventCount")?.slopePerDay ?? 0) < -0.45;
  const wakeDriftMetric = metrics.find((m) => m.metric === "wakeMinute");
  const wakeDriftMin = wakeDriftMetric?.deltaAbsolute ?? 0;

  let classification: LotarClassification = "temporary_variation";
  let severity: LotarAnalysis["severity"] = "low";
  let classificationSummary =
    "Routine activity stays close to this resident's historical pattern. Small day-to-day differences appear within normal personal variation.";

  if (
    sorted.length >= 14 &&
    ((elevatedCount >= 2 && (downwardSlopeActivity || wakeDriftMin >= 25)) ||
      (pctDaysOutsideIqr >= 40 && maxStreak >= 4 && moderateOrElevated >= 2))
  ) {
    classification = "potential_long_term_decline";
    severity = "high";
    classificationSummary =
      "Consistent multi-day downward drift across multiple everyday routine markers compared with the prior baseline window. Recommend a calm human check-in and sharing this summary with a clinician if the resident consents.";
  } else if (
    (moderateOrElevated >= 2 && pctDaysOutsideIqr >= 25) ||
    (maxStreak >= 3 && regularityDeltaPct <= -6)
  ) {
    classification = "persistent_behavioural_deviation";
    severity = "medium";
    classificationSummary =
      "A sustained shift from the historical routine persisted across multiple consecutive days. Verify whether a planned schedule change explains this before escalating.";
  } else if (outsideDays >= 2 || metrics.some((m) => m.concernLevel === "mild" || m.concernLevel === "moderate")) {
    classification = "repeated_short_term_anomaly";
    severity = "medium";
    classificationSummary =
      "Several isolated deviations occurred inside the sliding window, without yet showing a sustained monotonic decline across all markers.";
  }

  // Transparent confidence score factors
  const confidenceFactors: string[] = [];
  let conf = 40;
  if (sorted.length >= 28) {
    conf += 24;
    confidenceFactors.push(`+24 full ${sorted.length}-day longitudinal history`);
  } else if (sorted.length >= 14) {
    conf += 14;
    confidenceFactors.push(`+14 adequate ${sorted.length}-day history`);
  } else {
    confidenceFactors.push(`+0 limited history (${sorted.length} days; 14+ recommended)`);
  }
  const avgCompleteness =
    recentSlice.length > 0
      ? Math.round(mean(recentSlice.map((d) => d.dataCompletenessPct)))
      : 0;
  if (avgCompleteness >= 80) {
    conf += 14;
    confidenceFactors.push(`+14 high sensor coverage (${avgCompleteness}% avg completeness)`);
  } else {
    conf += 6;
    confidenceFactors.push(`+6 partial coverage (${avgCompleteness}% avg completeness)`);
  }
  if (elevatedCount >= 2 || (classification === "temporary_variation" && outsideDays === 0)) {
    conf += 12;
    confidenceFactors.push("+12 consistent cross-metric agreement");
  } else {
    conf += 5;
    confidenceFactors.push("+5 mixed signal agreement across metrics");
  }
  if (baseline.sufficiency === "insufficient") {
    conf -= 15;
    confidenceFactors.push("-15 insufficient baseline penalty");
  }

  return {
    residentId,
    windowDays: safeWindow,
    baselineWindowRange: {
      start: fallbackBaseline[0]?.localDate ?? "",
      end: fallbackBaseline[fallbackBaseline.length - 1]?.localDate ?? "",
      days: fallbackBaseline.length,
    },
    recentWindowRange: {
      start: recentSlice[0]?.localDate ?? "",
      end: recentSlice[recentSlice.length - 1]?.localDate ?? "",
      days: recentSlice.length,
    },
    classification,
    classificationLabel: LOTAR_LABELS[classification],
    classificationSummary,
    severity,
    confidence: clamp(Math.round(conf), 25, 95),
    confidenceFactors,
    regularityIndexPct,
    baselineRegularityPct,
    regularityDeltaPct,
    persistentAnomalousDays: maxStreak,
    pctDaysOutsideIqr,
    metrics,
    dailySeries,
    clinicalCautionNote:
      "LOTAR tracks observable routine regularity only. Behavioural drift can reflect benign changes (weather, visitors, travel, rest preferences) and is NOT a medical diagnosis, frailty score, or clinical assessment.",
    futureModelRoadmap: [
      "LSTM sequence forecasting (planned once consented longitudinal multi-home datasets are available)",
      "Hierarchical Hidden Markov Models for latent routine-phase segmentation",
      "Routine-aware synthetic data augmentation for rare-event calibration",
      "Bayesian personalized change-point detection with uncertainty intervals",
    ],
  };
}
