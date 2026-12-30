import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { canManageResidentSettings, writeAuditLog } from "@/lib/auth/session";
import { jsonError, requireApiUser } from "@/lib/api-helpers";

const deletionSchema = z.object({
  residentId: z.string().min(1),
  scope: z.enum([
    "events_older_than_retention",
    "clinician_shared_snapshots",
    "all_synthetic_data",
  ]),
  reason: z.string().max(300).optional(),
});

export async function POST(req: NextRequest) {
  const auth = await requireApiUser(req, { mutation: true });
  if ("error" in auth) return auth.error;

  if (auth.user.role === "clinician") {
    return jsonError("Clinicians cannot submit deletion requests.", 403);
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return jsonError("Invalid JSON payload.", 400);
  }
  const parsed = deletionSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError("Invalid deletion request payload.", 400);
  }

  // SECURITY FIX: Only resident or primary caregiver may submit deletion requests
  const canManage = await canManageResidentSettings(auth.user, parsed.data.residentId);
  if (!canManage) {
    return jsonError(
      "Only the resident or primary caregiver may submit data deletion requests.",
      403
    );
  }

  const resident = await prisma.resident.findUnique({
    where: { id: parsed.data.residentId },
  });
  if (!resident) return jsonError("Resident not found.", 404);

  let affectedCount = 0;
  let status = "pending";

  if (parsed.data.scope === "events_older_than_retention") {
    const cutoff = new Date(
      Date.now() - resident.dataRetentionDays * 24 * 60 * 60 * 1000
    );
    const del = await prisma.sensorEvent.deleteMany({
      where: { residentId: resident.id, timestamp: { lt: cutoff } },
    });
    affectedCount = del.count;
    status = "completed";
  } else if (parsed.data.scope === "clinician_shared_snapshots") {
    const del = await prisma.reportRecord.deleteMany({
      where: { residentId: resident.id, reportType: "clinician_review" },
    });
    affectedCount = del.count;
    status = "completed";
  }

  const record = await prisma.deletionRequest.create({
    data: {
      residentId: resident.id,
      requestedByUserId: auth.user.id,
      scope: parsed.data.scope,
      status,
      reason: parsed.data.reason ?? "Submitted via Consent & Privacy Centre",
      resolvedAt: status === "completed" ? new Date() : null,
    },
  });

  await writeAuditLog({
    actor: auth.user,
    action: "DATA_DELETION_REQUEST",
    resourceType: "deletion_request",
    resourceId: record.id,
    residentId: resident.id,
    outcome: "success",
    details: { scope: parsed.data.scope, status, affectedCount },
  });

  return NextResponse.json(
    {
      ok: true,
      request: {
        ...record,
        createdAt: record.createdAt.toISOString(),
        resolvedAt: record.resolvedAt?.toISOString() ?? null,
      },
      affectedCount,
      message:
        status === "completed"
          ? `Policy executed immediately (${affectedCount} record(s) purged).`
          : "Full deletion request logged for review. In this synthetic demo, resident profiles remain seeded until explicitly reset.",
    },
    { status: 201 }
  );
}
