import type {
  AnomalyFinding,
  DailyActivitySummary,
  GeneratedAlertCandidate,
  LotarAnalysis,
  PersonalBaseline,
} from "@/lib/types";
import { formatMinutesToClock, formatShortDate } from "@/lib/utils";

export function buildHybridAlerts(params: {
  residentId: string;
  residentName: string;
  scenario: string;
  targetDay: DailyActivitySummary;
  baseline: PersonalBaseline;
  anomalies: AnomalyFinding[];
  lotar: LotarAnalysis;
}): GeneratedAlertCandidate[] {
  const { residentId, residentName, scenario, targetDay, baseline, anomalies, lotar } =
    params;
  const candidates: GeneratedAlertCandidate[] = [];

  // 1. Convert short-term anomalies & explicit critical events
  for (const a of anomalies) {
    let category: GeneratedAlertCandidate["category"] = "routine_deviation";
    let recommendedAction =
      "Consider a friendly check-in call to confirm today's schedule. Avoid assuming an emergency from one isolated shift.";

    if (a.type === "explicit_inactivity_event") {
      category = "critical_event";
      recommendedAction =
        "Attempt direct phone/intercom contact with the resident immediately. If unreachable, follow your family's agreed check-in plan (e.g., contacting a nearby neighbour or local responder manually). ElderCare does not automatically dial emergency services or unlock doors.";
    } else if (a.type === "repeated_activity_burst") {
      category = "repeated_anomaly";
      recommendedAction =
        "Check in warmly with the resident to ask how they are feeling today and whether they have visitors or experienced discomfort. Share with their clinician if the pattern recurs.";
    } else if (a.type === "delayed_wake") {
      recommendedAction =
        "Wait briefly or send a gentle morning check-in message if no kitchen/movement activity follows within 30 minutes. Ask if today's schedule changed.";
    } else if (a.type === "missing_expected_meal") {
      recommendedAction =
        "Confirm whether the resident ate out, had cold snacks, or had guests preparing meals before treating this as a concern.";
    } else if (a.type === "nighttime_restlessness") {
      category = a.isIsolated ? "routine_deviation" : "repeated_anomaly";
      recommendedAction =
        "Ask gently during your next call whether they slept comfortably last night. Share repeated overnight patterns with their clinician only with resident consent.";
    }

    const mitigationTags: string[] = [];
    if (a.corroborated) mitigationTags.push("Multi-source corroborated");
    if (a.isIsolated) mitigationTags.push("Isolated (non-persistent)");
    if (a.suppressed) mitigationTags.push("Context-filtered");
    if (baseline.sufficiency !== "established") {
      mitigationTags.push(`Baseline: ${baseline.sufficiency}`);
    }

    candidates.push({
      dedupeKey: `${residentId}:${scenario}:${a.id}`,
      residentId,
      category,
      severity: a.severity,
      title: a.title,
      relevantActivity: a.activityCategory,
      timestamp: new Date(a.timestamp),
      historicalComparison:
        a.observedUnit === "min_of_day"
          ? `Observed ${formatMinutesToClock(a.observedValue)} vs baseline median ${formatMinutesToClock(a.baselineMedian)} (IQR ±${Math.round(a.baselineIqr / 2)} min)`
          : `Observed ${a.observedValue} ${a.observedUnit.replace(/_/g, " ")} vs baseline median ${a.baselineMedian} (robust z = ${a.robustZ})`,
      confidence: a.confidence,
      reasonForDetection: a.explanation,
      supportingSensors: a.supportingSources,
      recommendedAction,
      mitigationTags,
      evidence: {
        type: a.type,
        robustZ: a.robustZ,
        observedValue: a.observedValue,
        observedUnit: a.observedUnit,
        baselineMedian: a.baselineMedian,
        baselineIqr: a.baselineIqr,
        deviationPercent: a.deviationPercent,
        windowLabel: a.windowLabel,
        formulaNote: a.formulaNote,
        simulated: true,
      },
      suppressed: a.suppressed,
      suppressionReason: a.suppressionReason,
    });
  }

  // 2. Convert LOTAR persistent / potential decline findings
  if (
    lotar.classification === "potential_long_term_decline" ||
    lotar.classification === "persistent_behavioural_deviation"
  ) {
    const activityTrend = lotar.metrics.find((m) => m.metric === "eventCount");
    const mealTrend = lotar.metrics.find((m) => m.metric === "mealCount");
    const wakeTrend = lotar.metrics.find((m) => m.metric === "wakeMinute");

    candidates.push({
      dedupeKey: `${residentId}:${scenario}:lotar:${lotar.recentWindowRange.end}:${lotar.classification}`,
      residentId,
      category: "long_term_trend",
      severity: lotar.classification === "potential_long_term_decline" ? "high" : "medium",
      title: `15-day update: ${lotar.classificationLabel}`,
      relevantActivity: "daily_movement",
      timestamp: new Date(`${targetDay.localDate}T12:30:00.000Z`),
      historicalComparison: `Recent ${lotar.windowDays}d (${formatShortDate(lotar.recentWindowRange.start)}–${formatShortDate(lotar.recentWindowRange.end)}): regularity ${lotar.regularityIndexPct}% vs baseline ${lotar.baselineRegularityPct}% (${lotar.regularityDeltaPct >= 0 ? "+" : ""}${lotar.regularityDeltaPct}%)`,
      confidence: lotar.confidence,
      reasonForDetection: `${lotar.classificationSummary} Activity ${activityTrend ? `${activityTrend.deltaPercent}%` : "shifted"}, meal prep ${mealTrend ? `${mealTrend.deltaPercent}%` : "shifted"}, wake drift ${wakeTrend ? `${wakeTrend.deltaAbsolute >= 0 ? "+" : ""}${wakeTrend.deltaAbsolute} min` : "0 min"}.`,
      supportingSensors: ["Multi-room aggregated 5-min timeline", "LOTAR 15-day sliding window"],
      recommendedAction:
        "Arrange an unhurried in-person or video check-in with the resident, review the 15-day trend chart together, and optionally share the structured non-diagnostic report with their healthcare professional (requires clinician_sharing consent).",
      mitigationTags: [
        `${lotar.windowDays}-day sliding window`,
        `${lotar.pctDaysOutsideIqr}% days outside IQR`,
        "Non-diagnostic trend",
      ],
      evidence: {
        classification: lotar.classification,
        regularityIndexPct: lotar.regularityIndexPct,
        baselineRegularityPct: lotar.baselineRegularityPct,
        pctDaysOutsideIqr: lotar.pctDaysOutsideIqr,
        persistentAnomalousDays: lotar.persistentAnomalousDays,
        confidenceFactors: lotar.confidenceFactors,
      },
      suppressed: false,
    });
  }

  // 3. Always emit a calming Positive Check-In when morning/meal routine completed normally
  const hasCriticalOrWakeDelay = anomalies.some(
    (a) =>
      !a.suppressed &&
      (a.type === "explicit_inactivity_event" || a.type === "delayed_wake")
  );
  if (!hasCriticalOrWakeDelay && targetDay.wakeMinute !== null) {
    candidates.push({
      dedupeKey: `${residentId}:${scenario}:positive:${targetDay.localDate}:morning`,
      residentId,
      category: "positive_check_in",
      severity: "positive",
      title: `Morning routine confirmed for ${residentName.split(" ")[0]}`,
      relevantActivity: "wake_up",
      timestamp: new Date(`${targetDay.localDate}T09:15:00.000Z`),
      historicalComparison: `Wake-up at ${formatMinutesToClock(targetDay.wakeMinute)} (typical median ${formatMinutesToClock(baseline.overall.wakeMinute.median || targetDay.wakeMinute)}) · ${targetDay.mealCount} meal prep cue(s) observed`,
      confidence: 92,
      reasonForDetection:
        "Observed wake-up timing and morning room activity align within this resident's personalized baseline interval.",
      supportingSensors: targetDay.sourcesUsed.slice(0, 3),
      recommendedAction:
        "No action needed. Positive check-ins give reassurance without creating alarm fatigue and can be muted in caregiver notification preferences.",
      mitigationTags: ["Positive reassurance", "Within personal IQR"],
      evidence: {
        wakeMinute: targetDay.wakeMinute,
        mealCount: targetDay.mealCount,
        regularityIndexPct: lotar.regularityIndexPct,
      },
      suppressed: false,
    });
  }

  return candidates;
}
