import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { checkResidentAccess, csvCell, writeAuditLog } from "@/lib/auth/session";
import { jsonError, requireApiUser } from "@/lib/api-helpers";
import { computeResidentAnalysis } from "@/lib/pipeline";
import { SimplePdfBuilder } from "@/lib/pdf";

const MAX_EXPORT_ROWS = 5000;

export async function GET(req: NextRequest) {
  const auth = await requireApiUser(req);
  if ("error" in auth) return auth.error;

  const residentId = req.nextUrl.searchParams.get("residentId");
  const format = req.nextUrl.searchParams.get("format") === "pdf" ? "pdf" : "csv";
  if (!residentId) return jsonError("residentId query parameter is required.", 400);

  const access = await checkResidentAccess(auth.user, residentId);
  if (!access.allowed) return jsonError(access.reason ?? "Access denied.", 403);

  const resident = await prisma.resident.findUnique({
    where: { id: residentId },
    include: { consents: true },
  });
  if (!resident) return jsonError("Family member not found.", 404);

  const allowMedication =
    resident.consents.find((c) => c.scope === "medication_log")?.granted ?? false;

  const analysis = await computeResidentAnalysis(residentId);
  const events = await prisma.sensorEvent.findMany({
    where: {
      residentId,
      ...(!allowMedication ? { NOT: { activityCategory: "medication_routine" } } : {}),
    },
    orderBy: { timestamp: "desc" },
    take: MAX_EXPORT_ROWS,
  });

  await prisma.reportRecord.create({
    data: {
      residentId,
      generatedByUserId: auth.user.id,
      reportType: "data_export",
      title: `Routine Export (${format.toUpperCase()}) - ${resident.name}`,
      periodStart: analysis?.summaries[0]?.localDate ?? "",
      periodEnd: analysis?.summaries[analysis.summaries.length - 1]?.localDate ?? "",
      summaryJson: JSON.stringify({
        eventRowsExported: events.length,
        medicationLogIncluded: allowMedication,
        truncated: events.length === MAX_EXPORT_ROWS,
        format,
        syntheticPrototype: true,
      }),
    },
  });

  await writeAuditLog({
    actor: auth.user,
    action: "RESIDENT_DATA_EXPORTED",
    resourceType: "resident",
    resourceId: residentId,
    residentId,
    outcome: "success",
    details: { format, eventCount: events.length, medicationLogIncluded: allowMedication },
  });

  if (format === "pdf") {
    const pdf = new SimplePdfBuilder();
    pdf.addBanner(
      `Personal Routine Summary - ${resident.name}`,
      `Exported ${new Date().toLocaleDateString("en-IN")} | Sample home records (non-diagnostic)`
    );
    pdf.addSectionHeading("Profile & Sharing Settings");
    pdf.addKeyValues([
      ["Name", resident.name],
      ["Age", String(resident.age)],
      ["Data kept for", `${resident.dataRetentionDays} days`],
      ["Medicine notes included", allowMedication ? "Yes" : "No (paused)"],
      ["Total records exported", String(events.length)],
    ]);

    pdf.addSectionHeading("Recent Daily Records (Latest 40)");
    pdf.addTable(
      ["Date", "Activity", "Room", "Source"],
      events.slice(0, 40).map((e) => [
        e.localDate,
        e.activityCategory.replace(/_/g, " "),
        e.room ?? "-",
        e.sourceDevice,
      ]),
      [75, 130, 95, 195]
    );

    const bytes = pdf.build();
    return new NextResponse(new Uint8Array(bytes), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="eldercare-${resident.code}-summary.pdf"`,
        "X-Content-Type-Options": "nosniff",
      },
    });
  }

  const header = "date,time,activity,room,source\n";
  const rows = events
    .map((e) =>
      [
        csvCell(e.localDate),
        csvCell(e.timestamp.toISOString()),
        csvCell(e.activityCategory.replace(/_/g, " ")),
        csvCell(e.room ?? ""),
        csvCell(e.sourceDevice),
      ].join(",")
    )
    .join("\n");
  return new NextResponse(header + rows, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="eldercare-${resident.code}-summary.csv"`,
      "X-Content-Type-Options": "nosniff",
    },
  });
}
