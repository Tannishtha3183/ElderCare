import { describe, expect, it } from "vitest";
import {
  buildDailySummaries,
  deduplicateAndAlignEvents,
  validateAndNormalizeEvent,
} from "@/lib/ingestion/processor";
import { computePersonalBaseline } from "@/lib/ai/baseline";
import { detectShortTermAnomalies } from "@/lib/ai/anomaly";
import { runLotarAnalysis } from "@/lib/ai/lotar";
import { buildHybridAlerts } from "@/lib/ai/alerts";
import { generateSyntheticEventsForScenario } from "@/lib/simulation/generator";
import { defaultThresholds, type StoredEventLike } from "@/lib/types";

const MOCK_DEVICES = [
  { id: "d1", deviceType: "bed_pressure" as const, name: "Bed Pad", room: "Bedroom" },
  { id: "d2", deviceType: "pir_motion" as const, name: "Hallway PIR", room: "Hallway" },
  { id: "d3", deviceType: "pir_motion" as const, name: "Bathroom PIR", room: "Bathroom" },
  { id: "d4", deviceType: "pir_motion" as const, name: "Living PIR", room: "Living Room" },
  { id: "d5", deviceType: "pir_motion" as const, name: "Kitchen PIR", room: "Kitchen" },
  { id: "d6", deviceType: "fridge_contact" as const, name: "Fridge Contact", room: "Kitchen" },
  { id: "d7", deviceType: "smart_plug" as const, name: "Kettle Plug", room: "Kitchen" },
  { id: "d8", deviceType: "door_contact" as const, name: "Front Door", room: "Front Door" },
  { id: "d9", deviceType: "medication_dispenser" as const, name: "Med Dispenser", room: "Kitchen" },
];

function runFullPipeline(scenario: Parameters<typeof generateSyntheticEventsForScenario>[0]["scenario"], activeContexts: Parameters<typeof detectShortTermAnomalies>[0]["activeContexts"] = []) {
  const raw = generateSyntheticEventsForScenario({
    residentId: "res-test",
    residentCode: "RES-01",
    scenario,
    seed: 202601,
    devices: MOCK_DEVICES,
    totalDays: 30,
    endLocalDate: "2026-12-30",
  });
  const stored = raw as unknown as StoredEventLike[];
  const summaries = buildDailySummaries(stored, "Asia/Kolkata");
  const targetDay = summaries[summaries.length - 1];
  const priorSummaries = summaries.slice(0, -1);
  const baseline = computePersonalBaseline("res-test", priorSummaries, 1.5);
  const targetDayEvents = stored.filter((e) => e.localDate === targetDay.localDate);
  const anomalies = detectShortTermAnomalies({
    targetDay,
    targetDayEvents,
    priorSummaries,
    baseline,
    thresholds: defaultThresholds,
    activeContexts,
  });
  const lotar = runLotarAnalysis("res-test", summaries, baseline, 15, 1.5);
  const alerts = buildHybridAlerts({
    residentId: "res-test",
    residentName: "Lakshmi Iyer",
    scenario,
    targetDay,
    baseline,
    anomalies,
    lotar,
  });
  return { raw, summaries, targetDay, baseline, anomalies, lotar, alerts };
}

