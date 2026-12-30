import type {
  AnomalyFinding,
  ContextTag,
  DailyActivitySummary,
  PersonalBaseline,
  StoredEventLike,
  SystemThresholds,
} from "@/lib/types";
import { CONTEXT_TAG_LABELS, formatMinutesToClock } from "@/lib/utils";
import { clamp, median, robustZScore, round2 } from "./stats";

export interface AnomalyDetectionInput {
  targetDay: DailyActivitySummary;
  targetDayEvents: StoredEventLike[];
  priorSummaries: DailyActivitySummary[];
  baseline: PersonalBaseline;
  thresholds: SystemThresholds;
  activeContexts: ContextTag[];
}

function getSuppressionForContext(
  findingType: AnomalyFinding["type"],
  activeContexts: ContextTag[]
): { suppressed: boolean; reason?: string } {
  if (findingType === "explicit_inactivity_event") {
    // Explicit critical inactivity events are only softened for travel
    if (activeContexts.includes("travel")) {
      return {
        suppressed: true,
        reason: "Downgraded: Resident marked as 'Away / travelling'. Confirm return schedule before acting.",
      };
    }
    return { suppressed: false };
  }
  if (activeContexts.includes("travel")) {
    return {
      suppressed: true,
      reason: `Suppressed by active context: ${CONTEXT_TAG_LABELS.travel}.`,
    };
  }
  if (
    activeContexts.includes("visitors") &&
    (findingType === "activity_frequency_spike" ||
      findingType === "repeated_activity_burst" ||
      findingType === "nighttime_restlessness")
  ) {
    return {
      suppressed: true,
      reason: `Contextualized by active flag: ${CONTEXT_TAG_LABELS.visitors}. Extra room/bathroom activity is often expected with guests.`,
    };
  }
  if (
    (activeContexts.includes("long_shower") ||
      activeContexts.includes("meditation") ||
      activeContexts.includes("rest_day")) &&
    (findingType === "extended_inactivity" || findingType === "delayed_wake")
  ) {
    const matched = activeContexts.filter((c) =>
      ["long_shower", "meditation", "rest_day"].includes(c)
    );
    return {
      suppressed: true,
      reason: `Contextualized by active flag: ${matched.map((c) => CONTEXT_TAG_LABELS[c]).join(", ")}.`,
    };
  }
  if (
    activeContexts.includes("routine_change") &&
    (findingType === "delayed_wake" || findingType === "missing_expected_meal")
  ) {
    return {
      suppressed: true,
      reason: `Contextualized by active flag: ${CONTEXT_TAG_LABELS.routine_change}.`,
    };
  }
  return { suppressed: false };
}

function buildCohort(
  priorSummaries: DailyActivitySummary[],
  isWeekend: boolean
): { days: DailyActivitySummary[]; label: string } {
  const sameCohort = priorSummaries.filter((d) => d.isWeekend === isWeekend);
  if (sameCohort.length >= 4) {
    return {
      days: sameCohort,
      label: isWeekend
        ? `Prior ${sameCohort.length} weekend days`
        : `Prior ${sameCohort.length} weekdays`,
    };
  }
  return {
    days: priorSummaries,
    label: `Prior ${priorSummaries.length} days (combined cohort)`,
  };
}

/**
 * Explainable short-term anomaly detector using robust statistics (MAD, IQR,
 * time-of-day cohort comparison, and multi-source corroboration).
 * Never uses random scores.
 */
