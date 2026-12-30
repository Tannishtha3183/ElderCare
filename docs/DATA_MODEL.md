# ElderCare — Data Model Documentation

ElderCare maintains two synchronized Prisma schemas:
- **Local Development (SQLite):** `prisma/schema.prisma` (zero external database setup)
- **Production Deployment (PostgreSQL):** `prisma/schema.postgres.prisma` (pair with RLS, TLS, and KMS encryption at rest)

## Core Entities

1. **User** — Authenticated account (`role`: `resident | caregiver | clinician`, salted `scrypt` `passwordHash`).
2. **Resident** — Older adult profile (`code`, `timezone`, `activeScenario`, `activeContextJson`, `baselinePreferenceJson`, `dataRetentionDays`, `simulationSeed`).
3. **CaregiverAssignment** — Many-to-many link with `accessRole`, `canAcknowledgeAlerts`, quiet hours, and per-category notification toggles.
4. **ConsentSetting** — Per-resident toggle across 7 scopes: `routine_monitoring`, `anomaly_analysis`, `lotar_trends`, `caregiver_alerts`, `clinician_sharing`, `medication_log`, `synthetic_simulation`.
5. **Device** — Adapter registration (`simulated | planned_adapter | disabled`), capability limitations, battery/quality metadata (simulated only), and `isFutureAdapter`.
6. **SensorEvent** — Normalized event table indexed on `[residentId, timestamp]`, `[residentId, localDate]`, `[residentId, activityCategory]`, storing `minuteOfDay` (`0..1439`), `bucket5Min` (`0..287`), `provenance`, and `consentScope`.
7. **Alert** — Hybrid alert table (`dedupeKey` unique so re-evaluation updates evidence without erasing human triage decisions!).
8. **SystemConfig** — Singleton configurable thresholds for MAD robust-z, IQR multiplier, delayed wake cutoff, burst window/count, LOTAR window, corroboration minimum, and aggregation interval.
9. **ReportRecord** — Generated non-diagnostic reports & export receipts.
10. **DeletionRequest** — Retention purge & erasure workflow records.
11. **AuditLog** — Append-only security & operational accountability trail.

## Days × Time-Interval Representation

`buildDailySummaries()` transforms raw `SensorEvent` rows into:
- `buckets5Min`: 288-element array (5-minute intervals) for high-resolution hourly profiling and temporal gap checks.
- `buckets30Min`: 48-element array (30-minute intervals) rendered as the longitudinal Days × Time heatmap matrix.
