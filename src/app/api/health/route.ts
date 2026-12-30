import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

/**
 * Operational readiness / health check endpoint.
 * Never exposes secrets, stack traces, or personal data.
 */
export async function GET() {
  const startedAt = Date.now();
  try {
    await prisma.$queryRaw`SELECT 1`;
    const dbUrl = process.env.DATABASE_URL ?? "";
    const dbEngine = dbUrl.startsWith("postgres") ? "postgresql" : "sqlite";
    return NextResponse.json(
      {
        status: "ok",
        service: "eldercare-platform",
        version: "1.0.0-rc1",
        database: { status: "connected", engine: dbEngine },
        latencyMs: Date.now() - startedAt,
        uptimeSeconds: Math.round(process.uptime()),
        demoAuthEnabled: process.env.ENABLE_DEMO_AUTH !== "false",
        timestamp: new Date().toISOString(),
      },
      { status: 200 }
    );
  } catch {
    return NextResponse.json(
      {
        status: "degraded",
        service: "eldercare-platform",
        database: { status: "unreachable" },
        timestamp: new Date().toISOString(),
      },
      { status: 503 }
    );
  }
}
