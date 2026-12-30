import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import {
  canManageResidentSettings,
  checkResidentAccess,
  writeAuditLog,
} from "@/lib/auth/session";
import { jsonError, requireApiUser } from "@/lib/api-helpers";
import {
  computeResidentAnalysis,
  safeJsonParse,
  syncResidentAlerts,
} from "@/lib/pipeline";
import { CONTEXT_TAGS } from "@/lib/types";

const patchResidentSchema = z.object({
  activeContexts: z.array(z.enum(CONTEXT_TAGS)).optional(),
  dataRetentionDays: z.number().int().min(7).max(730).optional(),
  notes: z.string().max(1000).optional(),
  baselinePreferences: z
    .object({
      preferredWakeWindow: z.string().max(60).optional(),
      weekendWakeOffset: z.string().max(40).optional(),
      preferredSleepWindow: z.string().max(60).optional(),
      quietHoursNote: z.string().max(240).optional(),
    })
    .optional(),
});

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiUser(req);
  if ("error" in auth) return auth.error;

  const { id } = await context.params;
  const access = await checkResidentAccess(auth.user, id);
  if (!access.allowed) {
    await writeAuditLog({
      actor: auth.user,
      action: "RESIDENT_READ_DENIED",
      resourceType: "resident",
      resourceId: id,
      residentId: id,
      outcome: "denied",
      details: { reason: access.reason },
    });
    return jsonError(access.reason ?? "Access denied.", 403);
  }

  const windowDaysParam = Number(req.nextUrl.searchParams.get("windowDays"));
  const windowDaysOverride = [7, 15, 30].includes(windowDaysParam)
    ? windowDaysParam
    : undefined;

  const resident = await prisma.resident.findUnique({
    where: { id },
    include: {
      consents: true,
      devices: { orderBy: [{ isFutureAdapter: "asc" }, { room: "asc" }] },
      assignments: {
        where: { active: true },
        include: {
          user: {
            select: {
              id: true,
              name: true,
              email: true,
              role: true,
              title: true,
              avatarInitials: true,
            },
          },
        },
      },
      alerts: {
        orderBy: { timestamp: "desc" },
        take: 40,
      },
    },
  });
  if (!resident) return jsonError("Resident not found.", 404);

  const analysis = await computeResidentAnalysis(id, { windowDaysOverride });

  return NextResponse.json({
    resident: {
      id: resident.id,
      code: resident.code,
      name: resident.name,
      age: resident.age,
      pronouns: resident.pronouns,
      timezone: resident.timezone,
      residenceType: resident.residenceType,
      notes: resident.notes,
      activeScenario: resident.activeScenario,
      activeContexts: safeJsonParse<string[]>(resident.activeContextJson, []),
      baselinePreferences: safeJsonParse<Record<string, string>>(
        resident.baselinePreferenceJson,
        {}
      ),
      monitoringStatus: resident.monitoringStatus,
      dataRetentionDays: resident.dataRetentionDays,
      lastSimulatedAt: resident.lastSimulatedAt?.toISOString() ?? null,
    },
    consents: resident.consents,
    devices: resident.devices.map((d) => ({
      ...d,
      capabilities: safeJsonParse(d.capabilitiesJson, {}),
      lastEventAt: d.lastEventAt?.toISOString() ?? null,
    })),
    careTeam: resident.assignments.map((a) => ({
      id: a.id,
      relationship: a.relationship,
      accessRole: a.accessRole,
      canAcknowledgeAlerts: a.canAcknowledgeAlerts,
      user: a.user,
    })),
    alerts: resident.alerts.map((a) => ({
      ...a,
      timestamp: a.timestamp.toISOString(),
      snoozedUntil: a.snoozedUntil?.toISOString() ?? null,
      handledAt: a.handledAt?.toISOString() ?? null,
      supportingSensors: safeJsonParse<string[]>(a.supportingSensorsJson, []),
      mitigationTags: safeJsonParse<string[]>(a.mitigationTagsJson, []),
      evidence: safeJsonParse<Record<string, unknown>>(a.evidenceJson, {}),
    })),
    analysis,
  });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiUser(req, { mutation: true });
  if ("error" in auth) return auth.error;

  const { id } = await context.params;
  const access = await checkResidentAccess(auth.user, id);
  if (!access.allowed) return jsonError(access.reason ?? "Access denied.", 403);
  if (auth.user.role === "clinician") {
    return jsonError("Clinicians have read-only access to resident profiles.", 403);
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return jsonError("Invalid JSON payload.", 400);
  }
  const parsed = patchResidentSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError("Invalid resident update fields.", 400, parsed.error.issues);
  }

  // SECURITY FIX: Only resident or primary caregiver may change retention or baseline settings
  if (
    parsed.data.dataRetentionDays !== undefined ||
    parsed.data.baselinePreferences !== undefined
  ) {
    const canManage = await canManageResidentSettings(auth.user, id);
    if (!canManage) {
      return jsonError(
        "Only the resident or primary caregiver can change retention or baseline preferences.",
        403
      );
    }
  }

  const updateData: Record<string, unknown> = {};
  if (parsed.data.activeContexts !== undefined) {
    updateData.activeContextJson = JSON.stringify(parsed.data.activeContexts);
  }
  if (parsed.data.dataRetentionDays !== undefined) {
    updateData.dataRetentionDays = parsed.data.dataRetentionDays;
  }
  if (parsed.data.notes !== undefined) {
    updateData.notes = parsed.data.notes;
  }
  if (parsed.data.baselinePreferences !== undefined) {
    const existing = await prisma.resident.findUnique({
      where: { id },
      select: { baselinePreferenceJson: true },
    });
    const prev = safeJsonParse<Record<string, unknown>>(existing?.baselinePreferenceJson, {});
    updateData.baselinePreferenceJson = JSON.stringify({
      ...prev,
      ...parsed.data.baselinePreferences,
    });
  }

  const updated = await prisma.resident.update({
    where: { id },
    data: updateData,
  });

  // Re-evaluate alerts when context tags change (false-positive mitigation!)
  if (parsed.data.activeContexts !== undefined) {
    await syncResidentAlerts(id);
  }

  await writeAuditLog({
    actor: auth.user,
    action: "RESIDENT_UPDATED",
    resourceType: "resident",
    resourceId: id,
    residentId: id,
    outcome: "success",
    details: parsed.data,
  });

  return NextResponse.json({
    ok: true,
    activeContexts: safeJsonParse<string[]>(updated.activeContextJson, []),
    dataRetentionDays: updated.dataRetentionDays,
  });
}
