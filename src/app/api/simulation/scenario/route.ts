import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { checkResidentAccess, writeAuditLog } from "@/lib/auth/session";
import { jsonError, requireApiUser } from "@/lib/api-helpers";
import { applyScenarioToResident } from "@/lib/pipeline";
import { SCENARIO_IDS } from "@/lib/types";

const scenarioSchema = z.object({
  residentId: z.string().min(1),
  scenario: z.enum(SCENARIO_IDS),
  preserveManual: z.boolean().optional(),
});

export async function POST(req: NextRequest) {
  const auth = await requireApiUser(req, { mutation: true });
  if ("error" in auth) return auth.error;

  if (auth.user.role === "clinician") {
    return jsonError(
      "Clinicians review shared data only and cannot modify simulation scenarios.",
      403
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return jsonError("Invalid JSON payload.", 400);
  }
  const parsed = scenarioSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError("Invalid scenario payload.", 400, parsed.error.issues);
  }

  const access = await checkResidentAccess(auth.user, parsed.data.residentId);
  if (!access.allowed) return jsonError(access.reason ?? "Access denied.", 403);

  const simConsent = await prisma.consentSetting.findUnique({
    where: {
      residentId_scope: {
        residentId: parsed.data.residentId,
        scope: "synthetic_simulation",
      },
    },
  });
  if (simConsent && !simConsent.granted) {
    return jsonError(
      "Synthetic simulation is currently disabled in this resident's Consent & Privacy Centre.",
      403
    );
  }

  const analysis = await applyScenarioToResident(
    parsed.data.residentId,
    parsed.data.scenario,
    { preserveManual: parsed.data.preserveManual ?? true }
  );
  if (!analysis) return jsonError("Resident not found.", 404);

  await writeAuditLog({
    actor: auth.user,
    action: "SIMULATION_SCENARIO_APPLIED",
    resourceType: "resident",
    resourceId: parsed.data.residentId,
    residentId: parsed.data.residentId,
    outcome: "success",
    details: {
      scenario: parsed.data.scenario,
      daysGenerated: analysis.summaries.length,
      anomaliesFound: analysis.anomalies.length,
      lotarClassification: analysis.lotar.classification,
      simulated: true,
    },
  });

  return NextResponse.json({
    ok: true,
    scenario: parsed.data.scenario,
    analysis,
  });
}