describe("Sensor-agnostic ingestion & temporal processing", () => {
  it("validates and buckets a valid normalized event into a 5-min slot", () => {
    const res = validateAndNormalizeEvent(
      {
        eventId: "EVT-TEST-001",
        residentId: "res-1",
        timestamp: "2026-12-30T07:12:00+05:30",
        eventType: "kettle_power_on",
        activityCategory: "meal_preparation",
        sourceDevice: "Kettle Plug",
        sourceType: "smart_plug",
        room: "Kitchen",
        confidence: 0.94,
        provenance: "simulated",
        consentScope: "routine_monitoring",
      },
      "Asia/Kolkata",
      5
    );
    expect(res.valid).toBe(true);
    expect(res.data?.localDate).toBe("2026-12-30");
    expect(res.data?.minuteOfDay).toBe(432);
    expect(res.data?.bucket5Min).toBe(86);
  });

  it("blocks passive PIR motion sensors from asserting medication_routine", () => {
    const res = validateAndNormalizeEvent({
      eventId: "EVT-BAD-MED",
      residentId: "res-1",
      timestamp: "2026-12-30T08:00:00Z",
      eventType: "motion_near_cabinet",
      activityCategory: "medication_routine",
      sourceDevice: "Kitchen PIR",
      sourceType: "pir_motion",
      room: "Kitchen",
      confidence: 0.8,
      provenance: "simulated",
      consentScope: "medication_log",
    });
    expect(res.valid).toBe(false);
    expect(res.errors?.[0]).toContain("medication_routine");
  });

  it("deduplicates repeated events inside a 15-second jitter window", () => {
    const baseTs = Date.parse("2026-12-30T07:00:00Z");
    const events: StoredEventLike[] = [
      {
        eventId: "E1",
        residentId: "res-1",
        timestamp: new Date(baseTs),
        localDate: "2026-12-30",
        minuteOfDay: 420,
        bucket5Min: 84,
        eventType: "motion",
        activityCategory: "daily_movement",
        sourceDevice: "Hallway PIR",
        sourceType: "pir_motion",
        room: "Hallway",
        durationSeconds: 30,
        confidence: 0.9,
        provenance: "simulated",
        consentScope: "routine_monitoring",
      },
      {
        eventId: "E2",
        residentId: "res-1",
        timestamp: new Date(baseTs + 8_000),
        localDate: "2026-12-30",
        minuteOfDay: 420,
        bucket5Min: 84,
        eventType: "motion",
        activityCategory: "daily_movement",
        sourceDevice: "Hallway PIR",
        sourceType: "pir_motion",
        room: "Hallway",
        durationSeconds: 30,
        confidence: 0.9,
        provenance: "simulated",
        consentScope: "routine_monitoring",
      },
    ];
    const aligned = deduplicateAndAlignEvents(events);
    expect(aligned).toHaveLength(1);
  });
});

