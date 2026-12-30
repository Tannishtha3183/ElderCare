# ElderCare — Phase 8 Release Candidate Engineering Report

**Version:** `1.0.0-rc1`  
**Audit Date:** 2026-12-30  
**Scope:** Independent source verification, multi-tenant isolation, database & backend hardening, cryptographic invitation lifecycle, AI validation, WCAG 2.2 AA review, deployment/ops readiness, and honest status of remaining limitations.

---

## 1. Step 1 — Independent Verification Matrix (Prior Audit Claims)

| Control | Initial Status | Notes |
| --- | --- | --- |
| Audit log isolation | PASS (minor note) | No `null`-residentId auth leaks to residents/clinicians; sensitive keys redacted. Note: own denied attempts still echo attempted `residentId` CUID (Low hardening backlog). |
| Caregiver permission boundaries | PASS | Secondary caregiver cannot edit primary prefs, consents, deletions, devices, or invites. |
| Primary caregiver authorization | FAIL → **FIXED** | Previously modified global singleton `SystemConfig`; now scoped strictly per `ResidentThresholdConfig`. |
| Consent enforcement | PARTIAL → **FIXED** | `POST /api/reports` previously allowed generating empty `lotar_15_day` reports when `lotar_trends = false`; now returns `403`. |
| Medication export filtering | PASS | Exports exclude `medication_routine` when `medication_log` is revoked; `5,000`-row cap with explicit `truncatedAt`. |
| CSV formula injection | PASS | `csvCell()` prefixes leading `=`, `+`, `-`, `@`, `\t`, `\r` with `'`. |
| Timezone-aware simulation | PASS | Dynamic IANA offset resolution via `Intl.DateTimeFormat`. |
| Recurrence detection | PASS | Real prior-3-day check for `repeated_activity_burst` and `extended_inactivity`. |
| Nighttime restlessness detection | PASS | Robust-z/MAD check over `23:00–05:00` with `visitors` context suppression. |
| Notification preferences | PASS | `/api/alerts` flags `mutedByPreference` and supports `?respectPreferences=true`. |
| Sensor configuration & FK integrity | FAIL → **FIXED** | `POST /api/events/ingest` previously accepted foreign `deviceId` or far-future timestamps; now enforces ownership, enabled state, and timestamp bounds. |
| LOTAR processing & explainability | PARTIAL → **FIXED** | Added explicit 4-layer `interpretationLayers` separation (`observedEvents`, `computedDeviations`, `modelInterpretations`, `humanReviewedConclusions`). |

---

## 2. Issues Discovered, Severity & Fixes Applied

| Severity | Finding | Fix |
| --- | --- | --- |
| **High** | Cross-household singleton `SystemConfig` mutation | Added `householdId` on `Resident` + per-resident `ResidentThresholdConfig` (`src/app/api/settings/route.ts`, `src/lib/pipeline.ts`). Seeded isolated Household B (`RES-04` Walter Miller / `sam.miller@eldercare.demo`). |
| **High** | No single-use invitation token lifecycle | Added `Invitation` model (SHA-256 `tokenHash` only), `POST/GET /api/invitations`, `DELETE /api/invitations/[id]`, `GET/POST /api/invitations/accept`, `/invite/[token]` activation page, strong password policy, atomic `$transaction` claim, and deprecated legacy `POST /api/caregivers` (`410`). |
| **High** | Cross-resident `deviceId` FK spoofing & invalid timestamps | Enforced device ownership/enabled status and `[-5y, +10m]` timestamp window in `src/app/api/events/ingest/route.ts` with transactional upserts. |
| **Medium** | No API rate limiting | Added sliding-window limiter (`src/lib/security/rate-limit.ts`) returning `429` + `Retry-After` on `/api/auth/login`, `/api/events/ingest`, and `/api/invitations/accept`. |
| **Medium** | Non-atomic scenario regeneration | Wrapped `applyScenarioToResident()` event replacement + device timestamps + resident update inside `prisma.$transaction`. |
| **Medium** | Missing `lotar_trends` consent check on reports | `POST /api/reports` now rejects `lotar_15_day` and `clinician_review` with `403` when `lotar_trends` is revoked. |
| **Medium** | WCAG 2.2 AA contrast & reduced motion | Darkened `--color-ec-muted` from `#75827C` (3.7:1) to `#596660` (~5.6:1 on `#F7F8F5`) and added `@media (prefers-reduced-motion: reduce)` in `src/app/globals.css`. |
| **Medium** | Missing ops/health/PostgreSQL artifacts | Added `GET /api/health`, `Dockerfile`, `docker-compose.postgres.yml`, `prisma/migrations/README.md`, and `scripts/backup-sqlite.ps1`. |
| **Low** | Self-actor denied audit rows show foreign `residentId` | No PII leaked, but masking foreign `residentId` for non-authorized actors is queued for next hardening sprint. |

