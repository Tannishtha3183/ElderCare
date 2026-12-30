# ElderCare — Architecture Overview (Option C)

## 1. Strategic Architecture: Software-First Hybrid

ElderCare follows **Option C**: a fully functional software-first web platform with an independent, vendor-neutral ingestion layer so optional ambient sensors can attach later with zero changes to the behavioural AI engine or dashboards.

```text
[ Simulated Generator ] ──┐
[ Manual Consent Form ] ──┼──> POST /api/events/ingest (Zod + Guardrails + Consent Gate)
[ Future SensorAdapter ] ─┘             │
   (PIR, Door, Fridge,                  ▼
    Smart Plug, Bed,         5-Min Temporal Alignment & Deduplication
    LiDAR, UWB, Vib.)                   │
                                        ▼
                             Prisma ORM (SQLite dev / PostgreSQL prod)
                                        │
                  ┌─────────────────────┼─────────────────────┐
                  ▼                     ▼                     ▼
     Personal Baseline Engine   Short-Term Anomaly     LOTAR 15-Day Engine
      (Weekday/Weekend IQR)     (MAD / Robust Z)       (Slope, Cohen's d, Cos Sim)
                  └─────────────────────┼─────────────────────┘
                                        ▼
                          Hybrid Alert Intelligence Engine
                    (5 Categories + Context-Tag Suppression)
                                        │
                  ┌─────────────────────┼─────────────────────┐
                  ▼                     ▼                     ▼
          Older Adult UI        Family Caregiver UI      Clinician UI
```

## 2. Module Layout

- `src/app/` — Next.js App Router public landing (`/`), login (`/login`), and role-protected `/app/*` workspace (13 sections).
- `src/app/api/` — Authenticated, CSRF-checked, Zod-validated REST API handlers.
- `src/lib/ingestion/` — Normalized event validation, 15-second jitter deduplication, 5-min/30-min bucketing, and `SensorAdapter` / interoperability contract registry.
- `src/lib/ai/` — Deterministic TypeScript statistical engine (`stats.ts`, `baseline.ts`, `anomaly.ts`, `lotar.ts`, `alerts.ts`).
- `src/lib/simulation/` — Seeded `mulberry32` synthetic generator for 3 distinct residents and 5 scenarios.
- `src/lib/auth/` — Salted `scrypt` hashing, HMAC-SHA256 session cookies, server-side RBAC, consent scope verification, and audit logging.
- `src/lib/pipeline.ts` — Orchestrates ingestion → baseline → anomalies → LOTAR → alert persistence without clobbering human triage decisions.
- `ai-service/` — Optional Python reference implementation matching robust-z parity plus research-stage stubs for LSTM and Hierarchical HMM.

## 3. Architectural Safety Boundaries

1. **No Camera, Mic, or Silent Tracking:** Browser APIs never silently poll location, camera, or microphone.
2. **Sensor Capability Guardrail:** Passive motion (`pir_motion`) is hard-blocked from asserting `medication_routine` events in `validateAndNormalizeEvent()`.
3. **Human-Led Escalation:** Critical alerts guide caregivers through direct human contact; ElderCare never dials emergency services or unlocks smart locks automatically.
4. **Live Consent Isolation:** Clinicians only see residents with active `clinician_sharing` consent enforced at the API layer (HTTP `403` + audit log on denial).
