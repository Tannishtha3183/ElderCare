<p align="center">
  <img src="docs/assets/readme-hero.png" alt="ElderCare — Quiet care. Peace of mind." width="100%" />
</p>

<p align="center">
  <a href="#the-difference">Why ElderCare</a> &nbsp;·&nbsp;
  <a href="#see-it-in-action">Live Screenshots</a> &nbsp;·&nbsp;
  <a href="#connect-real-sensors">Sensors</a> &nbsp;·&nbsp;
  <a href="#quick-start">Quick Start</a> &nbsp;·&nbsp;
  <a href="docs/SENSOR_CONNECTION_STEPS.md">Hardware Guide</a> &nbsp;·&nbsp;
  <a href="docs/DEPLOYMENT.md">Deploy Guide</a>
</p>

<p align="center">
  <a href="https://nextjs.org/"><img src="https://img.shields.io/badge/Next.js-16.5-654735?style=flat-square&logo=next.js&logoColor=F7F1E6" alt="Next.js 16.5" /></a>
  <a href="https://www.typescriptlang.org/"><img src="https://img.shields.io/badge/TypeScript-5.8-778568?style=flat-square&logo=typescript&logoColor=F7F1E6" alt="TypeScript 5.8" /></a>
  <a href="https://www.prisma.io/"><img src="https://img.shields.io/badge/Prisma_6-SQLite_%7C_PostgreSQL-A85E43?style=flat-square&logo=prisma&logoColor=F7F1E6" alt="Prisma 6" /></a>
  <a href="#verification-limitations--roadmap"><img src="https://img.shields.io/badge/Tests-20%2F20_Passing-778568?style=flat-square" alt="Vitest 20/20 Passing" /></a>
  <a href="#speak-every-homes-language"><img src="https://img.shields.io/badge/Languages-12_(100%25_UI)-654735?style=flat-square" alt="12 Languages" /></a>
  <a href="#security-privacy--governance"><img src="https://img.shields.io/badge/Cameras-Zero-A85E43?style=flat-square" alt="Zero Cameras" /></a>
</p>

---

### Most elderly care technology waits for a siren.

Panic buttons only help after a fall. Cameras strip away the comfort of home. Fixed threshold rules cry wolf every time a grandparent sleeps in on a Sunday or hosts family for tea.

**ElderCare listens to the rhythm of ordinary days instead.**  
It learns what *normal* looks like for **each individual** — morning tea, meals, rest, and movement — catches slow 15-day changes before they become a crisis, and keeps families and trusted doctors informed **without a single camera, microphone, or GPS tracker**.

> **Honest prototype note:** Demo mode runs on anonymized synthetic households and clearly labeled sample data. ElderCare is **not** a medical diagnostic tool, **never** calls emergency services automatically, and keeps humans in charge of every decision.

---

<p align="center">
  <img src="docs/assets/readme-pipeline.png" alt="5-stage ElderCare intelligence pipeline" width="100%" />
</p>

---

## The Difference

<p align="center">
  <img src="docs/assets/readme-scenarios.png" alt="5-scenario comparison: Normal vs Delayed vs Repeated vs 15-Day Decline vs Inactivity" width="100%" />
</p>

| | Emergency Buttons | Indoor Cameras | Fixed Thresholds | **ElderCare** |
| :--- | :---: | :---: | :---: | :---: |
| Catches **gradual 15-day drift** | ✗ | Rare | ✗ | **✓ LOTAR window** |
| Learns each person's **own** schedule | ✗ | ✗ | ✗ | **✓ Weekday & weekend** |
| **Zero cameras** & dignified privacy | ✓ | ✗ | ✓ | **✓ Strictly camera-free** |
| Works **before buying hardware** | ✗ | ✗ | ✗ | **✓ Option C hybrid** |
| Connects **DIY ESP32 / Pi / HA** sensors | ✗ | ✗ | Locked | **✓ Open HTTPS webhook** |
| Suppresses **expected off-days** (guests, rest) | — | Poor | Poor | **✓ Context-aware** |
| Explains **why** an alert fired | ✗ | ✗ | Generic | **✓ 4-layer reasoning** |
| Sends **"all-well" positive check-ins** | ✗ | ✗ | Rare | **✓ Built in** |

