import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import {
  canManageResidentSettings,
  checkResidentAccess,
  getAuthorizedResidentIds,
  writeAuditLog,
} from "@/lib/auth/session";
import { jsonError, requireApiUser } from "@/lib/api-helpers";
import {
  getResidentThresholds,
  getSystemThresholds,
  syncResidentAlerts,
} from "@/lib/pipeline";

const settingsSchema = z.object({
  residentId: z.string().min(1).optional(),
  robustZThreshold: z.number().min(1.5).max(5.0).optional(),
  iqrMultiplier: z.number().min(1.0).max(3.0).optional(),
  delayedWakeMinutes: z.number().int().min(20).max(180).optional(),
  repeatedBurstWindowMin: z.number().int().min(30).max(240).optional(),
  repeatedBurstMinCount: z.number().int().min(2).max(12).optional(),
  lotarWindowDays: z.number().int().min(7).max(30).optional(),
  minCorroborationSources: z.number().int().min(1).max(5).optional(),
  aggregationIntervalMin: z.number().int().min(1).max(30).optional(),
  showClinicalDisclaimer: z.boolean().optional(),
});

/**
 * Multi-tenant isolated threshold configuration.
 * Scoped strictly per resident via ResidentThresholdConfig so Household A
 * can NEVER alter Household B's sensitivity settings.
 */
export async function GET(req: NextRequest) {
  const auth = await requireApiUser(req);
  if ("error" in auth) return auth.error;

  const residentIdParam = req.nextUrl.searchParams.get("residentId");
  const authorizedIds = await getAuthorizedResidentIds(auth.user);
  const targetResidentId = residentIdParam ?? authorizedIds[0] ?? null;

  if (!targetResidentId) {
    const fallback = await getSystemThresholds();
    return NextResponse.json({
      config: fallback,
      residentId: null,
      scope: "default_fallback",
      canEdit: false,
    });
  }

  const access = await checkResidentAccess(auth.user, targetResidentId);
  if (!access.allowed) {
    return jsonError(access.reason ?? "Access denied.", 403);
  }

  const config = await getResidentThresholds(targetResidentId);
  const canEdit = await canManageResidentSettings(auth.user, targetResidentId);

  return NextResponse.json({
    config,
    residentId: targetResidentId,
    scope: "resident_isolated",
    canEdit,
  });
}

export async function PATCH(req: NextRequest) {
  const auth = await requireApiUser(req, { mutation: true });
  if ("error" in auth) return auth.error;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return jsonError("Invalid JSON payload.", 400);
  }
  const parsed = settingsSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError("Invalid threshold configuration.", 400, parsed.error.issues);
  }

  const { residentId, ...thresholdFields } = parsed.data;
  if (!residentId) {
    return jsonError(
      "residentId is required so threshold changes stay strictly isolated to one resident/household.",
      400
    );
  }

  const canManage = await canManageResidentSettings(auth.user, residentId);
  if (!canManage) {
    await writeAuditLog({
      actor: auth.user,
      action: "RESIDENT_THRESHOLDS_DENIED",
      resourceType: "resident_threshold_config",
      resourceId: residentId,
      residentId,
      outcome: "denied",
    });
    return jsonError(
      "Only the resident or primary caregiver for this resident may modify thresholds.",
      403
    );
  }

  const updated = await prisma.residentThresholdConfig.upsert({
    where: { residentId },
    create: {
      residentId,
      ...thresholdFields,
      updatedByUserId: auth.user.id,
    },
    update: {
      ...thresholdFields,
      updatedByUserId: auth.user.id,
    },
  });

  // Re-evaluate ONLY this resident (strict tenant isolation!)
  await syncResidentAlerts(residentId);

  await writeAuditLog({
    actor: auth.user,
    action: "RESIDENT_THRESHOLDS_UPDATED",
    resourceType: "resident_threshold_config",
    resourceId: updated.id,
    residentId,
    outcome: "success",
    details: thresholdFields,
  });

  return NextResponse.json({
    ok: true,
    scope: "resident_isolated",
    residentId,
    config: updated,
  });
}
