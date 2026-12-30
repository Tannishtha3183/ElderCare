import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import {
  checkResidentAccess,
  getAuthorizedResidentIds,
  writeAuditLog,
} from "@/lib/auth/session";
import { jsonError, requireApiUser } from "@/lib/api-helpers";
import { computeResidentAnalysis, safeJsonParse } from "@/lib/pipeline";

const createReportSchema = z.object({
  residentId: z.string().min(1),
  reportType: z.enum(["weekly_caregiver", "lotar_15_day", "clinician_review"]),
  windowDays: z.number().int().min(7).max(30).optional(),
});

export async function GET(req: NextRequest) {
  const auth = await requireApiUser(req);
  if ("error" in auth) return auth.error;

  const authorizedIds = await getAuthorizedResidentIds(auth.user);
  const reports = await prisma.reportRecord.findMany({
    where: { residentId: { in: authorizedIds } },
    include: { resident: { select: { id: true, code: true, name: true } } },
    orderBy: { createdAt: "desc" },
    take: 50,
  });

  return NextResponse.json({
    reports: reports.map((r) => ({
      ...r,
      summary: safeJsonParse(r.summaryJson, {}),
      createdAt: r.createdAt.toISOString(),
    })),
  });
}

export async function POST(req: NextRequest) {
  const auth = await requireApiUser(req, { mutation: true });
  if ("error" in auth) return auth.error;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return jsonError("Invalid JSON payload.", 400);
  }
  const parsed = createReportSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError("Invalid report request.", 400, parsed.error.issues);
  }

  const access = await checkResidentAccess(auth.user, parsed.data.residentId);
  if (!access.allowed) return jsonError(access.reason ?? "Access denied.", 403);

  // Enforce lotar_trends consent before generating longitudinal reports
  if (
    parsed.data.reportType === "lotar_15_day" ||
    parsed.data.reportType === "clinician_review"
  ) {
    const lotarConsent = await prisma.consentSetting.findUnique({
      where: {
        residentId_scope: {
          residentId: parsed.data.residentId,
          scope: "lotar_trends",
        },
      },
    });
    if (lotarConsent && !lotarConsent.granted) {
      return jsonError(
        "Cannot generate longitudinal report while 'lotar_trends' consent is paused by the resident.",
        403
      );
    }
  }

  const windowDays =
    parsed.data.windowDays ??
    (parsed.data.reportType === "weekly_caregiver" ? 7 : 15);
  const analysis = await computeResidentAnalysis(parsed.data.residentId, {
    windowDaysOverride: windowDays,
  });
  if (!analysis) return jsonError("Resident not found.", 404);

  const typeLabel = {
    weekly_caregiver: "Weekly Caregiver Digest",
    lotar_15_day: "15-Day LOTAR Trend Report",
    clinician_review: "Structured Clinician Review",
  }[parsed.data.reportType];

  const periodSlice = analysis.summaries.slice(-windowDays);
  const periodStart = periodSlice[0]?.localDate ?? "";
  const periodEnd = periodSlice[periodSlice.length - 1]?.localDate ?? "";

  const summary = {
    nonDiagnostic: true,
    disclaimer:
      "Observable routine summary derived from anonymized synthetic events. Not a medical diagnosis or clinical assessment.",
    residentCode: analysis.residentCode,
    residentName: analysis.residentName,
    activeScenario: analysis.activeScenario,
    baselineSufficiency: analysis.baseline.sufficiency,
    daysAnalyzed: analysis.baseline.daysAnalyzed,
    regularityIndexPct: analysis.lotar.regularityIndexPct,
    baselineRegularityPct: analysis.lotar.baselineRegularityPct,
    regularityDeltaPct: analysis.lotar.regularityDeltaPct,
    lotarClassification: analysis.lotar.classification,
    lotarLabel: analysis.lotar.classificationLabel,
    lotarConfidence: analysis.lotar.confidence,
    metrics: analysis.lotar.metrics,
    anomaliesSummary: analysis.anomalies.map((a) => ({
      title: a.title,
      severity: a.severity,
      robustZ: a.robustZ,
      confidence: a.confidence,
      explanation: a.explanation,
      suppressed: a.suppressed,
    })),
    provenanceBreakdown: analysis.dataProvenanceBreakdown,
  };

  const created = await prisma.reportRecord.create({
    data: {
      residentId: parsed.data.residentId,
      generatedByUserId: auth.user.id,
      reportType: parsed.data.reportType,
      title: `${typeLabel} — ${analysis.residentName} (${periodStart} to ${periodEnd})`,
      periodStart,
      periodEnd,
      summaryJson: JSON.stringify(summary),
    },
    include: { resident: { select: { id: true, code: true, name: true } } },
  });

  await writeAuditLog({
    actor: auth.user,
    action: "REPORT_GENERATED",
    resourceType: "report",
    resourceId: created.id,
    residentId: parsed.data.residentId,
    outcome: "success",
    details: { reportType: parsed.data.reportType, windowDays },
  });

  return NextResponse.json(
    {
      report: {
        ...created,
        summary,
        createdAt: created.createdAt.toISOString(),
      },
    },
    { status: 201 }
  );
}