---

## See It in Action

*Real captures from the running ElderCare application — zero mockups.*

<table>
  <tr>
    <td width="50%" align="center" valign="top">
      <img src="docs/screenshots/landing.png" alt="ElderCare welcome and login page" /><br/>
      <sub><b>Warm Welcome &amp; Inline Auth</b> — Arched heritage art straight into Log in / Sign up</sub>
    </td>
    <td width="50%" align="center" valign="top">
      <img src="docs/screenshots/dashboard-hi.png" alt="ElderCare Hindi caregiver dashboard" /><br/>
      <sub><b>Caregiver Home (Hindi)</b> — Indian profiles, match %, and 5-scenario switcher</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center" valign="top">
      <img src="docs/screenshots/sensors-key.png" alt="One-time X-Device-Key and ESP32/Python/curl snippets" /><br/>
      <sub><b>One-Time Sensor Key</b> — Auto-generated <code>curl</code>, <code>ESP32</code> &amp; <code>Python</code> code</sub>
    </td>
    <td width="50%" align="center" valign="top">
      <img src="docs/screenshots/sensors-live.png" alt="Attached sensor online live view" /><br/>
      <sub><b>Live Attached Hardware</b> — Online status, test signal, key rotation &amp; guide download</sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center" valign="top">
      <img src="docs/screenshots/privacy-ta.png" alt="Tamil consent and privacy controls" /><br/>
      <sub><b>Consent Controls (Tamil)</b> — Per-scope sharing enforced on every API route</sub>
    </td>
    <td width="50%" align="center" valign="top">
      <img src="docs/screenshots/reports-ur-rtl.png" alt="Urdu RTL PDF and CSV reports" /><br/>
      <sub><b>Automatic RTL Layout (Urdu)</b> — Printable PDF &amp; formula-safe CSV exports</sub>
    </td>
  </tr>
</table>

---

## Connect Real Sensors

<p align="center">
  <img src="docs/assets/readme-sensors.png" alt="10 non-camera sensors supported by ElderCare" width="100%" />
</p>

Open **Home Sensors → Attach sensor** inside the app, pick your room and sensor type, and paste the one-time `X-Device-Key` into your device:

```bash
curl -X POST "https://YOUR_ELDERCARE_DOMAIN/api/events/ingest" \
  -H "Content-Type: application/json" \
  -H "X-Device-Key: ec_dev_YOUR_ONE_TIME_KEY" \
  -d '{"eventType":"ultrasonic_presence","activityCategory":"daily_movement","distanceCm":48,"confidence":0.94}'
```

- **ESP32 wiring & Arduino sketches** (including the 5V→3.3V divider warning for `HC-SR04`)
- **Raspberry Pi Python bridge** & **Home Assistant YAML** for Zigbee / BLE / Matter / MQTT
- **Safety built in:** Passive sensors (IR, Touch, Ultrasonic) are blocked from claiming `medication_routine`; Fall Detectors create human check-in alerts only — never auto-dialing EMS.

**Read the full step-by-step guide → [`docs/SENSOR_CONNECTION_STEPS.md`](docs/SENSOR_CONNECTION_STEPS.md)** *(also downloadable inside `/app/devices` via **Connection guide**).*

---

## Speak Every Home's Language

<p align="center">
  <img src="docs/assets/readme-languages.png" alt="12 languages supported offline with 100 percent active UI coverage including Urdu RTL" width="100%" />
</p>

---

## Quick Start

Run the entire platform locally in under 2 minutes — **zero paid API keys, zero hardware required.**

```bash
git clone https://github.com/Tannishtha3183/ElderCare.git
cd ElderCare
cp .env.example .env
npm install
npm run db:setup     # Generates Prisma client, creates SQLite DB, seeds synthetic homes
npm run dev          # http://localhost:3000
```

**Sample accounts** *(password: `ElderCareDemo!2026`, or click a role card when `ENABLE_DEMO_AUTH="true"`)*:

