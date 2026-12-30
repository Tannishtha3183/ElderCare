import { NextRequest, NextResponse } from "next/server";
import { checkResidentAccess } from "@/lib/auth/session";
import { jsonError, requireApiUser } from "@/lib/api-helpers";
import { computeResidentAnalysis } from "@/lib/pipeline";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiUser(req);
  if ("error" in auth) return auth.error;

  const { id } = await context.params;
  const access = await checkResidentAccess(auth.user, id);
  if (!access.allowed) return jsonError(access.reason ?? "Access denied.", 403);

  const windowParam = Number(req.nextUrl.searchParams.get("windowDays"));
  const dateParam = req.nextUrl.searchParams.get("date") ?? undefined;
  const windowDaysOverride = [7, 15, 30].includes(windowParam) ? windowParam : undefined;

  const analysis = await computeResidentAnalysis(id, {
    windowDaysOverride,
    targetDateOverride: dateParam,
  });
  if (!analysis) return jsonError("Resident not found.", 404);

  return NextResponse.json({ analysis });
}
