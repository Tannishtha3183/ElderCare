import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { canManageResidentSettings, writeAuditLog } from "@/lib/auth/session";
import { jsonError, requireApiUser } from "@/lib/api-helpers";
import { syncResidentAlerts } from "@/lib/pipeline";

const toggleSchema = z.object({
  enabled: z.boolean(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiUser(req, { mutation: true });
  if ("error" in auth) return auth.error;

  if (auth.user.role === "clinician") {
    return jsonError("Doctors cannot toggle home sensors.", 403);
  }

  const { id } = await context.params;
  const device = await prisma.device.findUnique({ where: { id } });
  if (!device) return jsonError("Device not found.", 404);

  const canManage = await canManageResidentSettings(auth.user, device.residentId);
  if (!canManage) {
    return jsonError(
      "Only the older adult or primary caregiver can enable or disable sensors.",
      403
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return jsonError("Invalid JSON payload.", 400);
  }
  const parsed = toggleSchema.safeParse(body);
  if (!parsed.success) return jsonError("Invalid payload.", 400);

  if (device.isFutureAdapter && parsed.data.enabled) {
    return jsonError(
      "Cannot enable a planned hardware adapter without physical hardware integration.",
      400
    );
  }

  const nextStatus = !parsed.data.enabled
    ? "disabled"
    : device.isAttachedHardware
      ? device.lastEventAt
        ? "connected_online"
        : "attached_awaiting_signal"
      : "simulated";
  const nextConn = !parsed.data.enabled
    ? "disabled"
    : device.isAttachedHardware
      ? device.lastEventAt
        ? "online"
        : "awaiting_signal"
      : "simulated_active";

  const updated = await prisma.device.update({
    where: { id },
    data: {
      enabled: parsed.data.enabled,
      status: nextStatus,
      connectionState: nextConn,
    },
  });

  await syncResidentAlerts(device.residentId);

  await writeAuditLog({
    actor: auth.user,
    action: parsed.data.enabled ? "DEVICE_ENABLED" : "DEVICE_DISABLED",
    resourceType: "device",
    resourceId: id,
    residentId: device.residentId,
    outcome: "success",
    details: { name: device.name, deviceType: device.deviceType },
  });

  return NextResponse.json({
    ok: true,
    device: { ...updated, apiKeyHash: undefined },
  });
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiUser(req, { mutation: true });
  if ("error" in auth) return auth.error;

  if (auth.user.role === "clinician") {
    return jsonError("Doctors cannot remove home sensors.", 403);
  }

  const { id } = await context.params;
  const device = await prisma.device.findUnique({ where: { id } });
  if (!device) return jsonError("Device not found.", 404);

  const canManage = await canManageResidentSettings(auth.user, device.residentId);
  if (!canManage) {
    return jsonError("Only the older adult or primary caregiver can remove sensors.", 403);
  }

  await prisma.device.delete({ where: { id } });
  await syncResidentAlerts(device.residentId);

  await writeAuditLog({
    actor: auth.user,
    action: "DEVICE_REMOVED",
    resourceType: "device",
    resourceId: id,
    residentId: device.residentId,
    outcome: "success",
    details: { name: device.name, deviceType: device.deviceType },
  });

  return NextResponse.json({ ok: true });
}
