import { NextRequest, NextResponse } from "next/server";
import {
  getSessionUserFromRequest,
  isSafeOrigin,
  writeAuditLog,
} from "@/lib/auth/session";
import type { SafeUser } from "@/lib/types";

export function jsonError(message: string, status = 400, details?: unknown) {
  return NextResponse.json(
    {
      error: message,
      ...(details !== undefined ? { details } : {}),
    },
    { status }
  );
}

export async function requireApiUser(
  req: NextRequest,
  options?: { mutation?: boolean }
): Promise<{ user: SafeUser } | { error: NextResponse }> {
  if (options?.mutation && !isSafeOrigin(req)) {
    await writeAuditLog({
      action: "CSRF_ORIGIN_BLOCKED",
      resourceType: "api",
      resourceId: req.nextUrl.pathname,
      outcome: "denied",
    });
    return { error: jsonError("Cross-origin state-changing request rejected.", 403) };
  }
  const user = await getSessionUserFromRequest(req);
  if (!user) {
    return { error: jsonError("Authentication required.", 401) };
  }
  return { user };
}
