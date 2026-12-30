import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { hashPassword } from "@/lib/auth/crypto";
import { attachSessionCookie, isSafeOrigin, writeAuditLog } from "@/lib/auth/session";
import { isStrongPassword } from "@/lib/auth/invitations";
import { jsonError } from "@/lib/api-helpers";
import { checkRateLimit, getClientRateKey } from "@/lib/security/rate-limit";
import type { UserRole } from "@/lib/types";

const registerSchema = z.object({
  name: z.string().min(2, "Please enter your full name.").max(80),
  email: z.string().email("Please enter a valid email address."),
  password: z.string().min(10, "Password must be at least 10 characters."),
  role: z.enum(["caregiver", "resident", "clinician"]).default("caregiver"),
});

export async function POST(req: NextRequest) {
  if (!isSafeOrigin(req)) {
    return jsonError("Invalid request origin.", 403);
  }
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return jsonError("Invalid request data.", 400);
  }
  const parsed = registerSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(parsed.error.issues[0]?.message ?? "Invalid details.", 400);
  }

  const email = parsed.data.email.toLowerCase().trim();
  const rl = checkRateLimit(getClientRateKey(req, "register", email), 8, 10 * 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many sign-up attempts. Please wait a few minutes." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
    );
  }

  const pwCheck = isStrongPassword(parsed.data.password);
  if (!pwCheck.valid) {
    return jsonError(pwCheck.reason ?? "Please choose a stronger password.", 400);
  }

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    return jsonError("An account with this email already exists. Please log in instead.", 409);
  }

  const nameParts = parsed.data.name.trim().split(/\s+/);
  const avatarInitials =
    nameParts.length >= 2
      ? `${nameParts[0][0]}${nameParts[nameParts.length - 1][0]}`.toUpperCase()
      : parsed.data.name.trim().slice(0, 2).toUpperCase();

  const titleByRole: Record<UserRole, string> = {
    caregiver: "Family Member",
    resident: "Older Adult",
    clinician: "Doctor",
  };

  const created = await prisma.user.create({
    data: {
      name: parsed.data.name.trim(),
      email,
      passwordHash: hashPassword(parsed.data.password),
      role: parsed.data.role,
      title: titleByRole[parsed.data.role],
      avatarInitials,
    },
  });

  const safeUser = {
    id: created.id,
    email: created.email,
    name: created.name,
    role: created.role as UserRole,
    title: created.title,
    avatarInitials: created.avatarInitials,
  };

  await writeAuditLog({
    actor: safeUser,
    action: "AUTH_REGISTER",
    resourceType: "auth",
    outcome: "success",
    details: { role: safeUser.role },
  });

  const res = NextResponse.json({ user: safeUser }, { status: 201 });
  attachSessionCookie(res, safeUser, req);
  return res;
}
