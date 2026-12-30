import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { checkResidentAccess } from "@/lib/auth/session";
import { jsonError, requireApiUser } from "@/lib/api-helpers";
import { safeJsonParse } from "@/lib/pipeline";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiUser(req);
  if ("error" in auth) return auth.error;

  const { id } = await context.params;
  const access = await checkResidentAccess(auth.user, id);
  if (!access.allowed) return jsonError(access.reason ?? "Access denied.", 403);

  const date = req.nextUrl.searchParams.get("date") ?? undefined;
  const category = req.nextUrl.searchParams.get("category") ?? undefined;
  const room = req.nextUrl.searchParams.get("room") ?? undefined;
  const provenance = req.nextUrl.searchParams.get("provenance") ?? undefined;
  const limit = Math.min(500, Math.max(10, Number(req.nextUrl.searchParams.get("limit")) || 200));

  const medConsent = await prisma.consentSetting.findUnique({
    where: { residentId_scope: { residentId: id, scope: "medication_log" } },
  });
  const allowMedication = medConsent ? medConsent.granted : false;

  const events = await prisma.sensorEvent.findMany({
    where: {
      residentId: id,
      ...(date ? { localDate: date } : {}),
      ...(category && category !== "all" ? { activityCategory: category } : {}),
      ...(room && room !== "all" ? { room } : {}),
      ...(provenance && provenance !== "all" ? { provenance } : {}),
      ...(!allowMedication ? { NOT: { activityCategory: "medication_routine" } } : {}),
    },
    orderBy: { timestamp: "desc" },
    take: limit,
  });

  return NextResponse.json({
    events: events.map((e) => ({
      ...e,
      timestamp: e.timestamp.toISOString(),
      metadata: safeJsonParse(e.metadataJson, {}),
    })),
    medicationConsentEnabled: allowMedication,
  });
}
