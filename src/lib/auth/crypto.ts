import crypto from "crypto";
import type { UserRole } from "@/lib/types";

const SESSION_COOKIE_NAME = "eldercare_session";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

// Ephemeral fallback ONLY for local dev/test or Next.js build phase.
// In live production runtime, SESSION_SECRET must be set (>= 16 chars; >= 32 recommended).
const g = globalThis as unknown as { __eldercareSessionSecret?: string };
function getSecret(): string {
  const fromEnv = process.env.SESSION_SECRET;
  if (fromEnv && fromEnv.length >= 16) return fromEnv;
  if (
    process.env.NODE_ENV === "production" &&
    process.env.NEXT_PHASE !== "phase-production-build" &&
    process.env.ALLOW_INSECURE_LOCAL !== "true"
  ) {
    throw new Error(
      "SESSION_SECRET environment variable must be configured (at least 32 random characters) in production."
    );
  }
  if (!g.__eldercareSessionSecret) {
    g.__eldercareSessionSecret = crypto.randomBytes(48).toString("base64url");
  }
  return g.__eldercareSessionSecret;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(":");
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  const keyBuf = Buffer.from(keyHex, "hex");
  const derivedBuf = crypto.scryptSync(password, salt, keyBuf.length);
  if (keyBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(keyBuf, derivedBuf);
}

export interface SessionPayload {
  uid: string;
  email: string;
  name: string;
  role: UserRole;
  exp: number;
}

function base64urlEncode(str: string): string {
  return Buffer.from(str, "utf8").toString("base64url");
}

function base64urlDecode(b64: string): string {
  return Buffer.from(b64, "base64url").toString("utf8");
}

export function createSessionToken(
  user: { id: string; email: string; name: string; role: UserRole }
): string {
  const payload: SessionPayload = {
    uid: user.id,
    email: user.email,
    name: user.name,
    role: user.role,
    exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS,
  };
  const body = base64urlEncode(JSON.stringify(payload));
  const sig = crypto
    .createHmac("sha256", getSecret())
    .update(body)
    .digest("base64url");
  return `${body}.${sig}`;
}

export function verifySessionToken(token: string | undefined): SessionPayload | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  if (!body || !sig) return null;
  const expectedSig = crypto
    .createHmac("sha256", getSecret())
    .update(body)
    .digest("base64url");
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expBuf)) return null;
  try {
    const parsed = JSON.parse(base64urlDecode(body)) as SessionPayload;
    if (
      !parsed.uid ||
      !parsed.role ||
      !parsed.exp ||
      parsed.exp < Math.floor(Date.now() / 1000)
    ) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export { SESSION_COOKIE_NAME, SESSION_TTL_SECONDS };
