import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getAuthorizedResidentIds } from "@/lib/auth/session";
import { requireApiUser } from "@/lib/api-helpers";
import { safeJsonParse } from "@/lib/pipeline";

const REDACTED_KEYS = new Set(["email", "password", "passwordHash", "token", "tokenHash", "ipHint"]);

function sanitizeDetailsForViewer(
  raw: Record<string, unknown>,
  viewerUserId: string,
  actorUserId: string | null
): Record<string, unknown> {
  if (actorUserId === viewerUserId) return raw;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(raw)) {
    out[k] = REDACTED_KEYS.has(k) ? "[redacted]" : v;
  }
  return out;
}

export async function GET(req: NextRequest) {
  const auth = await requireApiUser(req);
  if ("error" in auth) return auth.error;

  const authorizedIds = await getAuthorizedResidentIds(auth.user);
  const actionFilter = req.nextUrl.searchParams.get("action") ?? undefined;
  const outcomeFilter = req.nextUrl.searchParams.get("outcome") ?? undefined;
  const limit = Math.min(200, Math.max(10, Number(req.nextUrl.searchParams.get("limit")) || 80));

  // STRICT MULTI-TENANT AUDIT ISOLATION:
  // Every user sees ONLY audit rows tied to their authorized residents or their own actions.
  // No cross-household null-residentId leakage.
  const logs = await prisma.auditLog.findMany({
    where: {
      OR: [
        { residentId: { in: authorizedIds } },
        { actorUserId: auth.user.id },
      ],
      ...(actionFilter && actionFilter !== "all" ? { action: actionFilter } : {}),
      ...(outcomeFilter && outcomeFilter !== "all" ? { outcome: outcomeFilter } : {}),
    },
    orderBy: { createdAt: "desc" },
    take: limit,
  });

  const authorizedSet = new Set(authorizedIds);

  return NextResponse.json({
    logs: logs.map((l) => {
      const isAuthorizedResident =
        l.residentId !== null && authorizedSet.has(l.residentId);
      const isSelf = l.actorUserId === auth.user.id;
      const maskedResidentId =
        l.residentId === null
          ? null
          : isAuthorizedResident
            ? l.residentId
            : "[cross-household-redacted]";
      const maskedResourceId =
        !isAuthorizedResident &&
        l.residentId !== null &&
        l.resourceId === l.residentId
          ? "[cross-household-redacted]"
          : l.resourceId;
      return {
        id: l.id,
        actorUserId: isSelf ? l.actorUserId : null,
        actorRole: l.actorRole,
        actorName: l.actorName,
        action: l.action,
        resourceType: l.resourceType,
        resourceId: maskedResourceId,
        residentId: maskedResidentId,
        outcome: l.outcome,
        details: sanitizeDetailsForViewer(
          safeJsonParse<Record<string, unknown>>(l.detailsJson, {}),
          auth.user.id,
          l.actorUserId
        ),
        createdAt: l.createdAt.toISOString(),
      };
    }),
  });
}