| Role | Account | Email | What You See |
| :--- | :--- | :--- | :--- |
| **Family Caregiver** | Priya Nair | `priya.caregiver@eldercare.demo` | `RES-01` Lakshmi Iyer · `RES-02` Rajesh Kulkarni · `RES-03` Kamala Deshmukh + Demo Studio |
| **Household B** | Suresh Verma | `suresh.verma@eldercare.demo` | Isolated household (`RES-04` Mohan Verma) proving zero cross-tenant leaks |
| **Doctor** | Dr. Ananya Sharma | `dr.sharma@eldercare.demo` | Read-only trends; `RES-02` blocked (`HTTP 403`) by `clinician_sharing = false` |
| **Older Adult** | Lakshmi Iyer | `lakshmi.iyer@eldercare.demo` | Simple check-in view, Text Size, consent switches, PDF/CSV exports & deletion |

---

## Deep Dive — For Judges & Engineers

<details>
<summary><b>1. Three Role Experiences &amp; All 14 App Routes</b></summary>

<br/>

- **Older Adult (`resident`):** Accessible calm home view, live Text Size control, one-tap check-in, full consent/sharing toggles, PDF/CSV data export, retention & deletion requests.
- **Family Caregiver (`caregiver`):** Multi-resident overview, Daily Routine timeline, 15-Day Patterns (LOTAR), Safety & Alerts triage (`acknowledge`, `resolve`, `snooze`, `expected`), Care Circle hashed invitations, sensor attachment & key rotation, PDF/CSV reports, and Demo Studio.
- **Doctor (`clinician`):** Read-only analytical summaries strictly gated to older adults who enabled `clinician_sharing`.

**Routes:** `/` · `/login` · `/invite/[token]` · `/app` · `/app/residents` · `/app/timeline` · `/app/intelligence` · `/app/anomalies` · `/app/trends` · `/app/alerts` · `/app/caregivers` · `/app/clinician` · `/app/devices` · `/app/privacy` · `/app/reports` · `/app/settings` · `/app/demo`

</details>

<details>
<summary><b>2. Statistical &amp; AI Methodology (Zero Black Boxes)</b></summary>

<br/>

Every score in [`src/lib/ai/`](src/lib/ai) is deterministic and reproducible from the same seed:

