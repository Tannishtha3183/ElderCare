import { prisma } from "@/lib/db";
import {
  defaultThresholds,
  type ActivityCategory,
  type AnomalyFinding,
  type ContextTag,
  type DailyActivitySummary,
  type DataProvenance,
  type LotarAnalysis,
  type PersonalBaseline,
  type ScenarioId,
  type StoredEventLike,
  type SystemThresholds,
  type ConsentScope,
} from "@/lib/types";
import { buildDailySummaries, isConsentGranted } from "@/lib/ingestion/processor";
import { computePersonalBaseline } from "@/lib/ai/baseline";
import { detectShortTermAnomalies } from "@/lib/ai/anomaly";
import { runLotarAnalysis } from "@/lib/ai/lotar";
import { buildHybridAlerts } from "@/lib/ai/alerts";
import {
  generateSyntheticEventsForScenario,
  type SimulatedDeviceRef,
} from "@/lib/simulation/generator";

export async function getSystemThresholds(): Promise<SystemThresholds> {
  const row = await prisma.systemConfig.findUnique({ where: { id: "default" } });
  if (!row) return { ...defaultThresholds };
  return {
    robustZThreshold: row.robustZThreshold,
    iqrMultiplier: row.iqrMultiplier,
    delayedWakeMinutes: row.delayedWakeMinutes,
    repeatedBurstWindowMin: row.repeatedBurstWindowMin,
    repeatedBurstMinCount: row.repeatedBurstMinCount,
    lotarWindowDays: row.lotarWindowDays,
    minCorroborationSources: row.minCorroborationSources,
    aggregationIntervalMin: row.aggregationIntervalMin,
    showClinicalDisclaimer: row.showClinicalDisclaimer,
  };
}

/**
 * Multi-tenant safe threshold lookup: checks resident-specific config first,
 * falling back to read-only global SystemConfig defaults.
 * Guarantees changes in one household NEVER affect another resident/household.
 */
export async function getResidentThresholds(
  residentId: string
): Promise<SystemThresholds> {
  const row = await prisma.residentThresholdConfig.findUnique({
    where: { residentId },
  });
  if (row) {
    return {
      robustZThreshold: row.robustZThreshold,
      iqrMultiplier: row.iqrMultiplier,
      delayedWakeMinutes: row.delayedWakeMinutes,
      repeatedBurstWindowMin: row.repeatedBurstWindowMin,
      repeatedBurstMinCount: row.repeatedBurstMinCount,
      lotarWindowDays: row.lotarWindowDays,
      minCorroborationSources: row.minCorroborationSources,
      aggregationIntervalMin: row.aggregationIntervalMin,
      showClinicalDisclaimer: row.showClinicalDisclaimer,
    };
  }
  return getSystemThresholds();
}

export interface InterpretationLayers {
  observedEvents: {
    localDate: string | null;
    totalEventsToday: number;
    wakeMinute: number | null;
    mealCount: number;
    bathroomCount: number;
    nighttimeVisits: number;
    longestInactivityMinutes: number;
    dataCompletenessPct: number;
    provenanceBreakdown: Record<DataProvenance, number>;
  };
  computedDeviations: Array<{
    id: string;
    type: string;
    metric: string;
    observedValue: number;
    baselineMedian: number;
    baselineIqr: number;
    robustZ: number;
    isIsolated: boolean;
    repeatCountInWindow: number;
  }>;
  modelInterpretations: {
    lotarClassification: string;
    lotarLabel: string;
    lotarConfidence: number;
    suppressedDeviationsCount: number;
    uncertaintyNote: string;
    nonDiagnosticStatement: string;
  };
  humanReviewedConclusions: Array<{
    alertId: string;
    title: string;
    status: string;
    contextLabel: string | null;
    resolutionNote: string | null;
    handledAt: string | null;
  }>;
}

export interface ResidentAnalysisBundle {
  residentId: string;
  residentCode: string;
  residentName: string;
  timezone: string;
  activeScenario: ScenarioId;
  activeContexts: ContextTag[];
  thresholds: SystemThresholds;
  summaries: DailyActivitySummary[];
  targetDay: DailyActivitySummary | null;
  baseline: PersonalBaseline;
  anomalies: AnomalyFinding[];
  lotar: LotarAnalysis;
  consentFlags: Record<string, boolean>;
  disabledDevicesCount: number;
  dataProvenanceBreakdown: Record<DataProvenance, number>;
  interpretationLayers: InterpretationLayers;
}

