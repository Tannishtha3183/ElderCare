import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getAuthorizedResidentIds } from "@/lib/auth/session";
import { requireApiUser } from "@/lib/api-helpers";
import { safeJsonParse } from "@/lib/pipeline";

export async function GET(req: NextRequest) {
  const auth = await requireApiUser(req);
  if ("error" in auth) return auth.error;

  const authorizedIds = await getAuthorizedResidentIds(auth.user);
  const residentIdParam = req.nextUrl.searchParams.get("residentId");
  const category = req.nextUrl.searchParams.get("category");
  const severity = req.nextUrl.searchParams.get("severity");
  const status = req.nextUrl.searchParams.get("status");
  const includeSuppressed = req.nextUrl.searchParams.get("includeSuppressed") !== "false";
  const applyPrefs = req.nextUrl.searchParams.get("respectPreferences") === "true";

  const scopedIds =
    residentIdParam && residentIdParam !== "all"
      ? authorizedIds.filter((id) => id === residentIdParam)
      : authorizedIds;

  if (scopedIds.length === 0) {
    return NextResponse.json({
      alerts: [],
      counts: { open: 0, critical: 0, positive: 0, suppressed: 0, mutedByPreference: 0 },
    });
  }

  // Load caller's notification preferences per resident so Caregiver settings visibly apply
  const assignments = await prisma.caregiverAssignment.findMany({
    where: { userId: auth.user.id, residentId: { in: scopedIds }, active: true },
  });
  const prefByResident = new Map(assignments.map((a) => [a.residentId, a]));

  const isMutedByPref = (residentId: string, cat: string): boolean => {
    const p = prefByResident.get(residentId);
    if (!p) return false;
    if (cat === "positive_check_in") return !p.receivePositiveCheckIns;
    if (cat === "routine_deviation" || cat === "repeated_anomaly") return !p.receiveRoutineDeviations;
    if (cat === "long_term_trend") return !p.receiveLongTermTrends;
    if (cat === "critical_event") return !p.receiveCriticalEvents;
    return false;
  };

  const alertsRaw = await prisma.alert.findMany({
    where: {
      residentId: { in: scopedIds },
      ...(category && category !== "all" ? { category } : {}),
      ...(severity && severity !== "all" ? { severity } : {}),
      ...(status && status !== "all" ? { status } : {}),
      ...(!includeSuppressed ? { suppressed: false } : {}),
    },
    include: {
      resident: {
        select: { id: true, name: true, code: true, activeScenario: true },
      },
    },
    orderBy: [{ timestamp: "desc" }],
    take: 150,
  });

  const mapped = alertsRaw.map((a) => ({
    ...a,
    mutedByPreference: isMutedByPref(a.residentId, a.category),
    timestamp: a.timestamp.toISOString(),
    snoozedUntil: a.snoozedUntil?.toISOString() ?? null,
    handledAt: a.handledAt?.toISOString() ?? null,
    supportingSensors: safeJsonParse<string[]>(a.supportingSensorsJson, []),
    mitigationTags: safeJsonParse<string[]>(a.mitigationTagsJson, []),
    evidence: safeJsonParse<Record<string, unknown>>(a.evidenceJson, {}),
  }));

  const visibleAlerts = applyPrefs ? mapped.filter((a) => !a.mutedByPreference) : mapped;
  const allOpen = mapped.filter((a) => a.status === "open" && !a.suppressed);

  return NextResponse.json({
    alerts: visibleAlerts,
    counts: {
      open: allOpen.filter((a) => a.category !== "positive_check_in").length,
      critical: allOpen.filter(
        (a) => a.category === "critical_event" || a.severity === "critical"
      ).length,
      positive: mapped.filter((a) => a.category === "positive_check_in").length,
      suppressed: mapped.filter((a) => a.suppressed).length,
      mutedByPreference: mapped.filter((a) => a.mutedByPreference).length,
    },
  });
}
