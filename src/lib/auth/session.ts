import { cookies } from "next/headers";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import type { SafeUser, UserRole } from "@/lib/types";
import {
  SESSION_COOKIE_NAME,
  SESSION_TTL_SECONDS,
  createSessionToken,
  verifySessionToken,
} from "./crypto";

export async function getSessionUser(): Promise<SafeUser | null> {
  try {
    const store = await cookies();
    const token = store.get(SESSION_COOKIE_NAME)?.value;
    const payload = verifySessionToken(token);
    if (!payload) return null;
    const user = await prisma.user.findUnique({
      where: { id: payload.uid },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        title: true,
        avatarInitials: true,
      },
    });
    if (!user) return null;
    return {
      ...user,
      role: user.role as UserRole,
    };
  } catch {
    return null;
  }
}

export async function getSessionUserFromRequest(
  req: NextRequest
): Promise<SafeUser | null> {
  const token = req.cookies.get(SESSION_COOKIE_NAME)?.value;
  const payload = verifySessionToken(token);
  if (!payload) return null;
  const user = await prisma.user.findUnique({
    where: { id: payload.uid },
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      title: true,
      avatarInitials: true,
    },
  });
  if (!user) return null;
  return { ...user, role: user.role as UserRole };
}

function shouldUseSecureCookie(req?: NextRequest): boolean {
  if (process.env.FORCE_SECURE_COOKIES === "true") return true;
  if (req) {
    const proto = req.headers.get("x-forwarded-proto");
    if (proto === "https") return true;
    try {
      if (new URL(req.url).protocol === "https:") return true;
    } catch {
      // fall through
    }
    return false;
  }
  return process.env.NODE_ENV === "production" && process.env.ALLOW_INSECURE_LOCAL !== "true";
}

export function attachSessionCookie(
  res: NextResponse,
  user: SafeUser,
  req?: NextRequest
): void {
  const token = createSessionToken(user);
  res.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: shouldUseSecureCookie(req),
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
}

export function clearSessionCookie(res: NextResponse, req?: NextRequest): void {
  res.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: shouldUseSecureCookie(req),
    path: "/",
    maxAge: 0,
  });
}

/**
 * Lightweight Origin verification for state-changing requests to deter CSRF.
 */
export function isSafeOrigin(req: NextRequest): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return true; // same-origin non-browser/SSR calls
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  if (!host) return true;
  try {
    const originHost = new URL(origin).host;
    return originHost === host;
  } catch {
    return false;
  }
}

export async function writeAuditLog(params: {
  actor?: SafeUser | null;
  action: string;
  resourceType: string;
  resourceId?: string | null;
  residentId?: string | null;
  outcome: "allowed" | "denied" | "success" | "error";
  details?: Record<string, unknown>;
  ipHint?: string | null;
}): Promise<void> {
  try {
    await prisma.auditLog.create({
      data: {
        actorUserId: params.actor?.id ?? null,
        actorRole: params.actor?.role ?? null,
        actorName: params.actor?.name ?? null,
        action: params.action,
        resourceType: params.resourceType,
        resourceId: params.resourceId ?? null,
        residentId: params.residentId ?? null,
        outcome: params.outcome,
        detailsJson: params.details ? JSON.stringify(params.details) : null,
        ipHint: params.ipHint ?? null,
      },
    });
  } catch {
    // Audit write failures should not crash non-critical reads in local dev
  }
}

export async function getAuthorizedResidentIds(user: SafeUser): Promise<string[]> {
  if (user.role === "resident") {
    const r = await prisma.resident.findFirst({
      where: { userId: user.id },
      select: { id: true },
    });
    return r ? [r.id] : [];
  }

  const assignments = await prisma.caregiverAssignment.findMany({
    where: { userId: user.id, active: true },
    select: { residentId: true },
  });
  const ids = assignments.map((a) => a.residentId);
  if (ids.length === 0) return [];

  // Clinicians can ONLY see residents with active `clinician_sharing` consent!
  if (user.role === "clinician") {
    const consents = await prisma.consentSetting.findMany({
      where: {
        residentId: { in: ids },
        scope: "clinician_sharing",
        granted: true,
      },
      select: { residentId: true },
    });
    return consents.map((c) => c.residentId);
  }

  return ids;
}

export async function getResidentAccessRole(
  user: SafeUser,
  residentId: string
): Promise<"resident" | "primary_caregiver" | "secondary_caregiver" | "clinician" | null> {
  if (user.role === "resident") {
    const r = await prisma.resident.findFirst({
      where: { id: residentId, userId: user.id },
      select: { id: true },
    });
    return r ? "resident" : null;
  }
  const assignment = await prisma.caregiverAssignment.findUnique({
    where: { userId_residentId: { userId: user.id, residentId } },
    select: { active: true, accessRole: true },
  });
  if (!assignment?.active) return null;
  return assignment.accessRole as "primary_caregiver" | "secondary_caregiver" | "clinician";
}

export async function canManageResidentSettings(
  user: SafeUser,
  residentId: string
): Promise<boolean> {
  const role = await getResidentAccessRole(user, residentId);
  return role === "resident" || role === "primary_caregiver";
}

export function isCsvFormulaUnsafe(value: string): boolean {
  return /^[=+\-@\t\r]/.test(value);
}

export function csvCell(value: unknown): string {
  const raw = value === null || value === undefined ? "" : String(value);
  const neutralized = isCsvFormulaUnsafe(raw) ? `'${raw}` : raw;
  return `"${neutralized.replace(/"/g, '""')}"`;
}

export async function checkResidentAccess(
  user: SafeUser,
  residentId: string,
  requiredScope?: "clinician_sharing" | "caregiver_alerts" | "routine_monitoring"
): Promise<{ allowed: boolean; reason?: string }> {
  const resident = await prisma.resident.findUnique({
    where: { id: residentId },
    include: { consents: true, assignments: { where: { userId: user.id, active: true } } },
  });
  if (!resident) {
    return { allowed: false, reason: "Resident not found." };
  }

  if (user.role === "resident") {
    if (resident.userId !== user.id) {
      return { allowed: false, reason: "Residents may only access their own profile." };
    }
    return { allowed: true };
  }

  if (resident.assignments.length === 0) {
    return {
      allowed: false,
      reason: `No active ${user.role} assignment links your account to this resident.`,
    };
  }

  if (user.role === "clinician") {
    const shareConsent = resident.consents.find((c) => c.scope === "clinician_sharing");
    if (!shareConsent || !shareConsent.granted) {
      return {
        allowed: false,
        reason:
          "Access withheld: resident has not granted 'clinician_sharing' consent.",
      };
    }
  }

  if (requiredScope) {
    const scopeRow = resident.consents.find((c) => c.scope === requiredScope);
    if (scopeRow && !scopeRow.granted) {
      return {
        allowed: false,
        reason: `Consent scope '${requiredScope}' is disabled by the resident.`,
      };
    }
  }

  return { allowed: true };
}
