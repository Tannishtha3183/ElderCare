import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { attachSessionCookie, isSafeOrigin, writeAuditLog } from "@/lib/auth/session";
import { hashPassword, verifyPassword } from "@/lib/auth/crypto";
import { hashInvitationToken, isStrongPassword } from "@/lib/auth/invitations";
import { jsonError } from "@/lib/api-helpers";
import { checkRateLimit, getClientRateKey } from "@/lib/security/rate-limit";
import type { UserRole } from "@/lib/types";

const acceptSchema = z.object({
  token: z.string().min(20).max(200),
  password: z.string().min(10).max(128),
  confirmOwnershipEmail: z.string().email(),
});

export async function GET(req: NextRequest) {
  const token = req.nextUrl.searchParams.get("token");
  if (!token || token.length < 20) {
    return jsonError("Invalid invitation token.", 400);
  }

  const tokenHash = hashInvitationToken(token);
  const inv = await prisma.invitation.findUnique({
    where: { tokenHash },
    include: { resident: { select: { name: true, code: true } } },
  });
  if (!inv) {
    return jsonError("Invitation link is invalid or was removed.", 404);
  }
  if (inv.status !== "pending") {
    return jsonError(`This invitation has already been ${inv.status}.`, 410);
  }
  if (inv.expiresAt < new Date()) {
    await prisma.invitation.update({ where: { id: inv.id }, data: { status: "expired" } });
    return jsonError("This invitation link has expired.", 410);
  }

  const existingUser = await prisma.user.findUnique({
    where: { email: inv.email },
    select: { id: true },
  });

  return NextResponse.json({
    valid: true,
    name: inv.name,
    emailHint: `${inv.email.slice(0, 2)}***@${inv.email.split("@")[1] ?? ""}`,
    relationship: inv.relationship,
    accessRole: inv.accessRole,
    residentName: inv.resident.name,
    expiresAt: inv.expiresAt.toISOString(),
    existingAccount: Boolean(existingUser),
  });
}

export async function POST(req: NextRequest) {
  if (!isSafeOrigin(req)) {
    return jsonError("Invalid request origin.", 403);
  }
  const rl = checkRateLimit(getClientRateKey(req, "invite-accept"), 10, 5 * 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many activation attempts. Please wait and retry." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return jsonError("Invalid JSON payload.", 400);
  }
  const parsed = acceptSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError("Please enter your invited email and a valid password (10+ chars).", 400);
  }

  const tokenHash = hashInvitationToken(parsed.data.token);
  const inv = await prisma.invitation.findUnique({ where: { tokenHash } });
  if (!inv || inv.status !== "pending") {
    return jsonError("Invitation token is invalid or no longer pending.", 410);
  }
  if (inv.expiresAt < new Date()) {
    await prisma.invitation.update({ where: { id: inv.id }, data: { status: "expired" } });
    return jsonError("Invitation token has expired.", 410);
  }

  // Ownership check: caller must confirm the exact invited email address
  if (parsed.data.confirmOwnershipEmail.toLowerCase().trim() !== inv.email) {
    return jsonError("Email does not match the invited recipient.", 403);
  }

  const existingUser = await prisma.user.findUnique({ where: { email: inv.email } });
  if (existingUser) {
    // Existing account must prove ownership with their current password
    if (!verifyPassword(parsed.data.password, existingUser.passwordHash)) {
      return jsonError("Existing account password did not match.", 401);
    }
  } else {
    const pwCheck = isStrongPassword(parsed.data.password);
    if (!pwCheck.valid) {
      return jsonError(pwCheck.reason ?? "Weak password.", 400);
    }
  }

  const initials = inv.name
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");

  // Atomic single-use activation inside transaction
  const activatedUser = await prisma.$transaction(async (tx) => {
    const claim = await tx.invitation.updateMany({
      where: { id: inv.id, status: "pending" },
      data: { status: "accepted", acceptedAt: new Date() },
    });
    if (claim.count !== 1) {
      throw new Error("INVITATION_ALREADY_USED");
    }

    const user =
      existingUser ??
      (await tx.user.create({
        data: {
          email: inv.email,
          passwordHash: hashPassword(parsed.data.password),
          name: inv.name,
          role: inv.accessRole === "clinician" ? "clinician" : "caregiver",
          title: inv.relationship,
          avatarInitials: initials || "EC",
        },
      }));

    await tx.invitation.update({
      where: { id: inv.id },
      data: { acceptedByUserId: user.id },
    });

    await tx.caregiverAssignment.upsert({
      where: {
        userId_residentId: { userId: user.id, residentId: inv.residentId },
      },
      create: {
        userId: user.id,
        residentId: inv.residentId,
        relationship: inv.relationship,
        accessRole: inv.accessRole,
        canAcknowledgeAlerts: inv.accessRole !== "clinician",
        canEditSchedule: false,
        active: true,
      },
      update: {
        relationship: inv.relationship,
        accessRole: inv.accessRole,
        active: true,
      },
    });

    return user;
  }).catch((err: unknown) => {
    if (err instanceof Error && err.message === "INVITATION_ALREADY_USED") {
      return null;
    }
    throw err;
  });

  if (!activatedUser) {
    return jsonError("Invitation token was already used.", 410);
  }

  const safeUser = {
    id: activatedUser.id,
    email: activatedUser.email,
    name: activatedUser.name,
    role: activatedUser.role as UserRole,
    title: activatedUser.title,
    avatarInitials: activatedUser.avatarInitials,
  };

  await writeAuditLog({
    actor: safeUser,
    action: "INVITATION_ACCEPTED",
    resourceType: "invitation",
    resourceId: inv.id,
    residentId: inv.residentId,
    outcome: "success",
    details: { accessRole: inv.accessRole, reusedExistingAccount: Boolean(existingUser) },
  });

  const res = NextResponse.json({ ok: true, user: safeUser });
  attachSessionCookie(res, safeUser, req);
  return res;
}
