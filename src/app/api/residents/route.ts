import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getAuthorizedResidentIds } from "@/lib/auth/session";
import { requireApiUser } from "@/lib/api-helpers";
import { computeResidentAnalysis, safeJsonParse } from "@/lib/pipeline";

export async function GET(req: NextRequest) {
  const auth = await requireApiUser(req);
  if ("error" in auth) return auth.error;

  const authorizedIds = await getAuthorizedResidentIds(auth.user);
  const residents = await prisma.resident.findMany({
    where: { id: { in: authorizedIds } },
    orderBy: { code: "asc" },
    include: {
      consents: true,
      alerts: {
        where: { status: "open", suppressed: false },
        select: { id: true, category: true, severity: true },
      },
      devices: {
        select: { id: true, enabled: true, isFutureAdapter: true },
      },
    },
  });

  // Also include count of withheld residents for clinician transparency (NO PII leaked!)
  let withheldCount = 0;
  if (auth.user.role === "clinician") {
    const allAssigned = await prisma.caregiverAssignment.count({
      where: { userId: auth.user.id, active: true },
    });
    withheldCount = Math.max(0, allAssigned - residents.length);
  }

  const enriched = await Promise.all(
    residents.map(async (r) => {
      const analysis = await computeResidentAnalysis(r.id);
      return {
        id: r.id,
        code: r.code,
        name: r.name,
        age: r.age,
        pronouns: r.pronouns,
        timezone: r.timezone,
        residenceType: r.residenceType,
        notes: r.notes,
        activeScenario: r.activeScenario,
        activeContexts: safeJsonParse<string[]>(r.activeContextJson, []),
        baselinePreferences: safeJsonParse<Record<string, string>>(r.baselinePreferenceJson, {}),
        monitoringStatus: r.monitoringStatus,
        dataRetentionDays: r.dataRetentionDays,
        lastSimulatedAt: r.lastSimulatedAt?.toISOString() ?? null,
        openAlertCount: r.alerts.filter((a) => a.category !== "positive_check_in").length,
        criticalAlertCount: r.alerts.filter(
          (a) => a.category === "critical_event" || a.severity === "critical"
        ).length,
        positiveCheckInsToday: r.alerts.filter((a) => a.category === "positive_check_in").length,
        activeDeviceCount: r.devices.filter((d) => !d.isFutureAdapter && d.enabled).length,
        futureAdapterCount: r.devices.filter((d) => d.isFutureAdapter).length,
        clinicianSharingEnabled:
          r.consents.find((c) => c.scope === "clinician_sharing")?.granted ?? false,
        summary: analysis
          ? {
              daysAnalyzed: analysis.baseline.daysAnalyzed,
              sufficiency: analysis.baseline.sufficiency,
              regularityIndexPct: analysis.lotar.regularityIndexPct,
              baselineRegularityPct: analysis.lotar.baselineRegularityPct,
              lotarClassification: analysis.lotar.classification,
              lotarLabel: analysis.lotar.classificationLabel,
              lotarSeverity: analysis.lotar.severity,
              anomalyCount: analysis.anomalies.filter((a) => !a.suppressed).length,
              suppressedCount: analysis.anomalies.filter((a) => a.suppressed).length,
              latestDate: analysis.targetDay?.localDate ?? null,
              latestWakeMinute: analysis.targetDay?.wakeMinute ?? null,
              baselineWakeMinute: analysis.baseline.overall.wakeMinute.median,
              latestEventCount: analysis.targetDay?.eventCount ?? 0,
              baselineEventCount: analysis.baseline.overall.eventCount.median,
              latestMealCount: analysis.targetDay?.mealCount ?? 0,
              last7Days: analysis.lotar.dailySeries.slice(-7),
              last15Days: analysis.lotar.dailySeries.slice(-15),
            }
          : null,
      };
    })
  );

  return NextResponse.json({
    residents: enriched,
    role: auth.user.role,
    withheldByConsentCount: withheldCount,
  });
}
