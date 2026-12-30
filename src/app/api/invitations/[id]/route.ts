import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { canManageResidentSettings, writeAuditLog } from "@/lib/auth/session";
import { jsonError, requireApiUser } from "@/lib/api-helpers";

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireApiUser(req, { mutation: true });
  if ("error" in auth) return auth.error;

  const { id } = await context.params;
  const inv = await prisma.invitation.findUnique({ where: { id } });
  if (!inv) return jsonError("Invitation not found.", 404);

  const canManage = await canManageResidentSettings(auth.user, inv.residentId);
  if (!canManage) {
    return jsonError("Only the resident or primary caregiver may revoke invitations.", 403);
  }
  if (inv.status !== "pending") {
    return jsonError(`Cannot revoke an invitation with status '${inv.status}'.`, 400);
  }

  await prisma.invitation.update({
    where: { id },
    data: { status: "revoked", revokedAt: new Date() },
  });

  await writeAuditLog({
    actor: auth.user,
    action: "INVITATION_REVOKED",
    resourceType: "invitation",
    resourceId: id,
    residentId: inv.residentId,
    outcome: "success",
  });

  return NextResponse.json({ ok: true });
}
