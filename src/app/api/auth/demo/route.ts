import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { attachSessionCookie, isSafeOrigin, writeAuditLog } from "@/lib/auth/session";
import { jsonError } from "@/lib/api-helpers";
import { checkRateLimit, getClientRateKey } from "@/lib/security/rate-limit";
import type { UserRole } from "@/lib/types";

const demoSchema = z.object({
  role: z.enum(["caregiver", "clinician", "resident"]),
});

const DEMO_EMAILS: Record<UserRole, string> = {
  caregiver: "priya.caregiver@eldercare.demo",
  clinician: "dr.sharma@eldercare.demo",
  resident: "lakshmi.iyer@eldercare.demo",
};

export async function POST(req: NextRequest) {
  if (process.env.ENABLE_DEMO_AUTH === "false") {
    return jsonError("Demo quick-login is disabled in this environment.", 403);
  }
  if (!isSafeOrigin(req)) {
    return jsonError("Invalid request origin.", 403);
  }

  const rl = checkRateLimit(getClientRateKey(req, "demo_login"), 20, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many sign-in attempts. Please wait a moment and try again." },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSeconds) } }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return jsonError("Invalid JSON payload.", 400);
  }
  const parsed = demoSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError("Invalid role specified.", 400);
  }

  const user = await prisma.user.findUnique({
    where: { email: DEMO_EMAILS[parsed.data.role] },
  });
  if (!user) {
    return jsonError("Demo account not seeded yet. Run npm run db:seed.", 404);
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
    action: "AUTH_DEMO_LOGIN",
    resourceType: "auth",
    outcome: "success",
    details: { role: parsed.data.role, syntheticDemo: true },
  });

  const res = NextResponse.json({ user: safeUser });
  attachSessionCookie(res, safeUser, req);
  return res;
}
