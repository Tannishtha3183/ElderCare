import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import {
  canManageResidentSettings,
  getAuthorizedResidentIds,
  writeAuditLog,
} from "@/lib/auth/session";
import { jsonError, requireApiUser } from "@/lib/api-helpers";
import { CONSENT_SCOPES } from "@/lib/types";
import { CONSENT_SCOPE_META } from "@/lib/utils";
import { syncResidentAlerts } from "@/lib/pipeline";

const updateConsentSchema = z.object({
  residentId: z.string().min(1),
  scope: z.enum(CONSENT_SCOPES),
  granted: z.boolean(),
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

  const residents = await prisma.resident.findMany({
    where: { id: { in: scopedIds } },
    orderBy: { code: "asc" },
    include: {
      consents: { orderBy: { scope: "asc" } },
      assignments: {
        where: { active: true },
        include: {
          user: { select: { name: true, role: true } },
        },
      },
      deletionRequests: {
        orderBy: { createdAt: "desc" },
        take: 10,
      },
    },
  });

  const canManageMap: Record<string, boolean> = {};
  for (const r of residents) {
    canManageMap[r.id] = await canManageResidentSettings(auth.user, r.id);
  }

  return NextResponse.json({
    residents: residents.map((r) => ({
      id: r.id,
      code: r.code,
      name: r.name,
      dataRetentionDays: r.dataRetentionDays,
      canManage: canManageMap[r.id],
      consents: r.consents.map((c) => ({
        ...c,
        label: CONSENT_SCOPE_META[c.scope as keyof typeof CONSENT_SCOPE_META]?.label ?? c.scope,
        updatedAt: c.updatedAt.toISOString(),
      })),
      sharedWith: r.assignments.map((a) => ({
        name: a.user.name,
        role: a.user.role,
        relationship: a.relationship,
        accessRole: a.accessRole,
        effectiveAccess:
          a.user.role === "clinician"
            ? r.consents.find((c) => c.scope === "clinician_sharing")?.granted
              ? "Allowed (consented summary only)"
              : "Blocked by resident consent"
            : "Allowed (assigned caregiver)",
      })),
      deletionRequests: r.deletionRequests.map((dr) => ({
        ...dr,
        createdAt: dr.createdAt.toISOString(),
        resolvedAt: dr.resolvedAt?.toISOString() ?? null,
      })),
    })),
    regulatoryDisclaimer:
      "Prototype Notice: ElderCare demonstrates privacy-by-design controls (RBAC, explicit consent scopes, audit logging, retention). It is NOT HIPAA-, GDPR-, CE-, or FDA-certified and uses synthetic anonymized profiles only.",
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
  const parsed = updateConsentSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError("Invalid consent payload.", 400, parsed.error.issues);
  }

  // SECURITY FIX: Only the resident or primary caregiver may change consent scopes.
  const canManage = await canManageResidentSettings(auth.user, parsed.data.residentId);
  if (!canManage) {
    await writeAuditLog({
      actor: auth.user,
      action: "CONSENT_UPDATE_DENIED",
      resourceType: "consent",
      residentId: parsed.data.residentId,
      outcome: "denied",
      details: { scope: parsed.data.scope },
    });
    return jsonError(
      "Only the resident or primary caregiver can manage consent settings.",
      403
    );
  }

  const meta = CONSENT_SCOPE_META[parsed.data.scope];
  const updated = await prisma.consentSetting.upsert({
    where: {
      residentId_scope: {
        residentId: parsed.data.residentId,
        scope: parsed.data.scope,
      },
    },
    create: {
      residentId: parsed.data.residentId,
      scope: parsed.data.scope,
      granted: parsed.data.granted,
      description: meta.description,
      updatedByUserId: auth.user.id,
    },
    update: {
      granted: parsed.data.granted,
      updatedByUserId: auth.user.id,
    },
  });

  await syncResidentAlerts(parsed.data.residentId);

  await writeAuditLog({
    actor: auth.user,
    action: "CONSENT_UPDATED",
    resourceType: "consent",
    resourceId: updated.id,
    residentId: parsed.data.residentId,
    outcome: "success",
    details: { scope: parsed.data.scope, granted: parsed.data.granted },
  });

  return NextResponse.json({
    ok: true,
    consent: {
      ...updated,
      updatedAt: updated.updatedAt.toISOString(),
    },
  });
}
