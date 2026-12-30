# ElderCare — REST API Documentation

All endpoints (except `/api/auth/login`, `/api/auth/demo`, `/api/auth/logout`, `/api/auth/me`) require a valid signed `HttpOnly` session cookie (`eldercare_session`). State-changing mutations verify the request `Origin` header against the host.

## Authentication
- `POST /api/auth/login` — Email/password login verified via salted `scrypt`.
- `POST /api/auth/demo` — One-click role login (`caregiver | clinician | resident`), gated by `ENABLE_DEMO_AUTH !== "false"`.
- `POST /api/auth/logout` — Clears session cookie and logs `AUTH_LOGOUT`.
- `GET /api/auth/me` — Returns current safe user profile or `null`.

## Residents & Analysis
- `GET /api/residents` — Returns ONLY residents authorized for the caller's role & active consent (`clinician_sharing` enforced for clinicians, plus `withheldByConsentCount` with no PII).
- `GET /api/residents/:id?windowDays=15` — Full resident profile, consents, devices, care team, alerts, and live analysis bundle. Returns `403` and logs `RESIDENT_READ_DENIED` if unauthorized.
- `PATCH /api/residents/:id` — Updates `activeContexts`, `dataRetentionDays`, `notes`, or `baselinePreferences` (re-evaluates alerts immediately when context tags change).
- `GET /api/residents/:id/analysis?windowDays=7|15|30&date=YYYY-MM-DD` — Returns baseline, short-term anomalies, LOTAR trends, and daily summaries.
- `GET /api/residents/:id/events?date=&category=&room=&provenance=&limit=` — Filtered chronological events (automatically hides `medication_routine` when `medication_log` consent is off).

## Sensor-Agnostic Event Ingestion
- `POST /api/events/ingest` — Accepts a single `NormalizedEventInput` or `{ events: [...] }` (max 200). Rejects passive motion sensors claiming `medication_routine`, enforces active consent scope, deduplicates, buckets into 5-min slots, and re-runs alerts.

## Simulation
- `POST /api/simulation/scenario` — `{ residentId, scenario }` regenerates 30 days of seeded synthetic data for the resident (`normal_routine | delayed_routine | repeated_activity | gradual_decline | unexpected_inactivity`), preserving manual entries if requested, and re-runs the AI pipeline.

## Alerts
- `GET /api/alerts?residentId=&category=&severity=&status=&includeSuppressed=` — Scoped alert feed + counts.
- `PATCH /api/alerts/:id` — `{ action: "acknowledge"|"resolve"|"snooze"|"expected"|"reopen", note?, snoozeMinutes?, contextTag? }` (blocked for read-only clinician role).

## Devices, Privacy, Caregivers, Reports, Settings & Audit
- `GET /api/devices?residentId=` — Devices + `adapterRegistry` + `interoperabilityContracts`.
- `PATCH /api/devices/:id` — Enable/disable simulated adapter (blocks enabling `isFutureAdapter` devices).
- `GET /api/privacy/consents?residentId=` — Granular consent states, effective role access matrix, deletion request history.
- `PATCH /api/privacy/consents` — Updates single consent scope (`resident` / `caregiver` only; clinicians receive `403`).
- `GET /api/privacy/export?residentId=&format=json|csv` — Downloads resident data export and records `ReportRecord` + audit log.
- `POST /api/privacy/deletion` — Submits retention purge (executes immediately) or full erasure request.
- `GET / POST / PATCH /api/caregivers` — Lists/adds care circle members and updates alert notification preferences & quiet hours.
- `GET / POST /api/reports` — Lists and generates structured non-diagnostic reports (`weekly_caregiver`, `lotar_15_day`, `clinician_review`).
- `GET / PATCH /api/settings` — Reads/updates global statistical thresholds and re-evaluates authorized residents.
- `GET /api/audit?action=&outcome=&limit=` — Filterable immutable audit trail scoped to authorized residents/actor.
