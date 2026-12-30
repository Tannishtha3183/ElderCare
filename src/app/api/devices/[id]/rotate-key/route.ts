import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { canManageResidentSettings, writeAuditLog } from "@/lib/auth/session";
import { generateDeviceApiKey } from "@/lib/auth/device-keys";
import { jsonError, requireApiUser } from "@/lib/api-helpers";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiUser(req, { mutation: true });
  if ("error" in auth) return auth.error;

  const { id } = await context.params;
  const device = await prisma.device.findUnique({ where: { id } });
  if (!device) return jsonError("Device not found.", 404);

  if (!device.isAttachedHardware) {
    return jsonError("API keys only apply to attached hardware sensors.", 400);
  }

  const canManage = await canManageResidentSettings(auth.user, device.residentId);
  if (!canManage) {
    return jsonError("Only the older adult or primary caregiver can rotate device keys.", 403);
  }

  const { rawKey, keyHash, keyPrefix } = generateDeviceApiKey();
  await prisma.device.update({
    where: { id },
    data: { apiKeyHash: keyHash, apiKeyPrefix: keyPrefix },
  });

  await writeAuditLog({
    actor: auth.user,
    action: "DEVICE_KEY_ROTATED",
    resourceType: "device",
    resourceId: id,
    residentId: device.residentId,
    outcome: "success",
    details: { name: device.name, apiKeyPrefix: keyPrefix },
  });

  return NextResponse.json({ apiKey: rawKey, apiKeyPrefix: keyPrefix });
}
