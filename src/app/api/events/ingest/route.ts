import { NextRequest, NextResponse } from "next/server";
import crypto from "node:crypto";
import { prisma } from "@/lib/db";
import { checkResidentAccess, writeAuditLog } from "@/lib/auth/session";
import { hashDeviceApiKey } from "@/lib/auth/device-keys";
import { jsonError, requireApiUser } from "@/lib/api-helpers";
import { validateAndNormalizeEvent } from "@/lib/ingestion/processor";
import { SENSOR_ADAPTER_REGISTRY } from "@/lib/ingestion/adapters";
import { getResidentThresholds, syncResidentAlerts } from "@/lib/pipeline";
import { checkRateLimit, getClientRateKey } from "@/lib/security/rate-limit";
import type { ActivityCategory, DeviceType } from "@/lib/types";

const MAX_FUTURE_MS = 10 * 60 * 1000;
const MAX_PAST_MS = 5 * 365 * 24 * 60 * 60 * 1000;
const MAX_METADATA_BYTES = 2048;

function sanitizeMetadata(
  extraMeta: unknown,
  distanceCm: unknown,
  rawValue: unknown
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (typeof distanceCm === "number" && Number.isFinite(distanceCm)) {
    out.distanceCm = Math.round(distanceCm * 10) / 10;
  }
  if (
    (typeof rawValue === "number" && Number.isFinite(rawValue)) ||
    (typeof rawValue === "string" && rawValue.length <= 80)
  ) {
    out.rawValue = rawValue;
  }
  if (typeof extraMeta === "object" && extraMeta !== null && !Array.isArray(extraMeta)) {
    for (const [k, v] of Object.entries(extraMeta as Record<string, unknown>)) {
      if (k === "__proto__" || k === "constructor" || k === "prototype") continue;
      if (k.length > 48) continue;
      if (
        v === null ||
        typeof v === "boolean" ||
        (typeof v === "number" && Number.isFinite(v)) ||
        (typeof v === "string" && v.length <= 160)
      ) {
        out[k] = v;
      }
    }
  }
  if (JSON.stringify(out).length > MAX_METADATA_BYTES) {
    return { truncated: true };
  }
  return out;
}

function inferActivityCategory(deviceType: string, eventType: string): ActivityCategory {
  const et = eventType.toLowerCase();
  if (et.includes("fall") || et.includes("inactivity")) return "inactivity_alert";
  if (et.includes("med") || et.includes("pill") || et.includes("dispenser")) {
    return deviceType === "medication_dispenser" ? "medication_routine" : "daily_movement";
  }
  if (et.includes("fridge")) return "refrigerator_interaction";
  if (et.includes("kettle") || et.includes("meal") || et.includes("stove") || et.includes("appliance"))
    return "meal_preparation";
  if (et.includes("bath") || et.includes("toilet")) return "bathroom_visit";
  if (et.includes("sleep") || et.includes("bed")) return "sleep_rest";
  if (et.includes("wake") || et.includes("touch_morning")) return "wake_up";
  if (deviceType === "fall_detector") return "inactivity_alert";
  if (deviceType === "touch_sensor") return "daily_movement";
  if (deviceType === "ir_sensor") return "room_transition";
  if (deviceType === "ultrasonic_sensor") return "daily_movement";
  if (deviceType === "fridge_contact") return "refrigerator_interaction";
  if (deviceType === "door_contact") return "room_transition";
  if (deviceType === "smart_plug") return "meal_preparation";
  if (deviceType === "bed_pressure") return "sleep_rest";
  if (deviceType === "medication_dispenser") return "medication_routine";
  return "daily_movement";
}

/**
 * Dual-mode sensor-agnostic event ingestion endpoint:
 *   1) Browser session cookie (caregiver/resident/demo/manual entry)
 *   2) Headless hardware header `X-Device-Key: ec_dev_...` (ESP32, Arduino, Raspberry Pi, Home Assistant)
 */
