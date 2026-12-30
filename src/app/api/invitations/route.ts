import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import {
  canManageResidentSettings,
  getAuthorizedResidentIds,
  writeAuditLog,
} from "@/lib/auth/session";
import { jsonError, requireApiUser } from "@/lib/api-helpers";
import {
  generateInvitationToken,
  INVITATION_TTL_HOURS,
} from "@/lib/auth/invitations";

const createInviteSchema = z.object({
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
  const residentIdParam = req.nextUrl.searchParams.get("residentId");
  const scopedIds =
    residentIdParam && residentIdParam !== "all"
      ? authorizedIds.filter((id) => id === residentIdParam)
      : authorizedIds;

  // Only managers (resident or primary caregiver) can inspect pending invites
  const manageableIds: string[] = [];
  for (const rId of scopedIds) {
    if (await canManageResidentSettings(auth.user, rId)) {
      manageableIds.push(rId);
    }
  }
  if (manageableIds.length === 0) {
    return NextResponse.json({ invitations: [] });
  }

  // Mark any expired pending invitations honestly on read
  await prisma.invitation.updateMany({
    where: {
      residentId: { in: manageableIds },
      status: "pending",
      expiresAt: { lt: new Date() },
    },
    data: { status: "expired" },
  });

  const rows = await prisma.invitation.findMany({
    where: { residentId: { in: manageableIds } },
    include: { resident: { select: { id: true, code: true, name: true } } },
    orderBy: { createdAt: "desc" },
    take: 50,
  });

  return NextResponse.json({
    invitations: rows.map((inv) => ({
      id: inv.id,
      residentId: inv.residentId,
      resident: inv.resident,
      email: inv.email,
      name: inv.name,
      relationship: inv.relationship,
      accessRole: inv.accessRole,
      status: inv.status,
      expiresAt: inv.expiresAt.toISOString(),
      acceptedAt: inv.acceptedAt?.toISOString() ?? null,
      revokedAt: inv.revokedAt?.toISOString() ?? null,
      createdAt: inv.createdAt.toISOString(),
      // NOTE: tokenHash is NEVER returned
    })),
  });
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
  const parsed = createInviteSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError("Invalid invitation payload.", 400, parsed.error.issues);
  }

  const canManage = await canManageResidentSettings(auth.user, parsed.data.residentId);
  if (!canManage) {
    await writeAuditLog({
      actor: auth.user,
      action: "INVITATION_CREATE_DENIED",
      resourceType: "invitation",
      residentId: parsed.data.residentId,
      outcome: "denied",
    });
    return jsonError(
      "Only the resident or primary caregiver may create care-circle invitations.",
      403
    );
  }

  const email = parsed.data.email.toLowerCase().trim();

  // Prevent inviting an existing resident account as a caregiver/clinician
  const existingUser = await prisma.user.findUnique({ where: { email } });
  if (existingUser?.role === "resident") {
    return jsonError("Cannot invite a resident account into a caregiver/clinician role.", 400);
  }
  if (existingUser) {
    const activeAssign = await prisma.caregiverAssignment.findUnique({
      where: {
        userId_residentId: {
          userId: existingUser.id,
          residentId: parsed.data.residentId,
        },
      },
    });
    if (activeAssign?.active) {
      return jsonError("This email already has an active assignment for this resident.", 409);
    }
  }

  // Prevent duplicate active pending invitation
  const duplicatePending = await prisma.invitation.findFirst({
    where: {
      residentId: parsed.data.residentId,
      email,
      status: "pending",
      expiresAt: { gt: new Date() },
    },
  });
  if (duplicatePending) {
    return jsonError(
      "A pending invitation already exists for this email. Revoke it first to reissue.",
      409
    );
  }

  const { rawToken, tokenHash } = generateInvitationToken();
  const expiresAt = new Date(Date.now() + INVITATION_TTL_HOURS * 60 * 60 * 1000);

  const created = await prisma.invitation.create({
    data: {
      tokenHash,
      residentId: parsed.data.residentId,
      invitedByUserId: auth.user.id,
      email,
      name: parsed.data.name.trim(),
      relationship: parsed.data.relationship.trim(),
      accessRole: parsed.data.accessRole,
      status: "pending",
      expiresAt,
    },
    include: { resident: { select: { id: true, code: true, name: true } } },
  });

  await writeAuditLog({
    actor: auth.user,
    action: "INVITATION_CREATED",
    resourceType: "invitation",
    resourceId: created.id,
    residentId: created.residentId,
    outcome: "success",
    details: {
      accessRole: created.accessRole,
      expiresAt: expiresAt.toISOString(),
      emailDelivery: "simulated_link_only",
    },
  });

  return NextResponse.json(
    {
      ok: true,
      invitation: {
        id: created.id,
        resident: created.resident,
        email: created.email,
        name: created.name,
        relationship: created.relationship,
        accessRole: created.accessRole,
        status: created.status,
        expiresAt: created.expiresAt.toISOString(),
      },
      // Raw token is shown ONCE at creation (emulates emailed magic link; never stored in DB)
      simulatedInvitePath: `/invite/${rawToken}`,
      emailDeliveryNotice:
        "Email delivery is simulated in this prototype. Share this single-use activation link manually (expires in 48 hours).",
    },
    { status: 201 }
  );
}