describe("Deterministic synthetic simulator & 5-scenario AI pipeline", () => {
  it("produces identical reproducible outputs for the same seed and scenario", () => {
    const runA = runFullPipeline("delayed_routine");
    const runB = runFullPipeline("delayed_routine");
    expect(runA.raw.length).toBe(runB.raw.length);
    expect(runA.anomalies.map((a) => a.robustZ)).toEqual(
      runB.anomalies.map((a) => a.robustZ)
    );
    expect(runA.lotar.regularityIndexPct).toBe(runB.lotar.regularityIndexPct);
  });

  it("Normal routine yields no active anomalies and emits positive check-in", () => {
    const { baseline, anomalies, lotar, alerts } = runFullPipeline("normal_routine");
    expect(baseline.sufficiency).toBe("established");
    expect(anomalies.filter((a) => !a.suppressed)).toHaveLength(0);
    expect(lotar.classification).toBe("temporary_variation");
    expect(alerts.some((a) => a.category === "positive_check_in")).toBe(true);
  });

  it("Delayed morning routine flags delayed_wake with explanation and robustZ", () => {
    const { anomalies, lotar } = runFullPipeline("delayed_routine");
    const wake = anomalies.find((a) => a.type === "delayed_wake");
    expect(wake).toBeDefined();
    expect(wake?.explanation.length).toBeGreaterThan(20);
    expect(wake?.robustZ).toBeGreaterThan(2.5);
    expect(lotar.classification).not.toBe("potential_long_term_decline");
  });

  it("Repeated activity detects bathroom cluster burst with multi-source corroboration", () => {
    const { anomalies } = runFullPipeline("repeated_activity");
    const burst = anomalies.find((a) => a.type === "repeated_activity_burst");
    expect(burst).toBeDefined();
    expect(burst?.corroborated).toBe(true);
    expect(burst?.observedValue).toBeGreaterThanOrEqual(4);
  });

  it("Gradual 15-day decline triggers LOTAR potential_long_term_decline", () => {
    const { lotar, alerts } = runFullPipeline("gradual_decline");
    expect(lotar.classification).toBe("potential_long_term_decline");
    expect(lotar.regularityDeltaPct).toBeLessThan(0);
    expect(alerts.some((a) => a.category === "long_term_trend")).toBe(true);
  });

  it("Unexpected inactivity creates a critical_event requiring human action only", () => {
    const { anomalies, alerts } = runFullPipeline("unexpected_inactivity");
    const crit = anomalies.find((a) => a.type === "explicit_inactivity_event");
    expect(crit).toBeDefined();
    const alert = alerts.find((a) => a.category === "critical_event");
    expect(alert).toBeDefined();
    expect(alert?.recommendedAction.toLowerCase()).toContain("does not automatically");
  });

  it("False-positive mitigation suppresses expected deviations under context flags", () => {
    const delayedWithRest = runFullPipeline("delayed_routine", ["rest_day"]);
    const wake = delayedWithRest.anomalies.find((a) => a.type === "delayed_wake");
    expect(wake?.suppressed).toBe(true);
    expect(wake?.suppressionReason?.toLowerCase()).toContain("rest day");

    const burstWithVisitors = runFullPipeline("repeated_activity", ["visitors"]);
    const burst = burstWithVisitors.anomalies.find((a) => a.type === "repeated_activity_burst");
    expect(burst?.suppressed).toBe(true);
    expect(burst?.suppressionReason?.toLowerCase()).toContain("guests");
  });

  it("Reports insufficient baseline sufficiency honestly when <7 days exist", () => {
    const shortRaw = generateSyntheticEventsForScenario({
      residentId: "res-short",
      residentCode: "RES-01",
      scenario: "normal_routine",
      seed: 123,
      devices: MOCK_DEVICES,
      totalDays: 5,
    }) as unknown as StoredEventLike[];
    const sums = buildDailySummaries(shortRaw);
    const baseline = computePersonalBaseline("res-short", sums);
    expect(baseline.sufficiency).toBe("insufficient");
  });

  it("Detects nighttime restlessness and suppresses it when visitors context is active", () => {
    const raw = generateSyntheticEventsForScenario({
      residentId: "res-night",
      residentCode: "RES-01",
      scenario: "gradual_decline",
      seed: 202601,
      devices: MOCK_DEVICES,
      totalDays: 30,
      endLocalDate: "2026-12-30",
    }) as unknown as StoredEventLike[];
    const summaries = buildDailySummaries(raw, "Asia/Kolkata");
    const targetDay = summaries[summaries.length - 1];
    const priorSummaries = summaries.slice(0, -1);
    const baseline = computePersonalBaseline("res-night", priorSummaries, 1.5);
    const targetDayEvents = raw.filter((e) => e.localDate === targetDay.localDate);

    // Inject an unambiguous 3-visit overnight cluster on the target day
    const injected: StoredEventLike[] = [0, 1, 2].map((i) => ({
      eventId: `NIGHT-TEST-${i}`,
      residentId: "res-night",
      timestamp: new Date(`2026-12-29T${20 + i}:10:00.000Z`), // ~01:40..03:40 IST
      localDate: targetDay.localDate,
      minuteOfDay: 100 + i * 50,
      bucket5Min: Math.floor((100 + i * 50) / 5),
      eventType: "nighttime_bathroom_visit",
      activityCategory: "bathroom_visit",
      sourceDevice: "Bathroom PIR",
      sourceType: "pir_motion",
      room: "Bathroom",
      durationSeconds: 180,
      confidence: 0.92,
      provenance: "simulated",
      consentScope: "routine_monitoring",
    }));

    const modifiedSummary = {
      ...targetDay,
      nighttimeVisits: 3,
    };

    const active = detectShortTermAnomalies({
      targetDay: modifiedSummary,
      targetDayEvents: [...targetDayEvents, ...injected],
      priorSummaries,
      baseline,
      thresholds: defaultThresholds,
      activeContexts: [],
    });
    const night = active.find((a) => a.type === "nighttime_restlessness");
    expect(night).toBeDefined();
    expect(night?.suppressed).toBe(false);

    const suppressed = detectShortTermAnomalies({
      targetDay: modifiedSummary,
      targetDayEvents: [...targetDayEvents, ...injected],
      priorSummaries,
      baseline,
      thresholds: defaultThresholds,
      activeContexts: ["visitors"],
    });
    expect(
      suppressed.find((a) => a.type === "nighttime_restlessness")?.suppressed
    ).toBe(true);
  });

  it("Generates accurate UTC epochs for non-IST timezones", () => {
    const nyEvents = generateSyntheticEventsForScenario({
      residentId: "res-ny",
      residentCode: "RES-01",
      scenario: "normal_routine",
      seed: 42,
      devices: MOCK_DEVICES,
      totalDays: 1,
      endLocalDate: "2026-07-15",
      timezone: "America/New_York",
    });
    const wake = nyEvents.find((e) => e.activityCategory === "wake_up");
    expect(wake).toBeDefined();
    // 06:45 EDT (UTC-4) => ~10:45 UTC (around hour 10-11, NOT 01:15 UTC)
    expect(wake!.timestamp.getUTCHours()).toBeGreaterThanOrEqual(10);
    expect(wake!.timestamp.getUTCHours()).toBeLessThanOrEqual(11);
  });
});