export function safeJsonParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export async function computeResidentAnalysis(
  residentId: string,
  options?: {
    windowDaysOverride?: number;
    targetDateOverride?: string;
    includeDisabledDevices?: boolean;
  }
): Promise<ResidentAnalysisBundle | null> {
  const resident = await prisma.resident.findUnique({
    where: { id: residentId },
    include: {
      consents: true,
      devices: true,
    },
  });
  if (!resident) return null;

  const thresholds = await getResidentThresholds(residentId);
  const windowDays = options?.windowDaysOverride ?? thresholds.lotarWindowDays;
  const activeContexts = safeJsonParse<ContextTag[]>(resident.activeContextJson, []);

  const consentFlags: Record<string, boolean> = {};
  for (const c of resident.consents) {
    consentFlags[c.scope] = c.granted;
  }

  const disabledDeviceIds = new Set(
    resident.devices.filter((d) => !d.enabled).map((d) => d.id)
  );
  const allowMedication = isConsentGranted(resident.consents, "medication_log");
  const allowRoutine = isConsentGranted(resident.consents, "routine_monitoring");
  const allowLotar = isConsentGranted(resident.consents, "lotar_trends");

  const rawEvents = allowRoutine
    ? await prisma.sensorEvent.findMany({
        where: { residentId },
        orderBy: { timestamp: "asc" },
      })
    : [];

  const filteredEvents: StoredEventLike[] = rawEvents
    .filter((e) => {
      if (!options?.includeDisabledDevices && e.deviceId && disabledDeviceIds.has(e.deviceId)) {
        return false;
      }
      if (e.activityCategory === "medication_routine" && !allowMedication) {
        return false;
      }
      return true;
    })
    .map((e) => ({
      eventId: e.eventId,
      residentId: e.residentId,
      deviceId: e.deviceId,
      timestamp: e.timestamp,
      localDate: e.localDate,
      minuteOfDay: e.minuteOfDay,
      bucket5Min: e.bucket5Min,
      eventType: e.eventType,
      activityCategory: e.activityCategory as ActivityCategory,
      sourceDevice: e.sourceDevice,
      sourceType: e.sourceType,
      room: e.room,
      durationSeconds: e.durationSeconds,
      confidence: e.confidence,
      provenance: e.provenance as DataProvenance,
      consentScope: e.consentScope as ConsentScope,
      scenarioTag: e.scenarioTag,
      metadataJson: e.metadataJson,
    }));

  const dataProvenanceBreakdown: Record<DataProvenance, number> = {
    simulated: 0,
    manual_entry: 0,
    consented_integration: 0,
  };
  for (const e of filteredEvents) {
    dataProvenanceBreakdown[e.provenance] =
      (dataProvenanceBreakdown[e.provenance] ?? 0) + 1;
  }

  const summaries = buildDailySummaries(filteredEvents, resident.timezone);
  const targetDay = options?.targetDateOverride
    ? summaries.find((s) => s.localDate === options.targetDateOverride) ??
      summaries[summaries.length - 1] ??
      null
    : summaries[summaries.length - 1] ?? null;

  // Build baseline from prior historical days (excluding targetDay so short-term anomalies don't pollute baseline)
  const priorSummaries = targetDay
    ? summaries.filter((s) => s.localDate < targetDay.localDate)
    : [];
  const baselineSource = priorSummaries.length >= 3 ? priorSummaries : summaries;
  const baseline = computePersonalBaseline(
    residentId,
    baselineSource,
    thresholds.iqrMultiplier
  );

  const allowAnomaly = isConsentGranted(resident.consents, "anomaly_analysis");
  const targetDayEvents = targetDay
    ? filteredEvents.filter((e) => e.localDate === targetDay.localDate)
    : [];

  const anomalies =
    allowAnomaly && targetDay
      ? detectShortTermAnomalies({
          targetDay,
          targetDayEvents,
          priorSummaries,
          baseline,
          thresholds,
          activeContexts,
        })
      : [];

  const lotar = allowLotar
    ? runLotarAnalysis(
        residentId,
        summaries,
        baseline,
        windowDays,
        thresholds.iqrMultiplier
      )
    : runLotarAnalysis(residentId, [], baseline, windowDays, thresholds.iqrMultiplier);

  const reviewedAlerts = await prisma.alert.findMany({
    where: {
      residentId,
      status: { in: ["acknowledged", "resolved", "snoozed", "expected"] },
    },
    orderBy: { handledAt: "desc" },
    take: 15,
    select: {
      id: true,
      title: true,
      status: true,
      contextLabel: true,
      resolutionNote: true,
      handledAt: true,
    },
  });

  const interpretationLayers: InterpretationLayers = {
    observedEvents: {
      localDate: targetDay?.localDate ?? null,
      totalEventsToday: targetDay?.eventCount ?? 0,
      wakeMinute: targetDay?.wakeMinute ?? null,
      mealCount: targetDay?.mealCount ?? 0,
      bathroomCount: targetDay?.bathroomCount ?? 0,
      nighttimeVisits: targetDay?.nighttimeVisits ?? 0,
      longestInactivityMinutes: targetDay?.longestInactivityMinutes ?? 0,
      dataCompletenessPct: targetDay?.dataCompletenessPct ?? 0,
      provenanceBreakdown: dataProvenanceBreakdown,
    },
    computedDeviations: anomalies.map((a) => ({
      id: a.id,
      type: a.type,
      metric: a.activityCategory,
      observedValue: a.observedValue,
      baselineMedian: a.baselineMedian,
      baselineIqr: a.baselineIqr,
      robustZ: a.robustZ,
      isIsolated: a.isIsolated,
      repeatCountInWindow: a.repeatCountInWindow,
    })),
    modelInterpretations: {
      lotarClassification: lotar.classification,
      lotarLabel: lotar.classificationLabel,
      lotarConfidence: lotar.confidence,
      suppressedDeviationsCount: anomalies.filter((a) => a.suppressed).length,
      uncertaintyNote: baseline.sufficiencyNote,
      nonDiagnosticStatement:
        "Statistical model interpretations summarize routine regularity only and never constitute a medical diagnosis.",
    },
    humanReviewedConclusions: reviewedAlerts.map((a) => ({
      alertId: a.id,
      title: a.title,
      status: a.status,
      contextLabel: a.contextLabel,
      resolutionNote: a.resolutionNote,
      handledAt: a.handledAt?.toISOString() ?? null,
    })),
  };

  return {
    residentId: resident.id,
    residentCode: resident.code,
    residentName: resident.name,
    timezone: resident.timezone,
    activeScenario: resident.activeScenario as ScenarioId,
    activeContexts,
    thresholds,
    summaries,
    targetDay,
    baseline,
    anomalies,
    lotar,
    consentFlags,
    disabledDevicesCount: disabledDeviceIds.size,
    dataProvenanceBreakdown,
    interpretationLayers,
  };
}