---

## 3. Tests Executed & Results

- **`npx prisma validate --schema=prisma/schema.postgres.prisma`:** **PASS** (valid PostgreSQL schema)
- **`scripts/backup-sqlite.ps1`:** **PASS** (`2,596,864` byte snapshot verified)
- **`npm run typecheck` (`tsc --noEmit`):** **PASS** (0 errors)
- **`npm test` (Vitest):** **PASS** (`2` files, `18/18` tests)
- **`npm run build` (Next.js `16.5.3` Turbopack):** **PASS** (23 routes compiled)
- **Live Phase 8 E2E Suite (`http://127.0.0.1:3000`):** **22 / 22 PASS**
  - Health check (`GET /api/health`), Household A vs B isolation, isolated thresholds (`RES-04=95`, `RES-01=60`), cross-tenant `403`s, foreign `deviceId` `400`, year `2099` timestamp `400`, consent-gated report `403`, full invitation lifecycle (create → dup `409` → verify without `tokenHash` → mismatch `403` → weak pw `400` → activate `200` → replay `410` → revoke `410`), legacy `POST /api/caregivers` `410`, 4-layer AI separation, and login rate limit `429`.
- **Visual Browser QA (`browser` subagent):** **BLOCKED** — Chrome remote debugging unavailable (`DevToolsActivePort` ENOENT at `chrome://inspect/#remote-debugging`). **Not claimed as passed.**

---

## 4. Remaining Limitations, Simulated Features & Deployment Readiness

- **Simulated:** All sensor events, battery/quality figures, medication dispenser events, email/SMS notification delivery toggles, and invitation link email delivery (`simulatedInvitePath`).
- **Unimplemented Integrations:** Physical ambient hardware (PIR/LiDAR/UWB/vibration), Matter/Home Assistant live bridges, HL7 FHIR R4 / EHR, SMS/email provider APIs, and verified emergency response handoff.
- **AI Limitations:** Statistical baseline/anomaly/LOTAR models are non-diagnostic, cannot distinguish guests from residents or verify ingestion, and use synthetic data. LSTM and Hierarchical HMM remain research-stage stubs (`ai-service/lotar_engine.py`).
- **Security/Infra Pending for Production:** Single-node in-memory rate limiter (replace with Redis/Upstash), PostgreSQL Row-Level Security (RLS) + KMS encryption + TLS, external immutable audit sink, `ENABLE_DEMO_AUTH="false"`, `FORCE_SECURE_COOKIES="true"`, automated Playwright CI + visual Chrome check, and formal regulatory/DPIA review.
- **Deployment Readiness:** **Release Candidate ready for local/ideathon demonstration & staging validation** — **NOT** cleared for real patient/clinical production deployment until the infrastructure and regulatory items above are completed.

## 5. Recommended Next Phase (Phase 9)
1. Enable Chrome remote debugging (or Playwright CI) to execute desktop/tablet/mobile visual & axe-core accessibility verification.
2. Mask foreign `residentId` on self-actor denied audit rows.
3. Stand up staging PostgreSQL via `docker-compose.postgres.yml` and run `prisma migrate deploy` + Redis rate limiting.
4. Plan an ethically approved, consented single-home pilot using real Matter/Zigbee adapters via `POST /api/events/ingest`.
