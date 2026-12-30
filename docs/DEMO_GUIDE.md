# ElderCare — Phase 9 Demo Guide (SolveSphere 2026)

**Live Local URL:** `http://127.0.0.1:3000`  
**No Paid API Keys · No Physical Sensors Required · 100% Deterministic Synthetic Data**

## Quick 5-Minute Judge Walkthrough

1. **Public Website (`/`)** — Introduce *Quiet Decline at Home* (P01). Toggle the interactive Hero Preview between **Normal routine**, **Delayed morning**, and **15-day LOTAR drift** to show why emergency-only monitoring falls short.
2. **Sign in as Family Caregiver (`/login` → Priya Nair)**
   - Credentials (manual login optional): `priya.caregiver@eldercare.demo` / `ElderCareDemo!2026`
   - Overview shows **3 connected residents** with distinct baselines:
     - `RES-01` **Eleanor Vance** — Early bird (~6:53 AM wake), `normal_routine`
     - `RES-02` **Arthur Patel** — Moderate routine, `delayed_routine` (isolated alert)
     - `RES-03` **Margaret Okafor** — Late riser (~9:41 AM wake), `gradual_decline` (LOTAR drift + 3 anomalies)
3. **Open Demo Studio (`/app/demo`)**
   - Show the explicit **`DEMONSTRATION MODE — Synthetic Data Only`** banner.
   - Scroll to **Side-by-Side Resident Routine Comparison** (`Eleanor` vs `Margaret`) — visually proves ElderCare learns each individual's own baseline.
   - Click **Delayed**, **Repeated**, **LOTAR Drift**, and **Inactivity** cards — each regenerates 30 days of stored synthetic events inside a transaction and recalculates insights live.
   - Click **Add 4 synthetic events** and **Recalculate** to watch the ingestion → alert pipeline respond live.
   - Click **Reset default** to cleanly restore Eleanor's normal baseline.
4. **Inspect 4-Layer Explainability (`/app/alerts` & `/app/intelligence`)**
   - Click any alert to show: **1. Observed event → 2. Computed deviation → 3. Model interpretation (non-diagnostic) → 4. Human response**.
   - Click **Mark as expected** (e.g., *Visitors at home*) to demonstrate false-positive mitigation.
5. **Prove Consent-Enforced Clinician Isolation (`/login` → Dr. David Chen)**
   - Credentials: `dr.chen@eldercare.demo` / `ElderCareDemo!2026`
   - Clinician View shows the amber **RBAC Consent Gate** banner: Arthur (`RES-02`) is excluded because `clinician_sharing` is `off`. Direct API calls return `HTTP 403`.
6. **Prove Multi-Tenant Household Isolation (Optional Security Deep Dive)**
   - Log in as `sam.miller@eldercare.demo` / `ElderCareDemo!2026` (Household B).
   - Sees ONLY `RES-04` **Walter Miller** (`repeated_activity`). Threshold edits stay isolated to Walter, and foreign audit IDs render as `[cross-household-redacted]`.
7. **Show Older Adult Respectful Experience (`/login` → Eleanor Vance)**
   - Credentials: `eleanor.resident@eldercare.demo` / `ElderCareDemo!2026`
   - Warm, calm, large-type home summary with no technical scenario simulator clutter and one-tap **I'm doing well** positive check-in.

## Resetting Demo Data Anytime

```bash
npx tsx prisma/seed.ts --force
```
