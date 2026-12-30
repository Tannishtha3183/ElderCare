import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import {
  canManageResidentSettings,
  checkResidentAccess,
  getAuthorizedResidentIds,
  getResidentAccessRole,
  writeAuditLog,
} from "@/lib/auth/session";
import { jsonError, requireApiUser } from "@/lib/api-helpers";
import { safeJsonParse } from "@/lib/pipeline";

const updatePrefsSchema = z.object({
  assignmentId: z.string().min(1),
  receivePositiveCheckIns: z.boolean().optional(),
  receiveRoutineDeviations: z.boolean().optional(),
  receiveLongTermTrends: z.boolean().optional(),
  receiveCriticalEvents: z.boolean().optional(),
  quietHoursStart: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).optional(),
  quietHoursEnd: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).optional(),
  notificationChannels: z
    .object({
      inApp: z.boolean(),
      emailDigestSimulated: z.boolean(),
      smsCriticalSimulated: z.boolean(),
    })
    .optional(),
});

const inviteSchema = z.object({
  residentId: z.string().min(1),
  name: z.string().min(2).max(80),
  email: z.string().email(),
  relationship: z.string().min(2).max(60),
  accessRole: z.enum(["secondary_caregiver", "clinician"]),
});

export async function GET(req: NextRequest) {
  const auth = await requireApiUser(req);
  if ("error" in auth) return auth.error;

  const authorizedIds = await getAuthorizedResidentIds(auth.user);
  const assignments = await prisma.caregiverAssignment.findMany({
    where: { residentId: { in: authorizedIds }, active: true },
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
      resident: {
        select: { id: true, code: true, name: true },
      },
    },
    orderBy: [{ resident: { code: "asc" } }, { accessRole: "asc" }],
  });

  return NextResponse.json({
    assignments: assignments.map((a) => ({
      id: a.id,
      userId: a.userId,
      residentId: a.residentId,
      relationship: a.relationship,
      accessRole: a.accessRole,
      canAcknowledgeAlerts: a.canAcknowledgeAlerts,
      canEditSchedule: a.canEditSchedule,
      receivePositiveCheckIns: a.receivePositiveCheckIns,
      receiveRoutineDeviations: a.receiveRoutineDeviations,
      receiveLongTermTrends: a.receiveLongTermTrends,
      receiveCriticalEvents: a.receiveCriticalEvents,
      quietHoursStart: a.quietHoursStart,
      quietHoursEnd: a.quietHoursEnd,
      notificationChannels: safeJsonParse(a.notificationChannelsJson, {
        inApp: true,
        emailDigestSimulated: true,
        smsCriticalSimulated: false,
      }),
      user: {
        id: a.user.id,
        name: a.user.name,
        email: a.user.id === auth.user.id || auth.user.role !== "clinician" ? a.user.email : "redacted",
        role: a.user.role,
        title: a.user.title,
        avatarInitials: a.user.avatarInitials,
      },
      resident: a.resident,
    })),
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
  const parsed = updatePrefsSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError("Invalid notification preferences.", 400, parsed.error.issues);
  }

  const assignment = await prisma.caregiverAssignment.findUnique({
    where: { id: parsed.data.assignmentId },
  });
  if (!assignment) return jsonError("Assignment not found.", 404);

  const access = await checkResidentAccess(auth.user, assignment.residentId);
  if (!access.allowed) return jsonError(access.reason ?? "Access denied.", 403);

  // SECURITY FIX: Prevent secondary caregivers / clinicians from mutating someone else's preferences
  const isOwner = assignment.userId === auth.user.id;
  const canManage = await canManageResidentSettings(auth.user, assignment.residentId);
  if (!isOwner && !canManage) {
    await writeAuditLog({
      actor: auth.user,
      action: "CAREGIVER_PREFS_DENIED",
      resourceType: "caregiver_assignment",
      resourceId: assignment.id,
      residentId: assignment.residentId,
      outcome: "denied",
    });
    return jsonError(
      "You can only edit your own notification preferences unless you are the resident or primary caregiver.",
      403
    );
  }

  const updated = await prisma.caregiverAssignment.update({
    where: { id: assignment.id },
    data: {
      ...(parsed.data.receivePositiveCheckIns !== undefined
        ? { receivePositiveCheckIns: parsed.data.receivePositiveCheckIns }
        : {}),
      ...(parsed.data.receiveRoutineDeviations !== undefined
        ? { receiveRoutineDeviations: parsed.data.receiveRoutineDeviations }
        : {}),
      ...(parsed.data.receiveLongTermTrends !== undefined
        ? { receiveLongTermTrends: parsed.data.receiveLongTermTrends }
        : {}),
      ...(parsed.data.receiveCriticalEvents !== undefined
        ? { receiveCriticalEvents: parsed.data.receiveCriticalEvents }
        : {}),
      ...(parsed.data.quietHoursStart ? { quietHoursStart: parsed.data.quietHoursStart } : {}),
      ...(parsed.data.quietHoursEnd ? { quietHoursEnd: parsed.data.quietHoursEnd } : {}),
      ...(parsed.data.notificationChannels
        ? { notificationChannelsJson: JSON.stringify(parsed.data.notificationChannels) }
        : {}),
    },
  });

  await writeAuditLog({
    actor: auth.user,
    action: "CAREGIVER_PREFS_UPDATED",
    resourceType: "caregiver_assignment",
    resourceId: updated.id,
    residentId: updated.residentId,
    outcome: "success",
  });

  return NextResponse.json({ ok: true, assignmentId: updated.id });
}