export function detectShortTermAnomalies(
  input: AnomalyDetectionInput
): AnomalyFinding[] {
  const { targetDay, targetDayEvents, priorSummaries, baseline, thresholds, activeContexts } =
    input;
  const findings: AnomalyFinding[] = [];
  const insufficientMultiplier = baseline.sufficiency === "insufficient" ? 0.65 : baseline.sufficiency === "emerging" ? 0.85 : 1;

  // 1. Explicit critical inactivity event (always checked even with limited history)
  const explicitInactivityEvents = targetDayEvents.filter(
    (e) => e.activityCategory === "inactivity_alert"
  );
  if (explicitInactivityEvents.length > 0) {
    const evt = explicitInactivityEvents[explicitInactivityEvents.length - 1];
    const durMin = Math.round((evt.durationSeconds ?? 12600) / 60);
    const baseInact = baseline.overall.longestInactivityMinutes;
    const sources = [...new Set(explicitInactivityEvents.map((e) => e.sourceDevice))];
    // Check if other room sensors corroborated lack of motion
    const quietRooms = targetDay.sourcesUsed.length >= thresholds.minCorroborationSources;
    const sup = getSuppressionForContext("explicit_inactivity_event", activeContexts);
    const conf = clamp(Math.round((evt.confidence * 85 + (quietRooms ? 12 : 0)) * (sup.suppressed ? 0.5 : 1)), 25, 98);
    findings.push({
      id: `anom-${targetDay.localDate}-explicit-inactivity`,
      localDate: targetDay.localDate,
      timestamp: evt.timestamp.toISOString(),
      type: "explicit_inactivity_event",
      activityCategory: "inactivity_alert",
      severity: sup.suppressed ? "low" : "critical",
      title: `Unexpected daytime inactivity (${durMin} min)`,
      observedValue: durMin,
      observedUnit: "min",
      baselineMedian: baseInact.median || 95,
      baselineIqr: baseInact.iqr || 25,
      robustZ: priorSummaries.length >= 3
        ? round2(robustZScore(durMin, priorSummaries.map((d) => d.longestInactivityMinutes), 15))
        : 4.0,
      deviationPercent:
        baseInact.median > 0
          ? Math.round(((durMin - baseInact.median) / baseInact.median) * 100)
          : 100,
      windowLabel: "Explicit event received",
      isIsolated: true,
      repeatCountInWindow: explicitInactivityEvents.length,
      confidence: conf,
      explanation: `An explicit inactivity event reported ${durMin} minutes without expected movement in ${evt.room ?? "home zones"} (personal typical max gap: ${Math.round(baseInact.median || 95)} min). ${quietRooms ? "Corroborated by quiet readings across multiple room adapters." : "Single adapter source; verify sensor health during check-in."}`,
      formulaNote:
        "Triggered directly by explicit inactivity_alert event + duration vs personal median gap. Note: This is NOT a fall or medical diagnosis.",
      supportingSources: sources.length > 0 ? sources : targetDay.sourcesUsed.slice(0, 3),
      corroborated: quietRooms,
      suppressed: sup.suppressed,
      suppressionReason: sup.reason,
    });
  }

  // Require at least 3 prior days for statistical comparisons
  if (priorSummaries.length < 3) {
    return findings;
  }

  const cohort = buildCohort(priorSummaries, targetDay.isWeekend);
  const wakeRefs = cohort.days
    .map((d) => d.wakeMinute)
    .filter((v): v is number => v !== null);
  const recent3 = priorSummaries.slice(-3);

  // 2. Delayed morning wake-up detection
  if (targetDay.wakeMinute !== null && wakeRefs.length >= 3) {
    const baseWakeMed = median(wakeRefs);
    const delayMin = Math.round(targetDay.wakeMinute - baseWakeMed);
    const wakeZ = robustZScore(targetDay.wakeMinute, wakeRefs, 15);
    const baseWakeStats = targetDay.isWeekend
      ? baseline.weekend.wakeMinute
      : baseline.weekday.wakeMinute;
    const iqr = baseWakeStats.count >= 3 ? baseWakeStats.iqr : baseline.overall.wakeMinute.iqr;
    if (delayMin >= thresholds.delayedWakeMinutes || (delayMin >= 45 && wakeZ >= thresholds.robustZThreshold)) {
      const priorDelays = recent3.filter(
        (d) => d.wakeMinute !== null && d.wakeMinute - baseWakeMed >= thresholds.delayedWakeMinutes * 0.8
      ).length;
      const wakeSources = targetDayEvents
        .filter((e) => e.activityCategory === "wake_up" || e.activityCategory === "kitchen_activity")
        .slice(0, 3)
        .map((e) => e.sourceDevice);
      const uniqueSources = [...new Set(wakeSources)];
      const corroborated = uniqueSources.length >= Math.min(2, thresholds.minCorroborationSources);
      const sup = getSuppressionForContext("delayed_wake", activeContexts);
      const confidence = clamp(
        Math.round(
          (55 + Math.min(25, Math.abs(wakeZ) * 6) + (corroborated ? 12 : 0)) *
            insufficientMultiplier *
            (sup.suppressed ? 0.55 : 1)
        ),
        30,
        96
      );
      findings.push({
        id: `anom-${targetDay.localDate}-delayed-wake`,
        localDate: targetDay.localDate,
        timestamp:
          targetDayEvents.find((e) => e.activityCategory === "wake_up")?.timestamp.toISOString() ??
          `${targetDay.localDate}T12:00:00.000Z`,
        type: "delayed_wake",
        activityCategory: "wake_up",
        severity: sup.suppressed
          ? "low"
          : delayMin >= thresholds.delayedWakeMinutes * 1.5
            ? "high"
            : "medium",
        title: `Morning wake-up delayed by ${delayMin} min`,
        observedValue: targetDay.wakeMinute,
        observedUnit: "min_of_day",
        baselineMedian: round2(baseWakeMed),
        baselineIqr: round2(iqr),
        robustZ: round2(wakeZ),
        deviationPercent: Math.round((delayMin / Math.max(1, baseWakeMed)) * 100),
        windowLabel: cohort.label,
        isIsolated: priorDelays === 0,
        repeatCountInWindow: priorDelays + 1,
        confidence,
        explanation: `First morning wake-up occurred at ${formatMinutesToClock(targetDay.wakeMinute)} versus this resident's ${targetDay.isWeekend ? "weekend" : "weekday"} median of ${formatMinutesToClock(baseWakeMed)} (IQR ±${Math.round(iqr / 2)} min, robust z = ${round2(wakeZ)}). ${priorDelays === 0 ? "Appears isolated today compared with the previous 3 days." : `Observed on ${priorDelays + 1} of the last 4 days — check whether schedule shifted.`}`,
        formulaNote:
          "delay = observed_wake − cohort_median; robustZ = 0.6745 × (x − median) / MAD",
        supportingSources: uniqueSources.length ? uniqueSources : ["Bedroom bed/motion adapter"],
        corroborated,
        suppressed: sup.suppressed,
        suppressionReason: sup.reason,
      });
    }
  }

  // 3. Repeated activity burst (e.g., repeated bathroom/hallway visits within sliding window)
  const burstCategories: Array<"bathroom_visit" | "room_transition"> = [
    "bathroom_visit",
    "room_transition",
  ];
  for (const cat of burstCategories) {
    const catEvents = targetDayEvents
      .filter((e) => e.activityCategory === cat)
      .sort((a, b) => a.minuteOfDay - b.minuteOfDay);
    let maxCount = 0;
    let bestStartIdx = 0;
    let bestEndIdx = 0;
    let left = 0;
    for (let right = 0; right < catEvents.length; right++) {
      while (
        catEvents[right].minuteOfDay - catEvents[left].minuteOfDay >
        thresholds.repeatedBurstWindowMin
      ) {
        left++;
      }
      const count = right - left + 1;
      if (count > maxCount) {
        maxCount = count;
        bestStartIdx = left;
        bestEndIdx = right;
      }
    }
    const minRequired = cat === "bathroom_visit"
      ? thresholds.repeatedBurstMinCount
      : thresholds.repeatedBurstMinCount + 3;
    if (maxCount >= minRequired) {
      const burstSlice = catEvents.slice(bestStartIdx, bestEndIdx + 1);
      const startClock = formatMinutesToClock(burstSlice[0].minuteOfDay);
      const endClock = formatMinutesToClock(burstSlice[burstSlice.length - 1].minuteOfDay);
      const refs = priorSummaries.map((d) =>
        cat === "bathroom_visit" ? d.bathroomCount : d.roomTransitions
      );
      const baseMed = median(refs);
      const baseZ = robustZScore(
        cat === "bathroom_visit" ? targetDay.bathroomCount : targetDay.roomTransitions,
        refs,
        1
      );
      const sources = [
        ...new Set(
          targetDayEvents
            .filter(
              (e) =>
                e.minuteOfDay >= burstSlice[0].minuteOfDay - 10 &&
                e.minuteOfDay <= burstSlice[burstSlice.length - 1].minuteOfDay + 10
            )
            .map((e) => e.sourceDevice)
        ),
      ];
      const corroborated = sources.length >= thresholds.minCorroborationSources;
      const sup = getSuppressionForContext("repeated_activity_burst", activeContexts);
      const conf = clamp(
        Math.round(
          (60 + Math.min(24, (maxCount - minRequired + 1) * 7) + (corroborated ? 10 : 0)) *
            insufficientMultiplier *
            (sup.suppressed ? 0.5 : 1)
        ),
        30,
        96
      );
      const priorBursts = recent3.filter((d) =>
        cat === "bathroom_visit"
          ? d.bathroomCount >= baseMed + Math.max(2, minRequired - 2)
          : d.roomTransitions >= baseMed + 4
      ).length;
      findings.push({
        id: `anom-${targetDay.localDate}-burst-${cat}`,
        localDate: targetDay.localDate,
        timestamp: burstSlice[burstSlice.length - 1].timestamp.toISOString(),
        type: "repeated_activity_burst",
        activityCategory: cat,
        severity: sup.suppressed ? "low" : maxCount >= minRequired + 2 ? "high" : "medium",
        title: `Repeated ${cat === "bathroom_visit" ? "bathroom" : "hallway transition"} cluster (${maxCount} visits in ${thresholds.repeatedBurstWindowMin} min)`,
        observedValue: maxCount,
        observedUnit: "events_in_window",
        baselineMedian: round2(baseMed),
        baselineIqr: round2(
          cat === "bathroom_visit"
            ? baseline.overall.bathroomCount.iqr
            : baseline.overall.roomTransitions.iqr
        ),
        robustZ: round2(baseZ),
        deviationPercent:
          baseMed > 0
            ? Math.round(
                (((cat === "bathroom_visit" ? targetDay.bathroomCount : targetDay.roomTransitions) -
                  baseMed) /
                  baseMed) *
                  100
              )
            : 100,
        windowLabel: `${startClock} – ${endClock}`,
        isIsolated: priorBursts === 0,
        repeatCountInWindow: priorBursts + 1,
        confidence: conf,
        explanation: `${maxCount} ${cat === "bathroom_visit" ? "bathroom visits" : "room transitions"} were detected between ${startClock} and ${endClock} (sliding ${thresholds.repeatedBurstWindowMin}-minute window). Typical full-day median is ${round2(baseMed)}. ${priorBursts === 0 ? "Isolated cluster compared with the prior 3 days." : `Elevated volume seen on ${priorBursts + 1} of the past 4 days.`} ${corroborated ? `Corroborated across ${sources.length} room adapters.` : "Single-sensor observation."}`,
        formulaNote: `sliding_window_count(${thresholds.repeatedBurstWindowMin} min) ≥ ${minRequired} and daily robustZ = ${round2(baseZ)}`,
        supportingSources: sources,
        corroborated,
        suppressed: sup.suppressed,
        suppressionReason: sup.reason,
      });
    }
  }

  // 4. Overall daily activity frequency deviation (drop or spike)
  const eventRefs = cohort.days.map((d) => d.eventCount);
  const eventMed = median(eventRefs);
  const eventZ = robustZScore(targetDay.eventCount, eventRefs, 3);
  const eventIqr =
    (targetDay.isWeekend ? baseline.weekend.eventCount : baseline.weekday.eventCount).count >= 3
      ? (targetDay.isWeekend ? baseline.weekend.eventCount : baseline.weekday.eventCount).iqr
      : baseline.overall.eventCount.iqr;
  if (Math.abs(eventZ) >= thresholds.robustZThreshold) {
    const isDrop = eventZ < 0;
    const fType: AnomalyFinding["type"] = isDrop
      ? "activity_frequency_drop"
      : "activity_frequency_spike";
    const priorSimilar = recent3.filter((d) => {
      const z = robustZScore(d.eventCount, eventRefs, 3);
      return isDrop ? z <= -thresholds.robustZThreshold * 0.7 : z >= thresholds.robustZThreshold * 0.7;
    }).length;
    const sup = getSuppressionForContext(fType, activeContexts);
    const pct =
      eventMed > 0 ? Math.round(((targetDay.eventCount - eventMed) / eventMed) * 100) : 0;
    findings.push({
      id: `anom-${targetDay.localDate}-freq-${isDrop ? "drop" : "spike"}`,
      localDate: targetDay.localDate,
      timestamp: `${targetDay.localDate}T14:30:00.000Z`,
      type: fType,
      activityCategory: "daily_movement",
      severity: sup.suppressed ? "low" : Math.abs(eventZ) >= 3.5 ? "high" : "medium",
      title: isDrop
        ? `Lower overall daily activity (${pct}% vs baseline)`
        : `Unusually high daily activity (+${pct}% vs baseline)`,
      observedValue: targetDay.eventCount,
      observedUnit: "events",
      baselineMedian: round2(eventMed),
      baselineIqr: round2(eventIqr),
      robustZ: round2(eventZ),
      deviationPercent: pct,
      windowLabel: cohort.label,
      isIsolated: priorSimilar === 0,
      repeatCountInWindow: priorSimilar + 1,
      confidence: clamp(
        Math.round((58 + Math.min(28, Math.abs(eventZ) * 7)) * insufficientMultiplier * (sup.suppressed ? 0.55 : 1)),
        30,
        95
      ),
      explanation: `${targetDay.eventCount} total routine events recorded versus median ${round2(eventMed)} (IQR ±${round2(eventIqr / 2)}, robust z = ${round2(eventZ)}). ${priorSimilar === 0 ? "Isolated single-day shift." : `Appears across ${priorSimilar + 1} of the past 4 days.`}`,
      formulaNote: `|robustZ| = ${round2(Math.abs(eventZ))} ≥ threshold ${thresholds.robustZThreshold}`,
      supportingSources: targetDay.sourcesUsed.slice(0, 4),
      corroborated: targetDay.sourcesUsed.length >= thresholds.minCorroborationSources,
      suppressed: sup.suppressed,
      suppressionReason: sup.reason,
    });
  }

  // 5. Missing expected meal / kitchen activity
  const mealRefs = cohort.days.map((d) => d.mealCount);
  const mealMed = median(mealRefs);
  if (mealMed >= 2 && targetDay.mealCount < Math.max(1, mealMed - 1.5)) {
    const mealZ = robustZScore(targetDay.mealCount, mealRefs, 0.7);
    const sup = getSuppressionForContext("missing_expected_meal", activeContexts);
    const kitchenSources = [
      ...new Set(
        targetDayEvents
          .filter((e) =>
            ["kitchen_activity", "meal_preparation", "refrigerator_interaction"].includes(
              e.activityCategory
            )
          )
          .map((e) => e.sourceDevice)
      ),
    ];
    findings.push({
      id: `anom-${targetDay.localDate}-missing-meal`,
      localDate: targetDay.localDate,
      timestamp: `${targetDay.localDate}T13:00:00.000Z`,
      type: "missing_expected_meal",
      activityCategory: "meal_preparation",
      severity: sup.suppressed ? "low" : targetDay.mealCount === 0 ? "high" : "medium",
      title: `Fewer meal-preparation events (${targetDay.mealCount} vs ${round2(mealMed)} typical)`,
      observedValue: targetDay.mealCount,
      observedUnit: "events",
      baselineMedian: round2(mealMed),
      baselineIqr: round2(baseline.overall.mealCount.iqr),
      robustZ: round2(mealZ),
      deviationPercent: Math.round(((targetDay.mealCount - mealMed) / Math.max(1, mealMed)) * 100),
      windowLabel: cohort.label,
      isIsolated: recent3.every((d) => d.mealCount >= mealMed - 1),
      repeatCountInWindow: recent3.filter((d) => d.mealCount < mealMed - 1).length + 1,
      confidence: clamp(
        Math.round((56 + (targetDay.fridgeCount === 0 ? 18 : 8)) * insufficientMultiplier * (sup.suppressed ? 0.55 : 1)),
        25,
        90
      ),
      explanation: `Only ${targetDay.mealCount} meal-related kitchen/appliance event(s) observed versus typical ${round2(mealMed)} (fridge interactions: ${targetDay.fridgeCount}). Note: eating outside the home or cold snacks are not captured by kitchen adapters.`,
      formulaNote: `observed_meals (${targetDay.mealCount}) < baseline_median (${round2(mealMed)}) − 1.5; corroborated with refrigerator contact count.`,
      supportingSources:
        kitchenSources.length > 0 ? kitchenSources : ["Kitchen smart plug adapter", "Fridge contact adapter"],
      corroborated: targetDay.fridgeCount <= 1,
      suppressed: sup.suppressed,
      suppressionReason: sup.reason,
    });
  }

  // 6. Extended daytime inactivity (if not already captured as explicit critical event)
  if (explicitInactivityEvents.length === 0) {
    const gapRefs = cohort.days.map((d) => d.longestInactivityMinutes);
    const gapMed = median(gapRefs);
    const gapZ = robustZScore(targetDay.longestInactivityMinutes, gapRefs, 20);
    const upperFence =
      baseline.overall.longestInactivityMinutes.upperFence || gapMed + 60;
    if (
      targetDay.longestInactivityMinutes >= Math.max(150, upperFence) &&
      gapZ >= thresholds.robustZThreshold * 0.9
    ) {
      const priorLongGaps = recent3.filter(
        (d) => d.longestInactivityMinutes >= Math.max(150, upperFence) * 0.9
      ).length;
      const sup = getSuppressionForContext("extended_inactivity", activeContexts);
      findings.push({
        id: `anom-${targetDay.localDate}-extended-inactivity`,
        localDate: targetDay.localDate,
        timestamp: `${targetDay.localDate}T10:30:00.000Z`,
        type: "extended_inactivity",
        activityCategory: "sleep_rest",
        severity: sup.suppressed ? "low" : targetDay.longestInactivityMinutes >= 220 ? "high" : "medium",
        title: `Longer daytime stillness gap (${targetDay.longestInactivityMinutes} min)`,
        observedValue: targetDay.longestInactivityMinutes,
        observedUnit: "min",
        baselineMedian: round2(gapMed),
        baselineIqr: round2(baseline.overall.longestInactivityMinutes.iqr),
        robustZ: round2(gapZ),
        deviationPercent:
          gapMed > 0
            ? Math.round(((targetDay.longestInactivityMinutes - gapMed) / gapMed) * 100)
            : 0,
        windowLabel: cohort.label,
        isIsolated: priorLongGaps === 0,
        repeatCountInWindow: priorLongGaps + 1,
        confidence: clamp(
          Math.round((52 + Math.min(25, gapZ * 6)) * insufficientMultiplier * (sup.suppressed ? 0.55 : 1)),
          28,
          88
        ),
        explanation: `Longest daytime interval without sensor activity was ${targetDay.longestInactivityMinutes} min versus personal median ${Math.round(gapMed)} min (IQR upper fence ${Math.round(upperFence)} min). ${priorLongGaps === 0 ? "Isolated occurrence." : `Seen on ${priorLongGaps + 1} of the past 4 days.`} Could reflect a nap, reading, or away period.`,
        formulaNote: `gap ≥ max(150, Q3 + ${thresholds.iqrMultiplier}×IQR) and robustZ = ${round2(gapZ)}`,
        supportingSources: targetDay.sourcesUsed.slice(0, 3),
        corroborated: targetDay.sourcesUsed.length >= thresholds.minCorroborationSources,
        suppressed: sup.suppressed,
        suppressionReason: sup.reason,
      });
    }
  }

  // 7. Nighttime restlessness / unusual overnight visits (previously stubbed type)
  const nightRefs = priorSummaries.map((d) => d.nighttimeVisits);
  const nightMed = median(nightRefs);
  const nightZ = robustZScore(targetDay.nighttimeVisits, nightRefs, 0.7);
  if (
    targetDay.nighttimeVisits >= 2 &&
    targetDay.nighttimeVisits > nightMed + 1 &&
    nightZ >= thresholds.robustZThreshold * 0.85
  ) {
    const priorNightSpikes = recent3.filter((d) => d.nighttimeVisits >= 2).length;
    const nightSources = [
      ...new Set(
        targetDayEvents
          .filter(
            (e) =>
              (e.minuteOfDay < 300 || e.minuteOfDay >= 1380) &&
              ["bathroom_visit", "room_transition", "kitchen_activity"].includes(
                e.activityCategory
              )
          )
          .map((e) => e.sourceDevice)
      ),
    ];
    const sup = getSuppressionForContext("nighttime_restlessness", activeContexts);
    const corroborated = nightSources.length >= Math.min(2, thresholds.minCorroborationSources);
    findings.push({
      id: `anom-${targetDay.localDate}-nighttime-restlessness`,
      localDate: targetDay.localDate,
      timestamp:
        targetDayEvents.find((e) => e.minuteOfDay < 300)?.timestamp.toISOString() ??
        `${targetDay.localDate}T02:00:00.000Z`,
      type: "nighttime_restlessness",
      activityCategory: "bathroom_visit",
      severity: sup.suppressed ? "low" : targetDay.nighttimeVisits >= 3 ? "high" : "medium",
      title: `Unusual overnight activity (${targetDay.nighttimeVisits} visits)`,
      observedValue: targetDay.nighttimeVisits,
      observedUnit: "visits",
      baselineMedian: round2(nightMed),
      baselineIqr: round2(baseline.overall.nighttimeVisits.iqr),
      robustZ: round2(nightZ),
      deviationPercent:
        nightMed > 0
          ? Math.round(((targetDay.nighttimeVisits - nightMed) / nightMed) * 100)
          : 100,
      windowLabel: "23:00 – 05:00 local window",
      isIsolated: priorNightSpikes === 0,
      repeatCountInWindow: priorNightSpikes + 1,
      confidence: clamp(
        Math.round(
          (58 + Math.min(22, nightZ * 6) + (corroborated ? 10 : 0)) *
            insufficientMultiplier *
            (sup.suppressed ? 0.5 : 1)
        ),
        28,
        92
      ),
      explanation: `${targetDay.nighttimeVisits} overnight visits (23:00–05:00) occurred compared with personal median ${round2(nightMed)}. ${priorNightSpikes === 0 ? "Isolated night." : `Observed across ${priorNightSpikes + 1} of the past 4 nights.`} Overnight activity can reflect benign comfort breaks or restless sleep.`,
      formulaNote: `nighttimeVisits ≥ 2, > median + 1, robustZ = ${round2(nightZ)}`,
      supportingSources: nightSources.length ? nightSources : ["Bathroom PIR Presence"],
      corroborated,
      suppressed: sup.suppressed,
      suppressionReason: sup.reason,
    });
  }

  return findings;
}