/**
 * Re-runs the full analysis pipeline and synchronizes alerts in SQLite.
 * Preserves existing caregiver handling decisions (acknowledged/resolved/snoozed/expected).
 */
export async function syncResidentAlerts(
  residentId: string,
  options?: { clearScenarioAlerts?: boolean }
): Promise<ResidentAnalysisBundle | null> {
  const analysis = await computeResidentAnalysis(residentId);
  if (!analysis) return null;
  if (!analysis.targetDay) {
    // If routine_monitoring consent was revoked, clear untriaged open alerts cleanly
    if (analysis.consentFlags.routine_monitoring === false) {
      await prisma.alert.deleteMany({ where: { residentId, status: "open" } });
    }
    return analysis;
  }

  if (options?.clearScenarioAlerts) {
    await prisma.alert.deleteMany({
      where: { residentId },
    });
  }

  const candidates = buildHybridAlerts({
    residentId: analysis.residentId,
    residentName: analysis.residentName,
    scenario: analysis.activeScenario,
    targetDay: analysis.targetDay,
    baseline: analysis.baseline,
    anomalies: analysis.anomalies,
    lotar: analysis.lotar,
  });

  // Ensure alerts respect caregiver_alerts consent (positive & routine notifications)
  const allowCaregiverAlerts = analysis.consentFlags.caregiver_alerts !== false;
  const effectiveCandidates = allowCaregiverAlerts
    ? candidates
    : candidates.filter((c) => c.category === "critical_event");

  // ARCHITECTURAL FIX: Reconcile stale OPEN (untriaged) alerts that no longer fire under
  // updated thresholds, disabled devices, context flags, or revoked consent scopes.
  // Existing triaged alerts (acknowledged/resolved/snoozed/expected) are preserved.
  const activeKeys = new Set(effectiveCandidates.map((c) => c.dedupeKey));
  if (!options?.clearScenarioAlerts) {
    const existingOpen = await prisma.alert.findMany({
      where: { residentId, status: "open" },
      select: { id: true, dedupeKey: true },
    });
    const staleIds = existingOpen
      .filter((a) => !activeKeys.has(a.dedupeKey))
      .map((a) => a.id);
    if (staleIds.length > 0) {
      await prisma.alert.deleteMany({ where: { id: { in: staleIds } } });
    }
  }

  for (const c of effectiveCandidates) {
    await prisma.alert.upsert({
      where: { dedupeKey: c.dedupeKey },
      create: {
        dedupeKey: c.dedupeKey,
        residentId: c.residentId,
        category: c.category,
        severity: c.severity,
        status: "open",
        title: c.title,
        relevantActivity: c.relevantActivity,
        timestamp: c.timestamp,
        historicalComparison: c.historicalComparison,
        confidence: c.confidence,
        reasonForDetection: c.reasonForDetection,
        supportingSensorsJson: JSON.stringify(c.supportingSensors),
        recommendedAction: c.recommendedAction,
        mitigationTagsJson: JSON.stringify(c.mitigationTags),
        evidenceJson: JSON.stringify(c.evidence),
        suppressed: c.suppressed,
        suppressionReason: c.suppressionReason ?? null,
      },
      update: {
        severity: c.severity,
        title: c.title,
        historicalComparison: c.historicalComparison,
        confidence: c.confidence,
        reasonForDetection: c.reasonForDetection,
        supportingSensorsJson: JSON.stringify(c.supportingSensors),
        recommendedAction: c.recommendedAction,
        mitigationTagsJson: JSON.stringify(c.mitigationTags),
        evidenceJson: JSON.stringify(c.evidence),
        suppressed: c.suppressed,
        suppressionReason: c.suppressionReason ?? null,
      },
    });
  }

  // Update resident monitoring status strictly from active non-suppressed open alerts
  const openCritical = effectiveCandidates.some(
    (c) => !c.suppressed && (c.severity === "critical" || c.severity === "high")
  );
  const openMedium = effectiveCandidates.some(
    (c) => !c.suppressed && c.severity === "medium"
  );
  await prisma.resident.update({
    where: { id: residentId },
    data: {
      monitoringStatus: openCritical
        ? "attention"
        : openMedium
          ? "review"
          : "active",
    },
  });

  return analysis;
}