export async function POST(req: NextRequest) {
  const deviceKeyHeader = req.headers.get("x-device-key")?.trim();

  // ===== PATH A: HEADLESS HARDWARE SENSOR PUSH (X-Device-Key) =====
  if (deviceKeyHeader) {
    const keyHash = hashDeviceApiKey(deviceKeyHeader);
    const device = await prisma.device.findUnique({
      where: { apiKeyHash: keyHash },
      include: { resident: { select: { id: true, timezone: true } } },
    });
    if (!device) {
      return jsonError("Invalid or revoked X-Device-Key.", 401);
    }
    if (!device.enabled || device.isFutureAdapter) {
      return jsonError("This sensor is currently disabled.", 403);
    }

    const rl = checkRateLimit(getClientRateKey(req, "dev_ingest", device.id), 120, 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Sensor rate limit exceeded. Retry shortly." },
        { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
      );
    }

    let body: Record<string, unknown>;
    try {
      body = (await req.json()) as Record<string, unknown>;
    } catch {
      return jsonError("Invalid JSON payload.", 400);
    }

    const rawEventType =
      typeof body.eventType === "string" && body.eventType.trim().length >= 2
        ? body.eventType.trim().slice(0, 80)
        : "sensor_signal";
    const inferredCat = inferActivityCategory(device.deviceType, rawEventType);
    const requestedCat =
      typeof body.activityCategory === "string" ? body.activityCategory : inferredCat;
    const spec = SENSOR_ADAPTER_REGISTRY[device.deviceType as DeviceType];
    const consentScope =
      requestedCat === "medication_routine"
        ? "medication_log"
        : spec?.requiredConsentScope ?? "routine_monitoring";

    // Enforce resident consent before accepting hardware signal
    const consent = await prisma.consentSetting.findUnique({
      where: { residentId_scope: { residentId: device.residentId, scope: consentScope } },
    });
    if (consent && !consent.granted) {
      return jsonError(
        `Rejected: consent scope '${consentScope}' is paused by the older adult.`,
        403
      );
    }

    const batteryPct =
      typeof body.batteryPct === "number" && Number.isFinite(body.batteryPct)
        ? Math.max(0, Math.min(100, Math.round(body.batteryPct)))
        : undefined;

    const normalizedCandidate = {
      eventId:
        typeof body.eventId === "string" && body.eventId.length >= 3
          ? body.eventId
          : `HW-${device.id.slice(-6)}-${Date.now()}-${crypto.randomBytes(2).toString("hex")}`,
      residentId: device.residentId,
      deviceId: device.id,
      timestamp:
        typeof body.timestamp === "string" ? body.timestamp : new Date().toISOString(),
      eventType: rawEventType,
      activityCategory: requestedCat,
      sourceDevice: device.name,
      sourceType: device.deviceType,
      room:
        typeof body.room === "string" && body.room.trim()
          ? body.room.trim().slice(0, 60)
          : device.room,
      durationSeconds:
        typeof body.durationSeconds === "number" && Number.isFinite(body.durationSeconds)
          ? Math.max(0, Math.min(86400, Math.round(body.durationSeconds)))
          : rawEventType.toLowerCase().includes("fall")
            ? 120
            : null,
      confidence:
        typeof body.confidence === "number" && body.confidence >= 0 && body.confidence <= 1
          ? body.confidence
          : 0.94,
      provenance: "consented_integration" as const,
      consentScope,
      metadata: sanitizeMetadata(body.metadata, body.distanceCm, body.value),
    };

    const thresholds = await getResidentThresholds(device.residentId);
    const checked = validateAndNormalizeEvent(
      normalizedCandidate,
      device.resident.timezone,
      thresholds.aggregationIntervalMin
    );
    if (!checked.valid || !checked.data) {
      return jsonError(checked.errors?.join(" ") ?? "Invalid sensor reading.", 400);
    }

    const evt = checked.data;
    const nowMs = Date.now();
    if (
      evt.timestampDate.getTime() > nowMs + MAX_FUTURE_MS ||
      evt.timestampDate.getTime() < nowMs - MAX_PAST_MS
    ) {
      return jsonError("Event timestamp outside valid window.", 400);
    }

    await prisma.$transaction(async (tx) => {
      await tx.sensorEvent.upsert({
        where: { eventId: evt.eventId },
        create: {
          eventId: evt.eventId,
          residentId: evt.residentId,
          deviceId: device.id,
          timestamp: evt.timestampDate,
          localDate: evt.localDate,
          minuteOfDay: evt.minuteOfDay,
          bucket5Min: evt.bucket5Min,
          eventType: evt.eventType,
          activityCategory: evt.activityCategory,
          sourceDevice: device.name,
          sourceType: device.deviceType,
          room: evt.room ?? device.room,
          durationSeconds: evt.durationSeconds ?? null,
          confidence: evt.confidence,
          provenance: "consented_integration",
          consentScope: evt.consentScope,
          metadataJson: evt.metadata ? JSON.stringify(evt.metadata) : null,
        },
        update: {},
      });
      const isNewer =
        !device.lastEventAt || evt.timestampDate.getTime() >= device.lastEventAt.getTime();
      await tx.device.update({
        where: { id: device.id },
        data: {
          ...(isNewer ? { lastEventAt: evt.timestampDate } : {}),
          status: "connected_online",
          connectionState: "online",
          dataQualityPct: Math.round(evt.confidence * 100),
          ...(batteryPct !== undefined ? { batteryPct } : {}),
        },
      });
    });

    await syncResidentAlerts(device.residentId);

    await writeAuditLog({
      actor: null,
      action: "HARDWARE_EVENT_INGESTED",
      resourceType: "device",
      resourceId: device.id,
      residentId: device.residentId,
      outcome: "success",
      details: {
        deviceType: device.deviceType,
        eventType: evt.eventType,
        activityCategory: evt.activityCategory,
      },
    });

    return NextResponse.json(
      {
        accepted: true,
        eventId: evt.eventId,
        deviceId: device.id,
        status: "connected_online",
        activityCategory: evt.activityCategory,
      },
      { status: 201 }
    );
  }

  // ===== PATH B: BROWSER SESSION AUTH (Manual / Simulated / Demo) =====
  const auth = await requireApiUser(req, { mutation: true });
  if ("error" in auth) return auth.error;

  const rl = checkRateLimit(getClientRateKey(req, "ingest", auth.user.id), 60, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Rate limit exceeded for event ingestion. Please retry shortly." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return jsonError("Invalid JSON payload.", 400);
  }

  const rawList: unknown[] =
    typeof body === "object" &&
    body !== null &&
    "events" in body &&
    Array.isArray((body as { events: unknown[] }).events)
      ? (body as { events: unknown[] }).events
      : [body];

  if (rawList.length === 0 || rawList.length > 200) {
    return jsonError("Provide between 1 and 200 events per request.", 400);
  }

  const accepted: string[] = [];
  const rejected: Array<{ index: number; errors: string[] }> = [];
  const validToPersist: Array<{
    eventId: string;
    residentId: string;
    deviceId: string | null;
    timestamp: Date;
    localDate: string;
    minuteOfDay: number;
    bucket5Min: number;
    eventType: string;
    activityCategory: string;
    sourceDevice: string;
    sourceType: string;
    room: string | null;
    durationSeconds: number | null;
    confidence: number;
    provenance: string;
    consentScope: string;
    scenarioTag: string | null;
    metadataJson: string | null;
  }> = [];
  const touchedResidents = new Set<string>();
  const touchedDevices = new Map<string, Date>();
  const nowMs = Date.now();

  for (let i = 0; i < rawList.length; i++) {
    const preCheck = validateAndNormalizeEvent(rawList[i]);
    if (!preCheck.valid || !preCheck.data) {
      rejected.push({ index: i, errors: preCheck.errors ?? ["Invalid event"] });
      continue;
    }

    const evt = preCheck.data;
    const evtMs = evt.timestampDate.getTime();
    if (evtMs > nowMs + MAX_FUTURE_MS || evtMs < nowMs - MAX_PAST_MS) {
      rejected.push({
        index: i,
        errors: ["timestamp: Event timestamp is outside the valid window (max 10 min future, 5 years past)."],
      });
      continue;
    }

    const access = await checkResidentAccess(auth.user, evt.residentId);
    if (!access.allowed) {
      rejected.push({ index: i, errors: [access.reason ?? "Access denied"] });
      continue;
    }
    if (auth.user.role === "clinician") {
      rejected.push({ index: i, errors: ["Doctors cannot ingest events."] });
      continue;
    }

    const consent = await prisma.consentSetting.findUnique({
      where: {
        residentId_scope: {
          residentId: evt.residentId,
          scope: evt.consentScope,
        },
      },
    });
    if (consent && !consent.granted) {
      rejected.push({
        index: i,
        errors: [`Rejected: consent scope '${evt.consentScope}' is disabled.`],
      });
      continue;
    }

    if (evt.deviceId) {
      const dev = await prisma.device.findUnique({
        where: { id: evt.deviceId },
        select: {
          id: true,
          residentId: true,
          enabled: true,
          isFutureAdapter: true,
          isAttachedHardware: true,
        },
      });
      if (!dev || dev.residentId !== evt.residentId) {
        rejected.push({
          index: i,
          errors: ["deviceId: Referenced device does not belong to this resident."],
        });
        continue;
      }
      if (!dev.enabled || dev.isFutureAdapter) {
        rejected.push({
          index: i,
          errors: ["deviceId: Referenced adapter is disabled or not physically connected."],
        });
        continue;
      }
      if (dev.isAttachedHardware) {
        const prev = touchedDevices.get(dev.id);
        if (!prev || evt.timestampDate.getTime() > prev.getTime()) {
          touchedDevices.set(dev.id, evt.timestampDate);
        }
      }
    }

    const resRow = await prisma.resident.findUnique({
      where: { id: evt.residentId },
      select: { timezone: true },
    });
    const thresholds = await getResidentThresholds(evt.residentId);
    const revalidated = validateAndNormalizeEvent(
      rawList[i],
      resRow?.timezone ?? "Asia/Kolkata",
      thresholds.aggregationIntervalMin
    );
    const finalEvt = revalidated.data ?? evt;

    validToPersist.push({
      eventId: finalEvt.eventId,
      residentId: finalEvt.residentId,
      deviceId: finalEvt.deviceId ?? null,
      timestamp: finalEvt.timestampDate,
      localDate: finalEvt.localDate,
      minuteOfDay: finalEvt.minuteOfDay,
      bucket5Min: finalEvt.bucket5Min,
      eventType: finalEvt.eventType,
      activityCategory: finalEvt.activityCategory,
      sourceDevice: finalEvt.sourceDevice,
      sourceType: finalEvt.sourceType,
      room: finalEvt.room ?? null,
      durationSeconds: finalEvt.durationSeconds ?? null,
      confidence: finalEvt.confidence,
      provenance: finalEvt.provenance,
      consentScope: finalEvt.consentScope,
      scenarioTag: finalEvt.scenarioTag ?? null,
      metadataJson: finalEvt.metadata ? JSON.stringify(finalEvt.metadata) : null,
    });
    accepted.push(finalEvt.eventId);
    touchedResidents.add(finalEvt.residentId);
  }

  if (validToPersist.length > 0) {
    await prisma.$transaction(async (tx) => {
      for (const item of validToPersist) {
        await tx.sensorEvent.upsert({
          where: { eventId: item.eventId },
          create: item,
          update: {},
        });
      }
      for (const [devId, lastAt] of touchedDevices.entries()) {
        const existingDev = await tx.device.findUnique({
          where: { id: devId },
          select: { lastEventAt: true },
        });
        const isNewer =
          !existingDev?.lastEventAt ||
          lastAt.getTime() >= existingDev.lastEventAt.getTime();
        await tx.device.update({
          where: { id: devId },
          data: {
            ...(isNewer ? { lastEventAt: lastAt } : {}),
            status: "connected_online",
            connectionState: "online",
            dataQualityPct: 95,
          },
        });
      }
    });
  }

  for (const resId of touchedResidents) {
    await syncResidentAlerts(resId);
  }

  await writeAuditLog({
    actor: auth.user,
    action: "EVENTS_INGESTED",
    resourceType: "sensor_event",
    residentId: touchedResidents.size === 1 ? [...touchedResidents][0] : null,
    outcome: accepted.length > 0 ? "success" : "error",
    details: { acceptedCount: accepted.length, rejectedCount: rejected.length },
  });

  return NextResponse.json(
    {
      acceptedCount: accepted.length,
      rejectedCount: rejected.length,
      acceptedEventIds: accepted,
      rejected,
    },
    { status: accepted.length > 0 ? 201 : 400 }
  );
}
