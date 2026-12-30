import { describe, expect, it } from "vitest";
import {
  createSessionToken,
  hashPassword,
  verifyPassword,
  verifySessionToken,
} from "@/lib/auth/crypto";
import { csvCell } from "@/lib/auth/session";
import {
  generateInvitationToken,
  hashInvitationToken,
  isStrongPassword,
} from "@/lib/auth/invitations";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { generateDeviceApiKey, hashDeviceApiKey } from "@/lib/auth/device-keys";
import { validateAndNormalizeEvent } from "@/lib/ingestion/processor";

describe("Authentication crypto & session token hardening", () => {
  it("hashes and verifies passwords with per-password random salt (scrypt)", () => {
    const h1 = hashPassword("StrongPass!2026");
    const h2 = hashPassword("StrongPass!2026");
    expect(h1).not.toBe(h2); // random salt guarantees distinct hashes
    expect(verifyPassword("StrongPass!2026", h1)).toBe(true);
    expect(verifyPassword("WrongPass", h1)).toBe(false);
  });

  it("signs valid session tokens and rejects tampered payloads or signatures", () => {
    const token = createSessionToken({
      id: "user-1",
      email: "caregiver@eldercare.demo",
      name: "Priya Nair",
      role: "caregiver",
    });
    const payload = verifySessionToken(token);
    expect(payload?.uid).toBe("user-1");
    expect(payload?.role).toBe("caregiver");

    // Tamper with payload to attempt privilege escalation
    const [, sig] = token.split(".");
    const forgedBody = Buffer.from(
      JSON.stringify({
        uid: "user-1",
        email: "attacker@example.com",
        name: "Attacker",
        role: "clinician",
        exp: Math.floor(Date.now() / 1000) + 3600,
      })
    ).toString("base64url");
    expect(verifySessionToken(`${forgedBody}.${sig}`)).toBeNull();
    expect(verifySessionToken(undefined)).toBeNull();
    expect(verifySessionToken("invalid")).toBeNull();
  });

  it("neutralizes spreadsheet formula injection in CSV export cells", () => {
    expect(csvCell("=SUM(A1:A5)")).toBe(`"'=SUM(A1:A5)"`);
    expect(csvCell("+cmd|'/C calc'!A0")).toBe(`"'+cmd|'/C calc'!A0"`);
    expect(csvCell("@IMPORT")).toBe(`"'@IMPORT"`);
    expect(csvCell('Kitchen "Smart" Plug')).toBe(`"Kitchen ""Smart"" Plug"`);
  });

  it("generates unique SHA-256 hashed invitation tokens and enforces password policy", () => {
    const a = generateInvitationToken();
    const b = generateInvitationToken();
    expect(a.rawToken).not.toBe(b.rawToken);
    expect(a.tokenHash).toBe(hashInvitationToken(a.rawToken));
    expect(a.tokenHash).not.toContain(a.rawToken);
    expect(a.tokenHash).toHaveLength(64);

    expect(isStrongPassword("short1A").valid).toBe(false);
    expect(isStrongPassword("alllowercase123").valid).toBe(false);
    expect(isStrongPassword("StrongPass2026").valid).toBe(true);
  });

  it("enforces sliding-window API rate limits and computes Retry-After", () => {
    const key = `unit-test-${Date.now()}`;
    expect(checkRateLimit(key, 2, 60_000).allowed).toBe(true);
    expect(checkRateLimit(key, 2, 60_000).allowed).toBe(true);
    const blocked = checkRateLimit(key, 2, 60_000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThanOrEqual(1);
  });

  it("generates unique SHA-256 hashed hardware device API keys", () => {
    const a = generateDeviceApiKey();
    const b = generateDeviceApiKey();
    expect(a.rawKey.startsWith("ec_dev_")).toBe(true);
    expect(a.keyPrefix.endsWith("...")).toBe(true);
    expect(a.rawKey).not.toBe(b.rawKey);
    expect(a.keyHash).toBe(hashDeviceApiKey(a.rawKey));
    expect(a.keyHash).not.toContain(a.rawKey);
    expect(a.keyHash).toHaveLength(64);
  });

  it("accepts touch/IR/ultrasonic/fall events and blocks passive sensors from medication_routine", () => {
    const okTouch = validateAndNormalizeEvent({
      eventId: "HW-TOUCH-1",
      residentId: "res-1",
      timestamp: "2026-12-30T08:00:00Z",
      eventType: "touch_pressed",
      activityCategory: "wake_up",
      sourceDevice: "Bedside Touch Sensor",
      sourceType: "touch_sensor",
      room: "Bedroom",
      confidence: 0.97,
      provenance: "consented_integration",
      consentScope: "routine_monitoring",
    });
    expect(okTouch.valid).toBe(true);

    const okFall = validateAndNormalizeEvent({
      eventId: "HW-FALL-1",
      residentId: "res-1",
      timestamp: "2026-12-30T08:00:00Z",
      eventType: "fall_detected",
      activityCategory: "inactivity_alert",
      sourceDevice: "Bathroom Fall Detector",
      sourceType: "fall_detector",
      room: "Bathroom",
      durationSeconds: 120,
      confidence: 0.96,
      provenance: "consented_integration",
      consentScope: "routine_monitoring",
    });
    expect(okFall.valid).toBe(true);

    const badIrMed = validateAndNormalizeEvent({
      eventId: "HW-IR-BAD",
      residentId: "res-1",
      timestamp: "2026-12-30T08:00:00Z",
      eventType: "ir_beam_triggered",
      activityCategory: "medication_routine",
      sourceDevice: "Kitchen IR Sensor",
      sourceType: "ir_sensor",
      room: "Kitchen",
      confidence: 0.9,
      provenance: "consented_integration",
      consentScope: "medication_log",
    });
    expect(badIrMed.valid).toBe(false);
  });
});