/**
 * Replaces simulated events for a resident with a fresh deterministic 30-day
 * dataset for the chosen scenario, preserving manual_entry events, and re-runs alerts.
 */
export async function applyScenarioToResident(
  residentId: string,
  scenario: ScenarioId,
  options?: { newSeed?: number; preserveManual?: boolean }
): Promise<ResidentAnalysisBundle | null> {
  const resident = await prisma.resident.findUnique({
    where: { id: residentId },
    include: { devices: true },
  });
  if (!resident) return null;

  const seed = options?.newSeed ?? resident.simulationSeed;
  const devicesRef: SimulatedDeviceRef[] = resident.devices
    .filter((d) => !d.isFutureAdapter)
    .map((d) => ({
      id: d.id,
      deviceType: d.deviceType as SimulatedDeviceRef["deviceType"],
      name: d.name,
      room: d.room,
    }));

  const events = generateSyntheticEventsForScenario({
    residentId: resident.id,
    residentCode: resident.code,
    scenario,
    seed,
    devices: devicesRef,
    totalDays: 30,
    endLocalDate: new Date().toLocaleDateString("en-CA", {
      timeZone: resident.timezone || "Asia/Kolkata",
    }),
    timezone: resident.timezone || "Asia/Kolkata",
  });

  // Wrap scenario replacement inside an atomic transaction so partial writes cannot occur
  const latestByDevice = new Map<string, Date>();
  for (const e of events) {
    if (!e.deviceId) continue;
    const prev = latestByDevice.get(e.deviceId);
    if (!prev || e.timestamp > prev) {
      latestByDevice.set(e.deviceId, e.timestamp);
    }
  }

  await prisma.$transaction(async (tx) => {
    await tx.sensorEvent.deleteMany({
      where: {
        residentId: resident.id,
        ...(options?.preserveManual ? { provenance: "simulated" } : {}),
      },
    });
    const chunkSize = 400;
    for (let i = 0; i < events.length; i += chunkSize) {
      await tx.sensorEvent.createMany({
        data: events.slice(i, i + chunkSize),
      });
    }
    for (const [deviceId, ts] of latestByDevice.entries()) {
      await tx.device.update({
        where: { id: deviceId },
        data: { lastEventAt: ts },
      });
    }
    await tx.resident.update({
      where: { id: resident.id },
      data: {
        activeScenario: scenario,
        simulationSeed: seed,
        lastSimulatedAt: new Date(),
      },
    });
  });

  return syncResidentAlerts(resident.id, { clearScenarioAlerts: true });
}
