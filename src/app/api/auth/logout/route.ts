import { NextRequest, NextResponse } from "next/server";
import {
  clearSessionCookie,
  getSessionUserFromRequest,
  writeAuditLog,
} from "@/lib/auth/session";

export async function POST(req: NextRequest) {
  const user = await getSessionUserFromRequest(req);
  if (user) {
    await writeAuditLog({
      actor: user,
      action: "AUTH_LOGOUT",
      resourceType: "auth",
      outcome: "success",
    });
  }
  const res = NextResponse.json({ ok: true });
  clearSessionCookie(res, req);
  return res;
}