export async function POST(req: NextRequest) {
  const auth = await requireApiUser(req, { mutation: true });
  if ("error" in auth) return auth.error;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return jsonError("Invalid JSON payload.", 400);
  }
  const parsed = inviteSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError("Invalid invitation payload.", 400, parsed.error.issues);
  }

  const canManage = await canManageResidentSettings(auth.user, parsed.data.residentId);
  if (!canManage) {
    await writeAuditLog({
      actor: auth.user,
      action: "CAREGIVER_INVITE_DENIED",
      resourceType: "caregiver_assignment",
      residentId: parsed.data.residentId,
      outcome: "denied",
    });
    return jsonError(
      "Only the resident or primary caregiver can add members to the care circle.",
      403
    );
  }

  // Legacy POST route now safely delegates to the invitation lifecycle instead of creating active accounts
  return jsonError(
    "Direct account creation is deprecated for security. Use POST /api/invitations to issue a single-use expiring invitation token.",
    410
  );
}

export async function DELETE(req: NextRequest) {
  const auth = await requireApiUser(req, { mutation: true });
  if ("error" in auth) return auth.error;

  const assignmentId = req.nextUrl.searchParams.get("assignmentId");
  if (!assignmentId) return jsonError("assignmentId is required.", 400);

  const assignment = await prisma.caregiverAssignment.findUnique({
    where: { id: assignmentId },
  });
  if (!assignment) return jsonError("Assignment not found.", 404);

  const callerRole = await getResidentAccessRole(auth.user, assignment.residentId);
  if (callerRole !== "resident" && callerRole !== "primary_caregiver") {
    return jsonError("Only the resident or primary caregiver can remove care circle members.", 403);
  }
  if (assignment.accessRole === "primary_caregiver" && callerRole !== "resident") {
    return jsonError("Primary caregivers cannot remove the primary caregiver assignment.", 400);
  }

  await prisma.caregiverAssignment.update({
    where: { id: assignment.id },
    data: { active: false },
  });

  await writeAuditLog({
    actor: auth.user,
    action: "CAREGIVER_REMOVED",
    resourceType: "caregiver_assignment",
    resourceId: assignment.id,
    residentId: assignment.residentId,
    outcome: "success",
    details: { accessRole: assignment.accessRole },
  });

  return NextResponse.json({ ok: true });
}