- **Temporal Alignment:** Resident-timezone conversion into **`288` five-minute buckets/day** (`floor(minuteOfDay / 5)`).
- **Personalized Baseline:** Separate **weekday** and **weekend** distributions using **Median**, **Q1/Q3**, **IQR**, and **MAD** (one off-day never skews a person's baseline).
- **Modified Robust Z-Score (Iglewicz–Hoaglin):** `z = 0.6745 × (x − median) / MAD`, falling back cleanly to `IQR / 1.349` when `MAD = 0`.
- **Tukey Outlier Fences:** `[Q1 − 1.5 × IQR, Q3 + 1.5 × IQR]`.
- **Regularity Index:** **Cosine similarity** between 24-hour activity vectors (`0–100%`).
- **LOTAR 15-Day Sliding Window:** **OLS linear slope** per day + **Cohen's *d*** effect size classifying `temporary_variation`, `repeated_short_term_anomaly`, `persistent_behavioural_deviation`, or `potential_long_term_decline`.
- **4-Layer Alert Explainability:** `(1) Observed event` → `(2) Computed deviation` → `(3) Model interpretation` → `(4) Human response`.

Full math and limitations: [`docs/AI_METHODOLOGY.md`](docs/AI_METHODOLOGY.md).

</details>

<details>
<summary><b>3. Security, Privacy &amp; Governance</b></summary>

<br/>

- **Passwords &amp; Sessions:** Salted `scrypt` hashing (`timingSafeEqual`), HMAC-SHA256 signed `HttpOnly` / `SameSite=Lax` cookies; production runtime fails closed if `SESSION_SECRET` is unset or weak.
- **Multi-Tenant Isolation:** Household-scoped DB queries, primary vs. secondary caregiver boundaries, per-resident `ResidentThresholdConfig`, and `[cross-household-redacted]` audit masking.
- **Hardware Key Security:** `ec_dev_...` keys displayed **once**, stored strictly as unique SHA-256 hashes; instant revocation on rotation; monotonic `lastEventAt`; sanitized metadata capped at `2048` bytes.
- **Invitations:** CSPRNG single-use tokens stored as SHA-256 hashes with expiry and revocation.
- **Web &amp; Export Hardening:** CSRF `Origin` checks, sliding-window rate limits, strict CSP, `Permissions-Policy: camera=(), microphone=(), geolocation=()`, and CSV formula-injection neutralization (`csvCell()`).

</details>

<details>
<summary><b>4. Database Schema &amp; REST API Overview</b></summary>

<br/>

```mermaid
erDiagram
  User ||--o{ CaregiverAssignment : holds
  User ||--o{ Resident : owns
  Resident ||--o{ CaregiverAssignment : grants
  Resident ||--o{ ConsentSetting : controls
  Resident ||--o| ResidentThresholdConfig : tunes
  Resident ||--o{ Device : attaches
  Resident ||--o{ SensorEvent : records
  Resident ||--o{ Alert : generates
  Resident ||--o{ ReportRecord : exports
  Resident ||--o{ DeletionRequest : requests
  Resident ||--o{ Invitation : invites
  Device ||--o{ SensorEvent : emits
```

Standalone tables: `SystemConfig` and `AuditLog`. Full SQLite/PostgreSQL schema parity (`prisma/schema.prisma` & `prisma/schema.postgres.prisma`).

**Key Endpoints:** `GET /api/health` · `/api/auth/{register,login,logout,me,demo}` · `/api/residents/[id]/{,analysis,events}` · `GET/POST /api/devices` · `PATCH/DELETE /api/devices/[id]` · `POST /api/devices/[id]/rotate-key` · `POST /api/events/ingest` *(dual auth: `X-Device-Key` or session)* · `/api/alerts/[id]` · `/api/simulation/{scenario,demo-action}` · `/api/caregivers` · `/api/invitations/**` · `/api/privacy/{consents,deletion,export}` · `/api/reports/[id]/export?format=pdf|csv` · `/api/settings` · `/api/audit`.

Full contracts: [`docs/API.md`](docs/API.md) · [`docs/DATA_MODEL.md`](docs/DATA_MODEL.md).

</details>

<details>
<summary><b>5. Deployment Playbook &amp; Environment Variables</b></summary>

<br/>

- **Vercel + Neon / Supabase PostgreSQL** *(recommended)*: `vercel.json` automatically invokes `node scripts/prepare-prisma.mjs` to pick `prisma/schema.postgres.prisma` whenever `DATABASE_URL` starts with `postgres://` or `postgresql://`.
- **Render One-Click Blueprint:** `render.yaml` + multi-stage `Dockerfile` (dynamic `${PORT:-3000}`, `AUTO_PUSH_SCHEMA=true`, `/api/health`).
- **Docker Compose:** `docker compose -f docker-compose.postgres.yml up --build -d`.

| Variable | Local | Production | Notes |
| :--- | :--- | :--- | :--- |
| `DATABASE_URL` | `file:./dev.db` | `postgresql://...sslmode=require` | Auto-selects Prisma schema |
| `SESSION_SECRET` | Dev fallback | **Required (48+ chars)** | Fails closed in prod if unset |
| `ENABLE_DEMO_AUTH` | `"true"` | **`"false"`** | Hides demo cards & disables `/api/auth/demo` |
| `FORCE_SECURE_COOKIES` | `"false"` | **`"true"`** | Enforces `Secure` cookies over HTTPS |
| `ALLOW_INSECURE_LOCAL` | `"true"` | **`"false"`** | Plain-HTTP local `npm run start` only |
| `AUTO_PUSH_SCHEMA` | `"false"` | `"true"` *(Render/Docker)* | Runs `prisma db push --skip-generate` on boot |

Step-by-step instructions: [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md).

</details>

<details>
<summary id="verification-limitations--roadmap"><b>6. Verification, Limitations &amp; Roadmap</b></summary>

<br/>

**Verified right now:**
- `npm run lint` / `npm run typecheck` — **0 errors**
- `npm test` (`vitest run`) — **2 files, 20/20 passed**
- `prisma validate --schema prisma/schema.postgres.prisma` — **Valid**
- 12-language dictionary coverage — **`100%` across all 12 locales**
- `npm run build` (via `scripts/prepare-prisma.mjs`) — **Passed**
- Live `/api/health` & `/sensor-connection-steps.md` — **HTTP `200`**
- Live hardware cycle (`attach → headless push → rotate → 401 old key → delete`) — **Passed**
- Playwright visual QA (`1440px`, `1280px`, `768px`, `390px`, EN & HI) — **`0` console errors · `0` page errors · `0` overflows**

**Honest status matrix:**
- **Implemented:** 14 app views, 3 role portals, RBAC & consent gates, multi-household isolation, hashed invitations, pure-TS PDF & CSV exports, 12 languages, MAD/IQR/LOTAR engine, 4-layer alerts, Demo Studio, `X-Device-Key` hardware API, deploy configs.
- **Live-hardware ready:** Touch, IR, Ultrasonic, non-camera Fall Detector, PIR, Door/Fridge, Smart Plug, Bed Pad, Smart Pillbox via ESP32, Raspberry Pi, or Home Assistant.
- **Simulated:** Pre-seeded 30-day multi-resident streams and battery levels (labeled `Sample data`).
- **Pre-production gaps:** Live PostgreSQL runtime & RLS test (no local Docker/psql here), Redis/Upstash rate limiter, external email/SMS provider, legal/DPIA & regulatory review.
- **Research-stage AI:** LSTM, Hierarchical HMM, and synthetic augmentation stubs (`ai-service/lotar_engine.py`).

</details>

<details>
<summary><b>7. Repository Structure &amp; Complete Docs Index</b></summary>

<br/>

```text
ElderCare/
├── ai-service/lotar_engine.py         # Research-stage Python AI interface stub
├── docs/
│   ├── assets/                        # Editorial README banners (2x Retina PNGs)
│   ├── screenshots/                   # Real verified app captures
│   ├── SENSOR_CONNECTION_STEPS.md     # Wiring, ESP32, Pi, Home Assistant & troubleshooting
│   ├── DEPLOYMENT.md                  # Vercel, Render, Docker & production checklist
│   ├── ARCHITECTURE.md                # System architecture & Option C blueprint
│   ├── API.md                         # REST API contracts
│   ├── DATA_MODEL.md                  # Schema & entity docs
│   ├── AI_METHODOLOGY.md              # Statistical formulas, LOTAR & limitations
│   ├── DEMO_GUIDE.md                  # Evaluator walkthrough script
│   ├── DEMO_LIMITATIONS.md            # Prototype transparency report
│   ├── RELEASE_AUDIT_RC1.md           # Phase 8 hardening audit
│   └── PHASE_9_AUDIT.md               # Phase 9 visual QA audit
├── prisma/                            # schema.prisma, schema.postgres.prisma, seed.ts
├── public/                            # Minimal Indian Heritage artwork + downloadable guide
├── scripts/                           # prepare-prisma.mjs, backup-sqlite.ps1
├── src/
│   ├── app/                           # Landing, login, invite, 14 /app views & /api routes
│   ├── components/                    # Design system, charts, auth forms, shell, i18n
│   └── lib/                           # ai/, auth/, i18n/ (12 locales), ingestion/, security/, pdf.ts
├── tests/                             # auth-security.test.ts · engine.test.ts
└── Dockerfile · docker-compose.postgres.yml · render.yaml · vercel.json
```

</details>

---

## NPM Scripts

```bash
npm run dev                # Start local dev server
npm run check              # Run typecheck + Vitest (20/20) + production build
npm run build:postgres     # Generate Postgres Prisma client & build
npm run db:postgres:push   # Push schema to managed PostgreSQL
npx tsx prisma/seed.ts --force   # Reset local synthetic demo data
```

---

<p align="center">
  <sub>Built with dignity and restraint for <b>SolveSphere 2026 — AI &amp; DS Ideathon (P01: Quiet Decline at Home)</b>.<br/>
  No open-source license file is currently attached; all rights remain reserved until one is chosen.</sub>
</p>
