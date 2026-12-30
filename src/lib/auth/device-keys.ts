import crypto from "node:crypto";

/**
 * Generates a scoped per-device API key for external HTTP/ESP32/Raspberry Pi sensors.
 * Only the SHA-256 hash is stored in the database; rawKey is displayed once on creation/rotation.
 */
export function generateDeviceApiKey(): {
  rawKey: string;
  keyHash: string;
  keyPrefix: string;
} {
  const rawKey = `ec_dev_${crypto.randomBytes(24).toString("base64url")}`;
  return {
    rawKey,
    keyHash: hashDeviceApiKey(rawKey),
    keyPrefix: `${rawKey.slice(0, 12)}...`,
  };
}

export function hashDeviceApiKey(rawKey: string): string {
  return crypto.createHash("sha256").update(rawKey.trim()).digest("hex");
}
