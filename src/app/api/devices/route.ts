import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import {
  canManageResidentSettings,
  getAuthorizedResidentIds,
  writeAuditLog,
} from "@/lib/auth/session";
import { generateDeviceApiKey } from "@/lib/auth/device-keys";
import { jsonError, requireApiUser } from "@/lib/api-helpers";
import { checkRateLimit, getClientRateKey } from "@/lib/security/rate-limit";
import {
  FUTURE_INTEROP_CONTRACTS,
  SENSOR_ADAPTER_REGISTRY,
} from "@/lib/ingestion/adapters";
import { safeJsonParse } from "@/lib/pipeline";
import { DEVICE_TYPES, ROOMS, type DeviceType } from "@/lib/types";

const ATTACHABLE_TYPES = DEVICE_TYPES.filter(
  (t) => !["lidar_room", "uwb_radar", "floor_vibration"].includes(t)
) as [DeviceType, ...DeviceType[]];

const createDeviceSchema = z.object({
  residentId: z.string().min(1),
  name: z.string().min(2, "Enter a short sensor name.").max(80),
  deviceType: z.enum(ATTACHABLE_TYPES),
  room: z.enum(ROOMS),
  protocol: z.string().min(2).max(60).optional(),
});

export function defaultSampleEventForType(deviceType: DeviceType): {
  eventType: string;
  activityCategory: string;
  extra?: Record<string, unknown>;
} {
  switch (deviceType) {
    case "touch_sensor":
      return { eventType: "touch_pressed", activityCategory: "wake_up" };
    case "ir_sensor":
      return { eventType: "ir_beam_triggered", activityCategory: "room_transition" };
    case "ultrasonic_sensor":
      return {
        eventType: "ultrasonic_presence",
        activityCategory: "daily_movement",
        extra: { distanceCm: 48 },
      };
    case "fall_detector":
      return {
        eventType: "fall_detected",
        activityCategory: "inactivity_alert",
        extra: { durationSeconds: 180 },
      };
    case "door_contact":
      return { eventType: "door_opened", activityCategory: "room_transition" };
    case "fridge_contact":
      return { eventType: "fridge_opened", activityCategory: "refrigerator_interaction" };
    case "smart_plug":
      return { eventType: "appliance_power_on", activityCategory: "meal_preparation" };
    case "bed_pressure":
      return { eventType: "bed_occupancy_changed", activityCategory: "sleep_rest" };
    case "medication_dispenser":
      return { eventType: "dispenser_opened", activityCategory: "medication_routine" };
    default:
      return { eventType: "motion_detected", activityCategory: "daily_movement" };
  }
}

export async function GET(req: NextRequest) {
  const auth = await requireApiUser(req);
  if ("error" in auth) return auth.error;

  const authorizedIds = await getAuthorizedResidentIds(auth.user);
  const residentIdParam = req.nextUrl.searchParams.get("residentId");
  const scopedIds =
    residentIdParam && residentIdParam !== "all"
      ? authorizedIds.filter((id) => id === residentIdParam)
      : authorizedIds;

  const devices = await prisma.device.findMany({
    where: { residentId: { in: scopedIds } },
    include: {
      resident: { select: { id: true, name: true, code: true } },
    },
    orderBy: [{ isAttachedHardware: "desc" }, { isFutureAdapter: "asc" }, { room: "asc" }],
  });

  return NextResponse.json({
    devices: devices.map((d) => ({
      id: d.id,
      residentId: d.residentId,
      name: d.name,
      deviceType: d.deviceType,
      room: d.room,
      status: d.status,
      connectionState: d.connectionState,
      lastEventAt: d.lastEventAt?.toISOString() ?? null,
      batteryPct: d.batteryPct,
      dataQualityPct: d.dataQualityPct,
      enabled: d.enabled,
      manufacturerSpec: d.manufacturerSpec,
      capabilities: safeJsonParse(d.capabilitiesJson, {}),
      isFutureAdapter: d.isFutureAdapter,
      isAttachedHardware: d.isAttachedHardware,
      apiKeyPrefix: d.apiKeyPrefix,
      resident: d.resident,
    })),
    adapterRegistry: Object.values(SENSOR_ADAPTER_REGISTRY),
    interoperabilityContracts: FUTURE_INTEROP_CONTRACTS,
    notice:
      "Attached sensors accept live HTTPS JSON pushes via X-Device-Key. Seeded room adapters use clearly labeled sample data.",
  });
}

export async function POST(req: NextRequest) {
  const auth = await requireApiUser(req, { mutation: true });
  if ("error" in auth) return auth.error;

  if (auth.user.role === "clinician") {
    return jsonError("Doctors cannot attach or manage home sensors.", 403);
  }

  const rl = checkRateLimit(getClientRateKey(req, "device_attach", auth.user.id), 20, 10 * 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many sensors attached recently. Please wait a few minutes." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return jsonError("Invalid JSON payload.", 400);
  }
  const parsed = createDeviceSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(parsed.error.issues[0]?.message ?? "Invalid sensor details.", 400);
  }

  const canManage = await canManageResidentSettings(auth.user, parsed.data.residentId);
  if (!canManage) {
    return jsonError("Only the older adult or primary caregiver can attach sensors.", 403);
  }

  const spec = SENSOR_ADAPTER_REGISTRY[parsed.data.deviceType];
  const { rawKey, keyHash, keyPrefix } = generateDeviceApiKey();

  const created = await prisma.device.create({
    data: {
      residentId: parsed.data.residentId,
      name: parsed.data.name.trim(),
      deviceType: parsed.data.deviceType,
      room: parsed.data.room,
      status: "attached_awaiting_signal",
      connectionState: "awaiting_signal",
      batteryPct: null,
      dataQualityPct: 0,
      enabled: true,
      manufacturerSpec: parsed.data.protocol?.trim() || "HTTP Webhook (X-Device-Key)",
      capabilitiesJson: JSON.stringify({
        supportedCategories: spec.supportedCategories,
        limitations: spec.limitations,
        protocols: spec.protocolOptions,
        requiredConsentScope: spec.requiredConsentScope,
      }),
      isFutureAdapter: false,
      isAttachedHardware: true,
      apiKeyHash: keyHash,
      apiKeyPrefix: keyPrefix,
    },
    include: {
      resident: { select: { id: true, name: true, code: true } },
    },
  });

  await writeAuditLog({
    actor: auth.user,
    action: "DEVICE_ATTACHED",
    resourceType: "device",
    resourceId: created.id,
    residentId: created.residentId,
    outcome: "success",
    details: {
      name: created.name,
      deviceType: created.deviceType,
      room: created.room,
      apiKeyPrefix: keyPrefix,
    },
  });

  const sample = defaultSampleEventForType(parsed.data.deviceType);
  return NextResponse.json(
    {
      device: {
        ...created,
        apiKeyHash: undefined,
        capabilities: safeJsonParse(created.capabilitiesJson, {}),
        lastEventAt: null,
      },
      apiKey: rawKey,
      webhookEndpoint: "/api/events/ingest",
      samplePayload: {
        eventType: sample.eventType,
        activityCategory: sample.activityCategory,
        confidence: 0.95,
        ...(sample.extra ?? {}),
      },
    },
    { status: 201 }
  );
}
