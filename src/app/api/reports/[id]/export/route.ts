import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { checkResidentAccess, csvCell, writeAuditLog } from "@/lib/auth/session";
import { jsonError, requireApiUser } from "@/lib/api-helpers";
import { safeJsonParse } from "@/lib/pipeline";
import { SimplePdfBuilder } from "@/lib/pdf";

interface ReportSummary {
  disclaimer?: string;
  regularityIndexPct?: number;
  baselineRegularityPct?: number;
  lotarLabel?: string;
  lotarConfidence?: number;
  daysAnalyzed?: number;
  metrics?: Array<{
    label: string;
    baselineMean: number;
    recentMean: number;
    deltaPercent: number;
    concernLevel: string;
  }>;
  anomaliesSummary?: Array<{
    title: string;
    explanation: string;
  }>;
}

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiUser(req);
  if ("error" in auth) return auth.error;

  const { id } = await context.params;
  const format = req.nextUrl.searchParams.get("format") === "csv" ? "csv" : "pdf";

  const report = await prisma.reportRecord.findUnique({
    where: { id },
    include: { resident: { select: { id: true, code: true, name: true } } },
  });
  if (!report) return jsonError("Report not found.", 404);

  const access = await checkResidentAccess(auth.user, report.residentId);
  if (!access.allowed) return jsonError(access.reason ?? "Access denied.", 403);

  const summary = safeJsonParse<ReportSummary>(report.summaryJson, {});

  await writeAuditLog({
    actor: auth.user,
    action: "REPORT_EXPORTED",
    resourceType: "report",
    resourceId: report.id,
    residentId: report.residentId,
    outcome: "success",
    details: { format },
  });

  if (format === "csv") {
    const lines: string[] = [
      ["Report Title", csvCell(report.title)].join(","),
      ["Family Member", csvCell(report.resident.name)].join(","),
      ["Period", csvCell(`${report.periodStart} to ${report.periodEnd}`)].join(","),
      ["Routine Regularity (%)", csvCell(summary.regularityIndexPct ?? "")].join(","),
      ["Pattern Check", csvCell(summary.lotarLabel ?? "")].join(","),
      ["Confidence (%)", csvCell(summary.lotarConfidence ?? "")].join(","),
      "",
      ["Everyday Measure", "Usual Day", "Recent Days", "Change (%)", "Status"].join(","),
    ];
    for (const m of summary.metrics ?? []) {
      lines.push(
        [
          csvCell(m.label),
          csvCell(m.baselineMean),
          csvCell(m.recentMean),
          csvCell(m.deltaPercent),
          csvCell(m.concernLevel),
        ].join(",")
      );
    }
    if (summary.anomaliesSummary?.length) {
      lines.push("", ["Notable Change", "What Happened"].join(","));
      for (const a of summary.anomaliesSummary) {
        lines.push([csvCell(a.title), csvCell(a.explanation)].join(","));
      }
    }
    return new NextResponse(lines.join("\n"), {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="eldercare-${report.resident.code}-${report.reportType}.csv"`,
        "X-Content-Type-Options": "nosniff",
      },
    });
  }

  const pdf = new SimplePdfBuilder();
  pdf.addBanner(
    report.title,
    `Family member: ${report.resident.name} | Period: ${report.periodStart} to ${report.periodEnd}`
  );
  pdf.addSectionHeading("Overview");
  pdf.addKeyValues([
    ["Family member", report.resident.name],
    ["Date range", `${report.periodStart} to ${report.periodEnd}`],
    [
      "Daily rhythm score",
      summary.regularityIndexPct !== undefined
        ? `${summary.regularityIndexPct}% (usual: ${summary.baselineRegularityPct ?? "-"}%)`
        : "Snapshot",
    ],
    ["Pattern summary", summary.lotarLabel ?? "Regular summary"],
    ["Days reviewed", String(summary.daysAnalyzed ?? "-")],
  ]);

  if (summary.metrics?.length) {
    pdf.addSectionHeading("How Recent Days Compare");
    pdf.addTable(
      ["Everyday Activity", "Usual", "Recent", "Change", "Status"],
      summary.metrics.map((m) => [
        m.label,
        String(m.baselineMean),
        String(m.recentMean),
        `${m.deltaPercent >= 0 ? "+" : ""}${m.deltaPercent}%`,
        m.concernLevel,
      ]),
      [185, 70, 70, 75, 95]
    );
  }

  if (summary.anomaliesSummary?.length) {
    pdf.addSectionHeading("Notable Routine Changes");
    for (const a of summary.anomaliesSummary) {
      pdf.addParagraph(`${a.title}: ${a.explanation}`, 9.5, 13);
    }
  }

  pdf.addSectionHeading("Important Note");
  pdf.addParagraph(
    "This summary describes everyday routine patterns using sample data to help families stay connected. It is not a medical check-up or diagnosis.",
    9,
    13
  );

  const bytes = pdf.build();
  return new NextResponse(new Uint8Array(bytes), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="eldercare-${report.resident.code}-${report.reportType}.pdf"`,
      "X-Content-Type-Options": "nosniff",
    },
  });
}
