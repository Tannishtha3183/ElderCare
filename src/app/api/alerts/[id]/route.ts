import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { checkResidentAccess, writeAuditLog } from "@/lib/auth/session";
import { jsonError, requireApiUser } from "@/lib/api-helpers";
import { CONTEXT_TAGS } from "@/lib/types";
import { safeJsonParse } from "@/lib/pipeline";

const alertActionSchema = z.object({
  action: z.enum(["acknowledge", "resolve", "snooze", "expected", "reopen"]),
  note: z.string().max(400).optional(),
  snoozeMinutes: z.number().int().min(15).max(1440).optional(),
  contextTag: z.enum(CONTEXT_TAGS).optional(),
});

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiUser(req, { mutation: true });
  if ("error" in auth) return auth.error;

  const { id } = await context.params;
  const alert = await prisma.alert.findUnique({ where: { id } });
  if (!alert) return jsonError("Alert not found.", 404);

  const access = await checkResidentAccess(auth.user, alert.residentId);
  if (!access.allowed) return jsonError(access.reason ?? "Access denied.", 403);

  if (auth.user.role === "clinician") {
    return jsonError(
      "Clinicians have read-only review access; caregivers handle alert triage.",
      403
    );
  }
  if (auth.user.role === "caregiver") {
    const assignment = await prisma.caregiverAssignment.findUnique({
      where: {
        userId_residentId: { userId: auth.user.id, residentId: alert.residentId },
      },
    });
    if (!assignment?.canAcknowledgeAlerts) {
      return jsonError("Your assignment does not permit alert triage.", 403);
    }
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return jsonError("Invalid JSON payload.", 400);
  }
  const parsed = alertActionSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError("Invalid alert action payload.", 400, parsed.error.issues);
  }

  const statusMap = {
    acknowledge: "acknowledged",
    resolve: "resolved",
    snooze: "snoozed",
    expected: "expected",
    reopen: "open",
  } as const;

  const nextStatus = statusMap[parsed.data.action];
  const snoozedUntil =
    parsed.data.action === "snooze"
      ? new Date(Date.now() + (parsed.data.snoozeMinutes ?? 120) * 60 * 1000)
      : null;

  const updated = await prisma.alert.update({
    where: { id },
    data: {
      status: nextStatus,
      handledByUserId: auth.user.id,
      handledAt: new Date(),
      resolutionNote: parsed.data.note ?? alert.resolutionNote,
      snoozedUntil,
      contextLabel: parsed.data.contextTag ?? alert.contextLabel,
    },
  });

  // Optionally add context tag to resident when marked as expected
  if (parsed.data.action === "expected" && parsed.data.contextTag) {
    const resident = await prisma.resident.findUnique({
      where: { id: alert.residentId },
      select: { activeContextJson: true },
    });
    const tags = safeJsonParse<string[]>(resident?.activeContextJson, []);
    if (!tags.includes(parsed.data.contextTag)) {
      await prisma.resident.update({
        where: { id: alert.residentId },
        data: {
          activeContextJson: JSON.stringify([...tags, parsed.data.contextTag]),
        },
      });
    }
  }

  await writeAuditLog({
    actor: auth.user,
    action: `ALERT_${parsed.data.action.toUpperCase()}`,
    resourceType: "alert",
    resourceId: id,
    residentId: alert.residentId,
    outcome: "success",
    details: {
      previousStatus: alert.status,
      newStatus: nextStatus,
      note: parsed.data.note,
      contextTag: parsed.data.contextTag,
    },
  });

  return NextResponse.json({
    ok: true,
    alert: {
      ...updated,
      timestamp: updated.timestamp.toISOString(),
      snoozedUntil: updated.snoozedUntil?.toISOString() ?? null,
      handledAt: updated.handledAt?.toISOString() ?? null,
      supportingSensors: safeJsonParse<string[]>(updated.supportingSensorsJson, []),
      mitigationTags: safeJsonParse<string[]>(updated.mitigationTagsJson, []),
      evidence: safeJsonParse<Record<string, unknown>>(updated.evidenceJson, {}),
    },
  });
}
