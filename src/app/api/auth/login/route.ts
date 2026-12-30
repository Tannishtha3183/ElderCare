import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { verifyPassword } from "@/lib/auth/crypto";
import { attachSessionCookie, isSafeOrigin, writeAuditLog } from "@/lib/auth/session";
import { jsonError } from "@/lib/api-helpers";
import { checkRateLimit, getClientRateKey } from "@/lib/security/rate-limit";
import type { UserRole } from "@/lib/types";

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export async function POST(req: NextRequest) {
  if (!isSafeOrigin(req)) {
    return jsonError("Invalid request origin.", 403);
  }
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return jsonError("Invalid JSON payload.", 400);
  }
  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError("Please enter a valid email and password.", 400);
  }

  const emailKey = parsed.data.email.toLowerCase().trim();
  const rl = checkRateLimit(getClientRateKey(req, "login", emailKey), 10, 5 * 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many login attempts. Please wait and try again." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
    );
  }

  const user = await prisma.user.findUnique({
    where: { email: emailKey },
  });
  if (!user || !verifyPassword(parsed.data.password, user.passwordHash)) {
    await writeAuditLog({
      action: "AUTH_LOGIN_FAILED",
      resourceType: "auth",
      outcome: "denied",
      details: { email: parsed.data.email.toLowerCase().trim() },
    });
    return jsonError("Invalid email or password.", 401);
  }

  const safeUser = {
    id: user.id,
    email: user.email,
    name: user.name,
    role: user.role as UserRole,
    title: user.title,
    avatarInitials: user.avatarInitials,
  };

  await writeAuditLog({
    actor: safeUser,
    action: "AUTH_LOGIN",
    resourceType: "auth",
    outcome: "success",
    details: { method: "password" },
  });

  const res = NextResponse.json({ user: safeUser });
  attachSessionCookie(res, safeUser, req);
  return res;
}
