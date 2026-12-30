import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { canManageResidentSettings, writeAuditLog } from "@/lib/auth/session";
import { jsonError, requireApiUser } from "@/lib/api-helpers";
import { applyScenarioToResident, syncResidentAlerts } from "@/lib/pipeline";
import { SCENARIO_IDS, type ScenarioId } from "@/lib/types";
import { getLocalDateParts } from "@/lib/utils";
import { checkRateLimit, getClientRateKey } from "@/lib/security/rate-limit";

const demoActionSchema = z.object({
  residentId: z.string().min(1),
  action: z.enum(["apply_scenario", "reset_scenario", "generate_sample_burst", "recalculate"]),
  scenario: z.enum(SCENARIO_IDS).optional(),
});

const DEFAULT_SCENARIO_BY_CODE: Record<string, ScenarioId> = {
  "RES-01": "normal_routine",
  "RES-02": "delayed_routine",
  "RES-03": "gradual_decline",
  "RES-04": "repeated_activity",
};

/**
 * Explicitly guarded Demonstration Mode controller.
 * Never active when ENABLE_DEMO_AUTH === "false".
 * Only touches clearly stamped provenance: "simulated" synthetic records.
 */
export async function POST(req: NextRequest) {
  if (process.env.ENABLE_DEMO_AUTH === "false") {
    return jsonError("Demonstration mode is disabled in production.", 403);
  }

  const auth = await requireApiUser(req, { mutation: true });
  if ("error" in auth) return auth.error;

  const rl = checkRateLimit(getClientRateKey(req, "demo-action", auth.user.id), 30, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many demonstration actions. Please wait a moment." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return jsonError("Invalid JSON payload.", 400);
  }
  const parsed = demoActionSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError("Invalid demo action payload.", 400, parsed.error.issues);
  }

  const canManage = await canManageResidentSettings(auth.user, parsed.data.residentId);
  if (!canManage) {
    return jsonError(
      "Only the resident or primary caregiver for this household can run demo controls.",
      403
    );
  }

  const resident = await prisma.resident.findUnique({
    where: { id: parsed.data.residentId },
    include: { devices: { where: { isFutureAdapter: false, enabled: true } } },
  });
  if (!resident) return jsonError("Resident not found.", 404);

  const simConsent = await prisma.consentSetting.findUnique({
    where: {
      residentId_scope: {
        residentId: resident.id,
        scope: "synthetic_simulation",
      },
    },
  });
  if (simConsent && !simConsent.granted) {
    return jsonError(
      "Synthetic simulation is paused in this resident's Consent & Privacy Centre.",
      403
    );
  }

  if (parsed.data.action === "apply_scenario") {
    const scenario = parsed.data.scenario ?? "normal_routine";
    const analysis = await applyScenarioToResident(resident.id, scenario, {
      preserveManual: false,
    });
    await writeAuditLog({
      actor: auth.user,
      action: "DEMO_SCENARIO_APPLIED",
      resourceType: "resident",
      resourceId: resident.id,
      residentId: resident.id,
      outcome: "success",
      details: { scenario, simulated: true },
    });
    return NextResponse.json({
      ok: true,
      action: "apply_scenario",
      scenario,
      message: `Regenerated 30 days of synthetic events for '${scenario}' and recalculated insights.`,
      analysis,
    });
  }

  if (parsed.data.action === "reset_scenario") {
    const defaultScenario =
      DEFAULT_SCENARIO_BY_CODE[resident.code] ?? "normal_routine";
    const analysis = await applyScenarioToResident(resident.id, defaultScenario, {
      preserveManual: false,
    });
    await writeAuditLog({
      actor: auth.user,
      action: "DEMO_SCENARIO_RESET",
      resourceType: "resident",
      resourceId: resident.id,
      residentId: resident.id,
      outcome: "success",
      details: { resetTo: defaultScenario, simulated: true },
    });
    return NextResponse.json({
      ok: true,
      action: "reset_scenario",
      scenario: defaultScenario,
      message: `Restored ${resident.name} to default '${defaultScenario}' scenario.`,
      analysis,
    });
  }

  if (parsed.data.action === "generate_sample_burst") {
    const now = new Date();
    const parts = getLocalDateParts(now, resident.timezone || "Asia/Kolkata");
    const baseTag = Date.now();
    const templates = [
      { type: "bathroom_entry", cat: "bathroom_visit", room: "Bathroom", dType: "pir_motion", offsetMin: -42 },
      { type: "hallway_walk", cat: "room_transition", room: "Hallway", dType: "pir_motion", offsetMin: -28 },
      { type: "bathroom_entry", cat: "bathroom_visit", room: "Bathroom", dType: "pir_motion", offsetMin: -14 },
      { type: "kitchen_presence", cat: "kitchen_activity", room: "Kitchen", dType: "pir_motion", offsetMin: -3 },
    ];

    const createdIds: string[] = [];
    await prisma.$transaction(async (tx) => {
      for (let i = 0; i < templates.length; i++) {
        const t = templates[i];
        const ts = new Date(now.getTime() + t.offsetMin * 60_000);
        const lp = getLocalDateParts(ts, resident.timezone || "Asia/Kolkata");
        const dev = resident.devices.find(
          (d) => d.deviceType === t.dType && d.room === t.room
        );
        const eventId = `DEMO-BURST-${resident.code}-${baseTag}-${i + 1}`;
        await tx.sensorEvent.create({
          data: {
            eventId,
            residentId: resident.id,
            deviceId: dev?.id ?? null,
            timestamp: ts,
            localDate: lp.localDate,
            minuteOfDay: lp.minuteOfDay,
            bucket5Min: Math.min(287, Math.floor(lp.minuteOfDay / 5)),
            eventType: t.type,
            activityCategory: t.cat,
            sourceDevice: dev?.name ?? `${t.room} Simulated Adapter`,
            sourceType: t.dType,
            room: t.room,
            durationSeconds: 180,
            confidence: 0.92,
            provenance: "simulated",
            consentScope: "routine_monitoring",
            scenarioTag: resident.activeScenario,
            metadataJson: JSON.stringify({
              simulated: true,
              generatedBy: "demo_studio_burst",
              localDateRequested: parts.localDate,
            }),
          },
        });
        createdIds.push(eventId);
      }
    });

    const analysis = await syncResidentAlerts(resident.id);
    await writeAuditLog({
      actor: auth.user,
      action: "DEMO_SYNTHETIC_BURST_GENERATED",
      resourceType: "sensor_event",
      residentId: resident.id,
      outcome: "success",
      details: { count: createdIds.length, simulated: true },
    });
    return NextResponse.json({
      ok: true,
      action: "generate_sample_burst",
      createdCount: createdIds.length,
      message: `Added ${createdIds.length} synthetic events and recalculated baseline, anomalies, LOTAR, and alerts.`,
      analysis,
    });
  }

  // recalculate
  const analysis = await syncResidentAlerts(resident.id);
  return NextResponse.json({
    ok: true,
    action: "recalculate",
    message: "Re-ran behavioural baseline, short-term anomalies, LOTAR, and hybrid alerts.",
    analysis,
  });
}
