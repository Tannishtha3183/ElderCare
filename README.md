<div align="center">

# ElderCare

**Rooted in the warmth of home. Powered by the intelligence of care.**

*Privacy-first, camera-free daily routine change detection platform for older adults, family caregivers, and trusted doctors.*

[![Next.js 16](https://img.shields.io/badge/Next.js-16-654735?style=flat-square&logo=next.js&logoColor=F7F1E6)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-778568?style=flat-square&logo=typescript&logoColor=F7F1E6)](https://www.typescriptlang.org/)
[![Prisma 6](https://img.shields.io/badge/Prisma-SQLite%20%7C%20PostgreSQL-A85E43?style=flat-square&logo=prisma&logoColor=F7F1E6)](https://www.prisma.io/)
[![Languages](https://img.shields.io/badge/Languages-12%20(100%25%20UI)-D8C2A0?style=flat-square&labelColor=654735)](#core-features)
[![Tests](https://img.shields.io/badge/Vitest-20%2F20%20Passing-778568?style=flat-square)](#testing--verification)
[![No Cameras](https://img.shields.io/badge/Privacy-Zero%20Cameras-654735?style=flat-square)](#security-privacy--safety-guardrails)

**SolveSphere 2026 — AI & DS Ideathon · Problem Statement P01: Quiet Decline at Home**

[Quick Start](#quick-start-zero-paid-api-keys) · [Sensor Connection Guide](docs/SENSOR_CONNECTION_STEPS.md) · [How It Works](#how-the-intelligence-works) · [Deployment](docs/DEPLOYMENT.md) · [Documentation](#documentation-index)

</div>

---

## Overview

Most elderly monitoring products wait for an emergency — a panic button press, a missed check-in call, a camera feed, or a wearable left on a nightstand. They struggle with privacy concerns, forgetfulness, noisy fixed thresholds, and **missing gradual day-by-day changes**.

**ElderCare** takes an **Option C software-first hybrid approach**:
- **Works immediately with zero hardware:** Realistic deterministic synthetic scenarios and manual routine entries let families and evaluators experience the full platform without buying devices.
- **Ready for real low-cost sensors today:** Attach **Touch**, **IR**, **Ultrasonic**, non-camera **Fall Detectors**, **PIR Motion**, **Door / Fridge Contact**, **Smart Plug**, **Under-Bed Pads**, and **Smart Pillboxes** over HTTPS using per-device SHA-256 `X-Device-Key` authentication.
- **Calm, human-centred design:** Styled in a **Minimal Indian Heritage** palette (`#F7F1E6` Sandalwood, `#D8C2A0` Sand, `#A85E43` Terracotta, `#778568` Tulsi, `#654735` Teak) with **12 languages** (including Urdu RTL) and plain, non-frightening language.

> **Important Prototype & Clinical Caution Notice:** ElderCare is a **non-diagnostic** everyday routine awareness platform. It uses **anonymized synthetic profiles** in demo mode, uses **zero cameras**, **never** calls emergency services automatically, and does **not** claim regulatory medical certification (HIPAA / CE / FDA). All alerts require human judgment.

---

## How ElderCare Differs from Conventional Systems

| Capability | Panic Buttons / Emergency-Only | Camera Monitoring | Fixed-Threshold Sensors | **ElderCare** |
| --- | :---: | :---: | :---: | :---: |
| Detects **gradual multi-week drift** | No | Rarely | No | **Yes (15-day LOTAR window)** |
| Learns each person's **own** routine | No | No | No | **Yes (weekday / weekend median & IQR)** |
| **Zero cameras** & dignified privacy | Yes | No | Yes | **Yes (strictly camera-free)** |
| Works **without** buying hardware first | No | No | No | **Yes (Option C synthetic + live webhook)** |
| Reduces false alerts (guests, rest days) | N/A | Poor | Poor | **Yes (context suppression & corroboration)** |
| **Explains why** an alert appeared | No | No | Generic | **Yes (4-layer evidence breakdown)** |
| **Positive "all-well" check-ins** | No | No | Rarely | **Yes** |
| Older-adult **consent & sharing controls** | Minimal | Minimal | Minimal | **Yes (per-scope toggles + clinician gate)** |

---

## Core Features

### 1. Three Role-Specific Experiences
- **Older Adult (`resident`):** Large readable text (with live Text Size controls), peaceful daily overview, simple check-in, full control over sharing/consent toggles, PDF/CSV export, and deletion requests.
- **Family Caregiver (`caregiver`):** Manage connected family profiles, explore **Daily Routine**, **15-Day Patterns (LOTAR)**, **Safety & Alerts**, **Care Circle** invitations, **Home Sensors** attachment, **PDF/CSV Reports**, and **Try Scenarios** (`/app/demo`).
- **Healthcare Professional (`clinician`):** Read-only analytical summaries and longitudinal trend reviews **strictly restricted** to older adults who explicitly turned `clinician_sharing` **ON**.

### 2. Streamlined Public Experience & Full Auth
- Minimal welcome page (`/`) with arched watercolor illustration leading directly into **Log in / Sign up** (`/` & `/login`).
- Salted `scrypt` password hashing, HMAC-SHA256 signed `HttpOnly` cookies, CSRF Origin checks, sliding-window rate limiting, and token-hashed single-use invitations (`/invite/[token]`).
- Setting `ENABLE_DEMO_AUTH="false"` cleanly disables `/api/auth/demo` and hides quick-login demo cards in production.

### 3. 12 Languages — 100% Active UI Coverage
Instant switching across every page (persisted automatically):
- **English** (`en`), **Hindi** (`hi`), **Bengali** (`bn`), **Marathi** (`mr`), **Telugu** (`te`), **Tamil** (`ta`), **Gujarati** (`gu`), **Kannada** (`kn`), **Malayalam** (`ml`), **Punjabi** (`pa`), **Urdu** (`ur`, automatic `dir="rtl"`), and **Spanish** (`es`).
- Includes all new **Home Sensors / Attach sensor** labels, tabs, status badges, and actions (`100%` dictionary coverage verified automatically).

### 4. Practical Reports (PDF & CSV Only)
- Generates clean, printable **PDF** summaries via a zero-dependency TypeScript PDF builder ([`src/lib/pdf.ts`](src/lib/pdf.ts)).
- Exports **CSV** files protected against spreadsheet formula injection (`csvCell()`).

### 5. Live Demo Studio & 5 Reproducible Scenarios
Switch scenarios live in `/app/demo` or the topbar selector to see the real ingestion → baseline → anomaly → LOTAR pipeline recalculate deterministically:
1. **Normal Routine** — Matches personal weekday/weekend baseline; emits positive check-in, zero anomalies.
2. **Delayed Morning Routine** — Wake-up & kitchen activity shift late; flags isolated `delayed_wake` without falsely triggering long-term decline.
3. **Repeated Activity Pattern** — Multiple bathroom/hallway visits clustered in a short interval; flags multi-source corroborated recurrence.
4. **Gradual 15-Day Decline** — Progressive 15-day decline across meals, movement, and wake timing; triggers LOTAR `potential_long_term_decline`.
5. **Unexpected Inactivity** — Explicitly simulated daytime inactivity event triggering a high-priority human check-in alert.

---

## Physical Sensor Integration (Zero Cameras)

Attach real sensors from **Home Sensors → Attach sensor** (`/app/devices`) and follow the full beginner-friendly guide in **[`docs/SENSOR_CONNECTION_STEPS.md`](docs/SENSOR_CONNECTION_STEPS.md)** (also downloadable straight from the app via the **Connection guide** button).

| Sensor Type | `deviceType` | Example Hardware | Typical Signal |
| --- | --- | --- | --- |
| **Touch Sensor** | `touch_sensor` | TTP223 capacitive pad | Morning bedside tap check-in |
| **IR Sensor** | `ir_sensor` | FC-51 / TCRT5000 | Doorway / hallway beam break |
| **Ultrasonic Sensor** | `ultrasonic_sensor` | HC-SR04 / JSN-SR04T | Distance / presence (`distanceCm`) |
| **Fall Detector** | `fall_detector` | MPU-6050 IMU / mmWave radar | Non-camera human check-in alert |
| **PIR Motion** | `pir_motion` | HC-SR501 / AM312 | Room movement |
| **Door Contact** | `door_contact` | MC-38 magnetic reed | Main / bathroom door transition |
| **Fridge Contact** | `fridge_contact` | MC-38 magnetic reed | Meal-related kitchen cue |
| **Smart Plug** | `smart_plug` | Power-monitoring plug | Kettle / stove usage |
| **Under-Bed Pad** | `bed_pressure` | FSR / bed-mat | Rest / wake timing |
| **Smart Pillbox** | `medication_dispenser` | Lid-switch box | Explicit pillbox open (`medication_log` consent required) |

**How hardware connects securely:**
- Registering a sensor generates a one-time `ec_dev_...` API key shown **once**; only its **SHA-256 hash** (`apiKeyHash`) is saved in the database.
- Copy-paste **`curl`**, **`ESP32 / Arduino`**, and **`Python / Pi`** snippets are generated automatically for your live domain.
- Headless devices push JSON directly to `POST /api/events/ingest` with `X-Device-Key: ec_dev_...` (no cookie or CSRF needed).
- Zigbee / BLE / Matter / MQTT sensors connect via a local bridge (such as **Home Assistant** `rest_command` or a Raspberry Pi script).
- Rotate keys anytime (old key rejected immediately with `401`), pause/resume sensors, or delete them.
- Passive sensors (e.g., IR / Touch / Ultrasonic) are **blocked** from claiming `medication_routine` events.

---

## How the Intelligence Works

```mermaid
flowchart LR
  A["Sensors / Manual / Demo<br/>(Normalized JSON Event)"] --> B["Validation & Guardrails<br/>Zod · Consent · Rate Limit"]
  B --> C["5-Min Bucketing<br/>Timezone-Aware Alignment"]
  C --> D["Personal Baseline<br/>Weekday/Weekend Median · MAD · IQR"]
  D --> E["Short-Term Anomalies<br/>Delayed Wake · Recurrence · Restlessness"]
  D --> F["LOTAR Engine<br/>15-Day Sliding Window Trend"]
  E --> G["False-Positive Filter<br/>Guests · Rest Day · Corroboration"]
  F --> G
  G --> H["4-Layer Explainable Alerts<br/>Observed → Deviation → Interpretation → Human Action"]
```

- **Deterministic & Transparent:** Zero random fake AI scores. Same input seed always produces identical output.
- **Robust Statistics:** Uses **Median**, **MAD (Median Absolute Deviation)**, **IQR (Interquartile Range)**, and **modified robust Z-score** so one unusual day doesn't skew an individual's baseline.
- **LOTAR (Long-Term Behavioural Trend Analysis):** Compares a configurable **15-day sliding window** against the personal baseline to distinguish *temporary variation*, *repeated short-term anomalies*, *persistent deviation*, and *potential long-term decline needing human attention*.
- **4-Layer Alert Explainability:** Every alert separates (1) **Observed event**, (2) **Computed deviation**, (3) **Model interpretation**, and (4) **Recommended human response**.

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| **Framework & UI** | Next.js 16 (App Router, Turbopack), React 19, TypeScript 5.8, Tailwind CSS v4, Lucide Icons |
| **Charts** | Recharts 3 (responsive timelines, baselines, 15-day LOTAR comparisons) |
| **Validation** | Zod 3 |
| **Database & ORM** | Prisma 6 — SQLite (`dev.db`) locally, **PostgreSQL** (`prisma/schema.postgres.prisma`) in production |
| **Auth & Security** | Node `crypto` salted `scrypt`, HMAC-SHA256 cookies, SHA-256 device/invite keys, CSRF origin guard, CSP & security headers |
| **Exports** | Pure-TypeScript `%PDF-1.4` generator (`src/lib/pdf.ts`) + formula-safe CSV |
| **AI / Stats Engine** | TypeScript (`src/lib/ai/*`) + optional Python interface stub (`ai-service/lotar_engine.py`) |
| **Testing** | Vitest 3 (`20/20` tests) + Playwright headless Chrome visual QA |
| **Deploy Configs** | `vercel.json` (Vercel + Neon/Supabase), `render.yaml` (Render Blueprint), `Dockerfile`, `docker-compose.postgres.yml` |

---

## Project Structure

```text
ElderCare/
├── ai-service/
│   └── lotar_engine.py              # Optional research-stage Python AI interface stub
├── docs/
│   ├── SENSOR_CONNECTION_STEPS.md   # Complete ESP32 / Pi / Home Assistant wiring & setup guide
│   ├── DEPLOYMENT.md                # Vercel, Render, Docker & production hardening guide
│   ├── ARCHITECTURE.md              # System architecture & option C overview
│   ├── API.md                       # Endpoint contracts & auth model
│   ├── DATA_MODEL.md                # Entity relationships & schema notes
│   ├── AI_METHODOLOGY.md            # Baseline, anomaly & LOTAR math + limitations
│   ├── DEMO_GUIDE.md                # Step-by-step evaluator walkthrough
│   ├── DEMO_LIMITATIONS.md          # Honest scope & prototype boundaries
│   ├── RELEASE_AUDIT_RC1.md         # Phase 8 release candidate security/AI audit
│   └── PHASE_9_AUDIT.md             # Phase 9 visual QA & demo readiness audit
├── prisma/
│   ├── schema.prisma                # Local SQLite schema
│   ├── schema.postgres.prisma       # Production PostgreSQL schema
│   └── seed.ts                      # Deterministic Indian synthetic household seed
├── public/
│   ├── illustrations/               # Minimal Indian Heritage watercolor illustrations
│   └── sensor-connection-steps.md   # In-app downloadable copy of the sensor guide
├── scripts/
│   ├── prepare-prisma.mjs           # Cross-platform SQLite/PostgreSQL schema selector
│   └── backup-sqlite.ps1            # Safe local SQLite backup helper
├── src/
│   ├── app/
│   │   ├── page.tsx                 # Streamlined landing page + inline Login/Signup
│   │   ├── login/page.tsx           # Dedicated Login/Signup route
│   │   ├── invite/[token]/page.tsx  # Single-use secure invitation acceptance
│   │   ├── app/                     # Authenticated views (overview, residents, timeline,
│   │   │                            #   trends, intelligence, anomalies, alerts, caregivers,
│   │   │                            #   clinician, devices, privacy, reports, settings, demo)
│   │   └── api/                     # Protected REST routes + /api/health + /api/events/ingest
│   ├── components/                  # Design system, charts, auth forms, shell, language selector
│   └── lib/
│       ├── ai/                      # stats, baseline, anomaly, lotar, alerts
│       ├── auth/                    # crypto (scrypt/HMAC), session/RBAC, device-keys, invitations
│       ├── i18n/                    # 12-language dictionaries (100% active UI coverage)
│       ├── ingestion/               # Sensor adapter specs, Zod normalizer & guardrails
│       ├── security/                # Sliding-window rate limiter
│       ├── simulation/              # Deterministic mulberry32 5-scenario generator
│       ├── db.ts · pdf.ts · pipeline.ts · types.ts · utils.ts
├── tests/
│   ├── auth-security.test.ts        # Crypto, RBAC, CSV injection, rate limits, device keys
│   └── engine.test.ts               # Reproducibility, 5 scenarios, false-positive suppression
├── Dockerfile                       # Multi-stage production container (dynamic $PORT)
├── docker-compose.postgres.yml      # Local PostgreSQL staging stack
├── render.yaml                      # One-click Render Blueprint
└── vercel.json                      # Vercel + automatic PostgreSQL Prisma selector
```

---

## Quick Start (Zero Paid API Keys)

**Prerequisites:** Node.js `>= 20` (tested on `v22.20`), npm `>= 10`.

```bash
git clone https://github.com/Tannishtha3183/ElderCare.git
cd ElderCare
cp .env.example .env
npm install
npm run db:setup     # Generates Prisma client, creates SQLite dev.db, seeds synthetic data
npm run dev          # Starts app at http://localhost:3000
```

Useful scripts:
```bash
npm run typecheck          # Strict TypeScript check
npm run lint               # Runs typecheck verification
npm test                   # Runs Vitest suite (20/20 tests)
npm run build              # Cross-platform Prisma selector + Next.js production build
npm run check              # Runs typecheck + test + build together
npm run db:postgres:push   # Pushes PostgreSQL schema when DATABASE_URL is postgres://
npx tsx prisma/seed.ts --force   # Resets local synthetic demo data cleanly
```

---

## Synthetic Demo Accounts

When `ENABLE_DEMO_AUTH="true"` (local/demo mode), use the one-click role cards on `/` or `/login`, or sign in with password **`ElderCareDemo!2026`**:

| Role | Name | Email | What It Shows |
| --- | --- | --- | --- |
| **Family Caregiver** | Priya Nair | `priya.caregiver@eldercare.demo` | `RES-01` **Lakshmi Iyer**, `RES-02` **Rajesh Kulkarni**, `RES-03` **Kamala Deshmukh**, Demo Studio, sensor attachment, alerts, invitations |
| **Household B Caregiver** | Suresh Verma | `suresh.verma@eldercare.demo` | Isolated second household (`RES-04` **Mohan Verma**) proving strict multi-tenant separation |
| **Doctor (Clinician)** | Dr. Ananya Sharma | `dr.sharma@eldercare.demo` | Read-only trend view. **Live consent enforcement:** `RES-02` has `clinician_sharing = false`, so access is blocked (`HTTP 403`) |
| **Older Adult** | Lakshmi Iyer | `lakshmi.iyer@eldercare.demo` | Calm personal routine view, consent controls, PDF/CSV exports, retention & deletion |

---

## Live Deployment

See **[`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md)** for full instructions.

1. **Vercel + Neon / Supabase PostgreSQL** (pre-configured via `vercel.json` + `scripts/prepare-prisma.mjs`)
   - Automatically selects `prisma/schema.postgres.prisma` whenever `DATABASE_URL` starts with `postgres://` or `postgresql://`.
   - Required env vars: `DATABASE_URL`, `SESSION_SECRET` (48+ random chars), `ENABLE_DEMO_AUTH="false"`, `FORCE_SECURE_COOKIES="true"`, `ALLOW_INSECURE_LOCAL="false"`.
   - Health endpoint: `GET /api/health`.
2. **Render Blueprint** (`render.yaml` + multi-stage `Dockerfile`)
   - Provisions PostgreSQL + Docker service with dynamic `$PORT`, `/api/health`, `AUTO_PUSH_SCHEMA=true`, and HTTPS secure cookies.
3. **Docker Compose** (`docker-compose.postgres.yml`)
   - Spins up a local PostgreSQL 16 staging stack.

---

## Security, Privacy & Safety Guardrails

- **No silent browser tracking:** No camera, microphone, or GPS collection (`Permissions-Policy` header locked down).
- **Server-side authorization:** Household isolation, role checks, and `clinician_sharing` consent enforced on every API route; cross-household IDs masked in audit logs (`[cross-household-redacted]`).
- **Device key safety:** Per-device `ec_dev_...` keys stored solely as unique SHA-256 hashes; rotation revokes old keys instantly; monotonic `lastEventAt`; sanitized/capped metadata (`2048` bytes).
- **Production fail-closed secrets:** Missing/weak `SESSION_SECRET` throws in live production runtime instead of falling back silently.
- **CSV formula neutralization & CSP headers:** Protects exported spreadsheets and hardens browser responses.
- **Human-in-the-loop:** No automatic emergency dialing, door unlocking, or clinical diagnoses.

---

## Testing & Verification

| Check | Status |
| --- | --- |
| `npm run typecheck` / `npm run lint` | **0 errors** |
| `npm test` (`vitest run`) | **2 files, 20/20 passed** |
| `prisma validate --schema prisma/schema.postgres.prisma` | **Valid** |
| 12-language UI dictionary coverage | **`100%` across all 12 languages** |
| `npm run build` (Next.js 16 + `prepare-prisma.mjs`) | **Passed** |
| Live `/api/health` & `/sensor-connection-steps.md` | **HTTP `200`** |
| Playwright visual QA (`1440px` / `390px`, EN & HI) | **`0` console errors · `0` page errors · `0` overflows** |

---

## Transparent Roadmap

| Status | Items |
| --- | --- |
| **Implemented** | All 13+ app sections, 3 role views, RBAC & consent gates, multi-household isolation, invitations, PDF/CSV exports, 12 languages (`100%` UI), 5-min bucketing, MAD/IQR baseline, anomaly detection, 15-day LOTAR, 4-layer alerts, Demo Studio, `X-Device-Key` hardware ingestion, `vercel.json` / `render.yaml` / `Dockerfile` |
| **Live-Hardware Ready** | Touch (`TTP223`), IR (`FC-51`), Ultrasonic (`HC-SR04`), non-camera Fall Detector (`MPU-6050` / mmWave), PIR, Door/Fridge Contact, Smart Plug, Bed Pressure Pad, Smart Pillbox via ESP32, Raspberry Pi, or Home Assistant bridge |
| **Simulated in Demo** | Pre-seeded 30-day multi-resident sensor streams, battery readings, and synthetic pillbox events (clearly labeled `Sample data`) |
| **Before Real-Home Production** | Live PostgreSQL runtime & RLS verification, Redis/Upstash distributed rate limiting, transactional email/SMS provider, legal/DPIA & regulatory review |
| **Future Integrations** | Native LiDAR, UWB/mmWave radar, floor-vibration adapters, FHIR/EHR interoperability contracts |
| **Research-Stage AI** | LSTM sequence models, Hierarchical HMM, routine-aware synthetic augmentation (`ai-service/lotar_engine.py`) |

---

## Documentation Index

- **[docs/SENSOR_CONNECTION_STEPS.md](docs/SENSOR_CONNECTION_STEPS.md)** — Wiring, ESP32/Arduino, Python/Pi, Home Assistant & troubleshooting
- **[docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)** — Vercel, Render, Docker & production checklist
- **[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)** — System architecture & Option C design
- **[docs/API.md](docs/API.md)** — REST API reference & authentication
- **[docs/DATA_MODEL.md](docs/DATA_MODEL.md)** — Prisma models & relations
- **[docs/AI_METHODOLOGY.md](docs/AI_METHODOLOGY.md)** — Statistical methods, LOTAR & limitations
- **[docs/DEMO_GUIDE.md](docs/DEMO_GUIDE.md)** — Evaluator demo script
- **[docs/DEMO_LIMITATIONS.md](docs/DEMO_LIMITATIONS.md)** — Honest prototype boundaries
- **[docs/RELEASE_AUDIT_RC1.md](docs/RELEASE_AUDIT_RC1.md)** — Phase 8 release candidate audit
- **[docs/PHASE_9_AUDIT.md](docs/PHASE_9_AUDIT.md)** — Phase 9 visual QA & readiness report
