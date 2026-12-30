<div align="center">

<img src="public/illustrations/hero-couple.jpg" alt="Elderly Indian couple sharing morning tea peacefully at home" width="220" style="border-radius: 120px 120px 16px 16px;" />

# ElderCare

### *Rooted in the warmth of home. Powered by the intelligence of care.*

**Privacy-first, camera-free daily routine change detection platform for older adults, family caregivers, and trusted clinicians.**

[![Next.js](https://img.shields.io/badge/Next.js-16.5-654735?style=for-the-badge&logo=next.js&logoColor=F7F1E6)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19-778568?style=for-the-badge&logo=react&logoColor=F7F1E6)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-654735?style=for-the-badge&logo=typescript&logoColor=F7F1E6)](https://www.typescriptlang.org/)
[![Prisma](https://img.shields.io/badge/Prisma_6-SQLite_%7C_PostgreSQL-A85E43?style=for-the-badge&logo=prisma&logoColor=F7F1E6)](https://www.prisma.io/)
[![Tests](https://img.shields.io/badge/Vitest-20%2F20_Passing-778568?style=for-the-badge&logo=vitest&logoColor=F7F1E6)](#testing-audits--quality-benchmarks)
[![i18n](https://img.shields.io/badge/Languages-12_(100%25_UI)-D8C2A0?style=for-the-badge&labelColor=654735)](#12-language-localization)

**SolveSphere 2026 — AI & DS Ideathon · Problem Statement P01: Quiet Decline at Home**

[Overview](#overview) · [Product Tour](#product-tour) · [Architecture](#system-architecture) · [AI Methodology](#statistical--ai-methodology) · [Hardware Guide](docs/SENSOR_CONNECTION_STEPS.md) · [Quick Start](#getting-started) · [Deployment](#deployment-playbook)

</div>

---

> [!IMPORTANT]
> **Clinical, Safety & Privacy Notice:** ElderCare is a **non-diagnostic** everyday routine awareness platform. Demo environments use **anonymized synthetic households and simulated sensor streams**. It uses **zero cameras, zero microphones, and zero GPS tracking**, **never** contacts emergency services or unlocks doors automatically, and does **not** claim regulatory medical-device approval (HIPAA / CE / FDA). All observations support — and never replace — human care and medical advice.

---

## Table of Contents

1. [Overview & Product Philosophy](#overview)
2. [Product Tour](#product-tour)
3. [Why ElderCare Is Different](#why-eldercare-is-different)
4. [System Architecture](#system-architecture)
5. [Core Capabilities](#core-capabilities)
6. [Physical Sensor Integration (Zero Cameras)](#physical-sensor-integration-zero-cameras)
7. [12-Language Localization](#12-language-localization)
8. [Statistical & AI Methodology](#statistical--ai-methodology)
9. [Security, Privacy & Governance](#security-privacy--governance)
10. [Database Schema](#database-schema)
11. [API Surface](#api-surface)
12. [Technology Stack](#technology-stack)
13. [Getting Started](#getting-started)
14. [Deployment Playbook](#deployment-playbook)
15. [Testing, Audits & Quality Benchmarks](#testing-audits--quality-benchmarks)
16. [Honest Limitations & Roadmap](#honest-limitations--roadmap)
17. [Repository Structure](#repository-structure)
18. [Documentation Index](#documentation-index)
19. [Contributing & License](#contributing--license)

---

## Overview

Conventional elderly monitoring systems are built around **emergencies** — panic buttons pressed after a fall, wearables forgotten on a nightstand, intrusive indoor cameras, or rigid threshold rules that flood families with false alarms. What they consistently miss is **quiet decline**: subtle, gradual shifts in wake time, meals, sleep regularity, or movement that unfold over weeks before a crisis occurs.

**ElderCare** implements an **Option C software-first hybrid architecture**:

- **Zero-hardware onboarding:** Runs immediately with deterministic synthetic households, manual routine entries, and a live 5-scenario simulator — no paid API keys or hardware purchases required.
- **Sensor-agnostic hardware readiness:** Accepts live HTTPS JSON signals from **10 non-camera sensor categories** (including **Touch**, **IR**, **Ultrasonic**, and **non-camera Fall Detectors**) via per-device SHA-256 `X-Device-Key` authentication.
- **Individualized, explainable intelligence:** Learns each person's own weekday and weekend baseline using robust statistics (Median, MAD, IQR, OLS slope, Cohen's *d*, and 24-hour cosine similarity) and separates isolated off-days from persistent 15-day drift (**LOTAR**).
- **Dignity-first visual design:** Built in a calm **Minimal Indian Heritage** palette — Sandalwood (`#F7F1E6`), Sand (`#D8C2A0`), Terracotta (`#A85E43`), Tulsi (`#778568`), and Teak (`#654735`) — across **12 languages** with automatic Urdu RTL support.

---

## Product Tour

*All screenshots below are real captures from the running ElderCare application (zero mockups).*

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/screenshots/landing.png" alt="ElderCare welcome page and inline login" />
      <p align="center"><sub><b>Streamlined Welcome &amp; Login</b> — Arched Indian heritage artwork directly leading into Log in / Sign up</sub></p>
    </td>
    <td width="50%" valign="top">
      <img src="docs/screenshots/dashboard-hi.png" alt="ElderCare Hindi caregiver dashboard" />
      <p align="center"><sub><b>Family Caregiver Dashboard (Hindi)</b> — Indian household profiles, live match %, and 5-scenario switcher</sub></p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/screenshots/sensors-key.png" alt="One-time device key and ready code snippets" />
      <p align="center"><sub><b>Hardware Key Provisioning</b> — One-time <code>X-Device-Key</code> with copy-paste <code>curl</code>, <code>ESP32</code> &amp; <code>Python</code> snippets</sub></p>
    </td>
    <td width="50%" valign="top">
      <img src="docs/screenshots/sensors-live.png" alt="Attached sensor online live state" />
      <p align="center"><sub><b>Live Attached Sensor View</b> — Dynamic online status, test signal push, key rotation, pause/remove &amp; guide download</sub></p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/screenshots/sensors-hi.png" alt="Localized Hindi Home Sensors interface" />
      <p align="center"><sub><b>12-Language Sensor Management (Hindi)</b> — Full end-to-end localization of tabs, badges, actions &amp; caution notes</sub></p>
    </td>
    <td width="50%" valign="top">
      <img src="docs/screenshots/privacy-ta.png" alt="Tamil Privacy and Sharing controls" />
      <p align="center"><sub><b>Consent &amp; Privacy Controls (Tamil)</b> — Per-scope sharing switches enforced server-side across every API route</sub></p>
    </td>
  </tr>
  <tr>
    <td colspan="2" align="center">
      <img src="docs/screenshots/reports-ur-rtl.png" alt="Urdu RTL PDF and CSV reports view" width="75%" />
      <p align="center"><sub><b>Automatic RTL Layout (Urdu)</b> — Right-to-left navigation and printable PDF / formula-safe CSV downloads</sub></p>
    </td>
  </tr>
</table>

---

## Why ElderCare Is Different

| Capability | Panic Buttons | Wearables | Home Cameras | Fixed-Rule Sensors | **ElderCare** |
| --- | :---: | :---: | :---: | :---: | :---: |
| Detects **gradual 15-day decline** | — | Partial | Rare | — | **Yes (LOTAR)** |
| Learns each person's **own** routine | — | Partial | — | — | **Yes (Weekday / Weekend)** |
| **Strictly camera-free** dignity | Yes | Yes | — | Yes | **Yes** |
| Works **with zero hardware** first | — | — | — | — | **Yes (Option C)** |
| Accepts **DIY ESP32 / Pi / HA** sensors | — | — | — | Vendor-locked | **Yes (Open webhook)** |
| Suppresses **expected changes** (guests, rest days) | N/A | Poor | Poor | Poor | **Yes** |
| **4-layer plain-language** alert reasoning | — | Rare | — | — | **Yes** |
| **Positive "all-well" check-ins** | — | Rare | — | — | **Yes** |
| Per-scope **older-adult consent gates** | Minimal | Minimal | Minimal | Minimal | **Yes (Server-enforced)** |
| **12 languages** including RTL | Rare | Rare | Rare | Rare | **Yes (100% UI)** |

---

## System Architecture

```mermaid
flowchart TB
  subgraph Sources["Data Sources (Zero Cameras)"]
    S1["Physical Wi-Fi Sensors<br/>ESP32 / Arduino / Pi"]
    S2["Smart Home Bridge<br/>Home Assistant / MQTT / Zigbee"]
    S3["Manual Notes &<br/>Synthetic 5-Scenario Simulator"]
  end

  subgraph Edge["API & Security Layer (Next.js Route Handlers)"]
    AUTH["Dual Auth Gate<br/>HMAC Session Cookie OR SHA-256 X-Device-Key"]
    GUARD["Validation & Policy Gate<br/>Zod · Consent Scopes · RBAC · Rate Limits"]
  end

  subgraph Engine["Personal Behavioural Intelligence Engine (src/lib/ai)"]
    NORM["Timezone-Aware Normalization<br/>288 × 5-Min Daily Buckets"]
    BASE["Personalized Baseline<br/>Weekday/Weekend Median · MAD · IQR"]
    ANOM["Short-Term Anomaly Detector<br/>Delayed Wake · Recurrence · Restlessness"]
    LOTAR["LOTAR 15-Day Engine<br/>OLS Slope · Cohen's d · Cosine Similarity"]
    ALERT["Hybrid Alert & Mitigation Engine<br/>Corroboration · Context Suppression"]
  end

  subgraph Storage["Persistence (Prisma 6)"]
    DB["SQLite (Local Dev) /<br/>PostgreSQL (Production)"]
    AUD["Household-Isolated Audit Log"]
  end

  subgraph Clients["Role-Scoped Experiences (12 Languages · WCAG-minded)"]
    R1["Older Adult View<br/>Simple Check-in & Consent"]
    R2["Family Caregiver View<br/>Timeline · Alerts · Sensors · Demo Studio"]
    R3["Clinician View<br/>Consent-Gated Trend Review & Exports"]
    EXP["Pure-TS PDF Builder &<br/>Formula-Safe CSV Export"]
  end

  S1 -->|"HTTPS POST + X-Device-Key"| AUTH
  S2 -->|"HTTPS POST + X-Device-Key"| AUTH
  S3 -->|"Session Cookie + CSRF Check"| AUTH
  AUTH --> GUARD --> NORM --> DB
  NORM --> BASE
  BASE --> ANOM
  BASE --> LOTAR
  ANOM --> ALERT
  LOTAR --> ALERT
  ALERT --> DB
  GUARD --> AUD
  DB --> R1
  DB --> R2
  DB --> R3
  R2 --> EXP
  R3 --> EXP
```

---

## Core Capabilities

### Role-Based Experiences
| Role | Access Scope | Key Capabilities |
| --- | --- | --- |
| **Older Adult** (`resident`) | Own profile only | Large readable typography, live Text Size setting, calm daily summary, one-tap check-in, full control over sharing/consent toggles, PDF/CSV data export, retention & deletion requests. |
| **Family Caregiver** (`caregiver`) | Assigned household(s) only | Multi-resident overview, Daily Routine timeline, 15-Day Patterns (LOTAR), Safety & Alerts triage (`acknowledge`, `resolve`, `snooze`, `expected`), Care Circle single-use invitations, sensor attachment & key rotation, PDF/CSV reports, Demo Studio. *Only primary caregivers and the older adult can modify sensors/consent/settings.* |
| **Healthcare Professional** (`clinician`) | Assigned residents **with `clinician_sharing = true` only** | Read-only longitudinal trend review, baseline comparisons, evidence breakdown, PDF/CSV exports. Direct API access to non-consented residents returns `HTTP 403`. |

### Application Sections
- **Public & Auth:** `/` (streamlined hero + inline login/signup), `/login`, `/invite/[token]`
- **Core Workspace:** `/app` (Overview), `/app/residents`, `/app/timeline`, `/app/intelligence`, `/app/anomalies`, `/app/trends` (LOTAR), `/app/alerts`, `/app/caregivers`, `/app/clinician`, `/app/devices`, `/app/privacy`, `/app/reports` (PDF & CSV only), `/app/settings`, `/app/demo` (Try Scenarios)

### Five Reproducible Demonstration Scenarios
Powered by a deterministic seeded generator (`mulberry32`) that writes real synthetic events through the full analysis pipeline:

1. **Normal Routine** — Aligns with individual weekday/weekend IQR; emits positive check-in, zero active anomalies.
2. **Delayed Morning Routine** — Shifts wake and kitchen activity late; triggers isolated `delayed_wake` without triggering long-term decline.
3. **Repeated Activity Pattern** — Clusters repeated bathroom/hallway transitions; triggers multi-source corroborated recurrence alert.
4. **Gradual 15-Day Decline** — Progressively reduces meals, movement, and morning regularity over 15 days; triggers LOTAR `potential_long_term_decline`.
5. **Unexpected Inactivity** — Explicitly simulated daytime inactivity event triggering a high-priority human check-in alert (never auto-dials EMS).

---

## Physical Sensor Integration (Zero Cameras)

Register real sensors directly under **Home Sensors → Attach sensor** (`/app/devices`). Full wiring diagrams, resistor warnings, Arduino sketches, Python scripts, and Home Assistant YAML live in **[`docs/SENSOR_CONNECTION_STEPS.md`](docs/SENSOR_CONNECTION_STEPS.md)** (also downloadable in-app via **Connection guide**).

| Sensor Category | `deviceType` | Example Hardware | Primary Activity Cue | Guardrail |
| --- | --- | --- | --- | --- |
| **Touch Sensor** | `touch_sensor` | TTP223 capacitive pad | `wake_up` / `daily_movement` | Blocked from `medication_routine` |
| **IR Sensor** | `ir_sensor` | FC-51 / TCRT5000 | `room_transition` | Blocked from `medication_routine` |
| **Ultrasonic Sensor** | `ultrasonic_sensor` | HC-SR04 / JSN-SR04T | `daily_movement` (+ `distanceCm`) | Use 1kΩ/2kΩ divider on 5V `ECHO` |
| **Fall Detector** | `fall_detector` | MPU-6050 IMU / mmWave radar | `inactivity_alert` | Non-camera; human check-in alert only |
| **PIR Motion** | `pir_motion` | HC-SR501 / AM312 | `daily_movement` | Cannot identify specific objects |
| **Door Contact** | `door_contact` | MC-38 magnetic reed | `room_transition` | Entry/exit timing cue |
| **Fridge Contact** | `fridge_contact` | MC-38 magnetic reed | `refrigerator_interaction` | Meal-prep cadence cue |
| **Smart Plug** | `smart_plug` | Power-monitoring plug | `meal_preparation` | Kettle/stove power draw cue |
| **Under-Bed Pad** | `bed_pressure` | FSR / bed-mat sensor | `sleep_rest` | Rest & wake boundary cue |
| **Smart Pillbox** | `medication_dispenser` | Lid-switch container | `medication_routine` | Requires `medication_log` consent ON |

### Normalized Hardware Push Example

```bash
curl -X POST "https://YOUR_ELDERCARE_DOMAIN/api/events/ingest" \
  -H "Content-Type: application/json" \
  -H "X-Device-Key: ec_dev_YOUR_ONE_TIME_KEY" \
  -d '{
    "eventType": "ultrasonic_presence",
    "activityCategory": "daily_movement",
    "distanceCm": 48,
    "confidence": 0.94
  }'
```

*Note: Non-Wi-Fi sensors (Zigbee, BLE, Matter, MQTT) forward events through a local bridge such as Home Assistant (`rest_command`) or a Raspberry Pi Python script.*

---

## 12-Language Localization

All active UI strings — including navigation, dashboards, forms, consent toggles, reports, and the **Attach sensor** workflow — achieve **`100%` dictionary coverage** across 12 languages with zero external translation APIs:

| Code | Language | Native Name | Direction | UI Coverage |
| :---: | --- | --- | :---: | :---: |
| `en` | English | English | LTR | `100%` |
| `hi` | Hindi | हिन्दी | LTR | `100%` |
| `bn` | Bengali | বাংলা | LTR | `100%` |
| `mr` | Marathi | मराठी | LTR | `100%` |
| `te` | Telugu | తెలుగు | LTR | `100%` |
| `ta` | Tamil | தமிழ் | LTR | `100%` |
| `gu` | Gujarati | ગુજરાતી | LTR | `100%` |
| `kn` | Kannada | ಕನ್ನಡ | LTR | `100%` |
| `ml` | Malayalam | മലയാളം | LTR | `100%` |
| `pa` | Punjabi | ਪੰਜਾਬੀ | LTR | `100%` |
| `ur` | Urdu | اردو | **RTL** | `100%` |
| `es` | Spanish | Español | LTR | `100%` |

*Stored database text (e.g., previously saved report titles or custom sensor names) intentionally retains the language it was authored in.*

---

## Statistical & AI Methodology

ElderCare avoids black-box scores and random numbers. Every metric is reproducible and computed transparently in [`src/lib/ai/`](src/lib/ai):

| Component | Method / Formula | Purpose |
| --- | --- | --- |
| **Temporal Alignment** | Resident-timezone conversion → `288` five-minute buckets/day (`floor(minuteOfDay / 5)`) | Consistent longitudinal comparison across timezones and input frequencies |
| **Personal Baseline** | Separate **weekday** vs. **weekend** historical distributions using **Median**, **Q1 / Q3**, **IQR**, and **MAD** | One unusual day or a personal late-riser schedule never skews baseline expectations |
| **Modified Robust Z-Score** | Iglewicz–Hoaglin: `z = 0.6745 × (x − median) / MAD` (falls back to `IQR / 1.349` when `MAD = 0`) | Flags meaningful short-term deviations without dividing by zero on steady routines |
| **Outlier Fences** | Tukey fences: `[Q1 − 1.5 × IQR,  Q3 + 1.5 × IQR]` | Detects unusually early/late wake-up, meal, or activity counts |
| **Regularity Index** | Cosine similarity between 24-hour activity vectors (`0–100%`) | Rewards consistent daily *timing* regardless of minor event-count noise |
| **LOTAR (15-Day Window)** | Ordinary Least Squares **linear slope** per day + **Cohen's *d*** effect size (recent vs. baseline) | Distinguishes temporary blips from sustained multi-week drift |
| **False-Positive Mitigation** | Multi-source corroboration + context tags (guests, rest days, travel, long baths) | Suppresses expected routine variations instead of crying wolf |

### LOTAR Classifications (`src/lib/ai/lotar.ts`)
1. `temporary_variation` — Within normal personal variation; no sustained shift.
2. `repeated_short_term_anomaly` — Recurring short-term deviations across multiple days.
3. `persistent_behavioural_deviation` — Sustained shift deviating from the individual's established baseline.
4. `potential_long_term_decline` — Multi-metric downward trend across the 15-day window warranting calm human attention (never a medical diagnosis).

### 4-Layer Alert Explainability
Every alert separates:
1. **Observed event** — Exact timestamped sensor or manual records.
2. **Computed deviation** — Numeric difference against the individual's historical median / IQR / robust Z.
3. **Model interpretation** — Why the rule/LOTAR tier classified it as isolated, repeated, persistent, or critical.
4. **Human response** — Practical non-clinical next step (`acknowledge`, `resolve`, `snooze`, or `mark as expected`).

---

## Security, Privacy & Governance

| Domain | Control Implemented |
| --- | --- |
| **Authentication** | Salted `scrypt` password hashing (`crypto.scryptSync`, timing-safe compare), HMAC-SHA256 signed `HttpOnly` / `SameSite=Lax` cookies |
| **Production Secret Safety** | Runtime throws explicitly in `NODE_ENV=production` if `SESSION_SECRET` is unset/short (no silent fallback) |
| **RBAC & Multi-Tenancy** | Server-side household isolation, primary vs. secondary caregiver boundaries, per-resident `ResidentThresholdConfig` |
| **Consent Enforcement** | Per-scope `ConsentSetting` checks on reads, ingestion, clinician visibility (`HTTP 403` when revoked), and exports |
| **Hardware Device Keys** | `ec_dev_...` keys shown **once**, stored strictly as unique SHA-256 hashes; instant revocation on rotation; monotonic `lastEventAt`; sanitized/capped metadata (`2048` bytes) |
| **Invitations** | CSPRNG tokens stored as SHA-256 hashes, expiration, single-use activation, revocation |
| **Request Hardening** | CSRF `Origin` validation, sliding-window rate limiting on login/register/demo/device-attach/ingestion, strict CSP & `Permissions-Policy: camera=(), microphone=(), geolocation=()` |
| **Export & Audit Safety** | Formula-injection neutralization (`csvCell()`), household-isolated audit trail with `[cross-household-redacted]` masking |

---

## Database Schema

Core Prisma relational model (identical semantics across [`prisma/schema.prisma`](prisma/schema.prisma) for SQLite and [`prisma/schema.postgres.prisma`](prisma/schema.postgres.prisma) for PostgreSQL):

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

Additional standalone operational models: `SystemConfig` (defaults) and `AuditLog` (append-oriented activity trail).

---

## API Surface

<details>
<summary><b>Click to expand full REST endpoint summary</b></summary>

| Group | Method & Path | Auth | Purpose |
| --- | --- | --- | --- |
| **Health** | `GET /api/health` | Public | Readiness check (`database.status`, `engine`, `latencyMs`) |
| **Auth** | `POST /api/auth/register` | Public + Origin | Create account (`scrypt` + strong password check) |
| **Auth** | `POST /api/auth/login` · `/logout` · `GET /me` | Cookie / Public | Sign in, sign out, read current user |
| **Auth** | `POST /api/auth/demo` | Flag-gated | Quick synthetic role login (`ENABLE_DEMO_AUTH=false` disables) |
| **Residents** | `GET /api/residents` · `GET /api/residents/[id]` | Session + RBAC | Scoped profiles & consent-gated clinician filtering |
| **Analysis** | `GET /api/residents/[id]/analysis` · `/events` | Session + RBAC | Baseline, anomalies, 15-day LOTAR & event history |
| **Sensors** | `GET / POST /api/devices` | Session + Primary | List sensors / attach hardware & issue one-time `X-Device-Key` |
| **Sensors** | `PATCH / DELETE /api/devices/[id]` | Session + Primary | Pause/enable or remove sensor |
| **Sensors** | `POST /api/devices/[id]/rotate-key` | Session + Primary | Revoke old hash & issue a new one-time key |
| **Ingestion** | `POST /api/events/ingest` | **`X-Device-Key`** or Session | Dual-mode live hardware push or manual/demo event ingestion |
| **Alerts** | `GET /api/alerts` · `PATCH /api/alerts/[id]` | Session + RBAC | Fetch & triage (`acknowledge`, `resolve`, `snooze`, `expected`) |
| **Demo** | `POST /api/simulation/scenario` · `/demo-action` | Session + RBAC | Switch 5 scenarios, inject bursts, recalculate, reset |
| **Care Circle** | `GET / POST /api/caregivers` · `/api/invitations/**` | Session + Primary | Assignments & single-use hashed invitation lifecycle |
| **Privacy** | `GET / PATCH /api/privacy/consents` · `/deletion` · `/export` | Session + RBAC | Consent toggles, retention/deletion, CSV/PDF data export |
| **Reports** | `GET / POST /api/reports` · `GET /api/reports/[id]/export` | Session + RBAC | Snapshot reports & `?format=pdf` / `?format=csv` downloads |
| **Settings & Audit** | `GET / PATCH /api/settings` · `GET /api/audit` | Session + RBAC | Per-resident thresholds & household-isolated audit trail |

</details>

See **[`docs/API.md`](docs/API.md)** for full request/response contracts.

---

## Technology Stack

| Layer | Choice | Why |
| --- | --- | --- |
| **Frontend & API** | Next.js 16 (App Router, Turbopack), React 19, TypeScript 5.8 | Unified typed full-stack with SSR security & clean API routes |
| **Styling & Motion** | Tailwind CSS v4, Lucide Icons, custom Minimal Indian Heritage tokens | Warm, readable, low-saturation accessibility without bloat |
| **Visualizations** | Recharts 3 | Responsive timelines, baseline bands, and 15-day trend charts |
| **Database & ORM** | Prisma 6 (SQLite local · PostgreSQL prod) | Zero-setup local demo, schema-parity production migration |
| **Validation** | Zod 3 | Strict runtime validation across API payloads and events |
| **Exports** | Custom `%PDF-1.4` builder (`src/lib/pdf.ts`) + formula-safe CSV | Printable reports without heavy headless browser dependencies |
| **Testing** | Vitest 3 + Playwright headless Chrome | Fast deterministic unit tests + real cross-viewport visual QA |
| **Optional AI Stub** | Python (`ai-service/lotar_engine.py`) | Clean contract boundary for future LSTM / HMM models |

---

## Getting Started

**Prerequisites:** Node.js `>= 20` (verified on `v22.20.0`), npm `>= 10`.

```bash
git clone https://github.com/Tannishtha3183/ElderCare.git
cd ElderCare
cp .env.example .env
npm install
npm run db:setup     # Generates Prisma client, creates dev.db, seeds synthetic households
npm run dev          # Opens http://localhost:3000
```

### Environment Variables

| Variable | Local Default | Production Setting | Purpose |
| --- | --- | --- | --- |
| `DATABASE_URL` | `file:./dev.db` | `postgresql://...sslmode=require` | Auto-selects SQLite vs. PostgreSQL Prisma schema at build time |
| `SESSION_SECRET` | Random dev secret | **Required (48+ chars)** | HMAC-SHA256 cookie signing key (fails closed in prod if missing) |
| `ENABLE_DEMO_AUTH` | `"true"` | **`"false"`** | Toggles quick-login sample cards & `POST /api/auth/demo` |
| `FORCE_SECURE_COOKIES` | `"false"` | **`"true"`** | Forces `Secure` session cookie attribute behind HTTPS |
| `ALLOW_INSECURE_LOCAL` | `"true"` | **`"false"`** | Only for local plain-HTTP `npm run start` testing |
| `AUTO_PUSH_SCHEMA` | `"false"` | `"true"` (Render/Docker) | Optional `prisma db push --skip-generate` on container boot |
| `AI_SERVICE_URL` | `""` | Optional | Reserved for external Python FastAPI inference service |

Generate a production `SESSION_SECRET`:
```bash
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

### NPM Scripts

| Command | Action |
| --- | --- |
| `npm run dev` | Start local development server |
| `npm run build` | Run `scripts/prepare-prisma.mjs` (auto SQLite/Postgres) + `next build` |
| `npm run build:postgres` | Force Prisma generate against `prisma/schema.postgres.prisma` + build |
| `npm run typecheck` / `npm run lint` | Strict TypeScript check (`tsc --noEmit`) |
| `npm test` | Run Vitest unit & integration test suite (`20/20`) |
| `npm run check` | Run `typecheck`, `test`, and `build` in sequence |
| `npm run db:setup` | Generate client, push local SQLite schema, and seed demo households |
| `npm run db:postgres:push` | Push schema to your PostgreSQL `DATABASE_URL` |
| `npx tsx prisma/seed.ts --force` | Reset local synthetic database cleanly |

### Synthetic Demo Accounts

Available when `ENABLE_DEMO_AUTH="true"` (shared password: **`ElderCareDemo!2026`**):

| Role | Name | Email | Demonstrates |
| --- | --- | --- | --- |
| **Family Caregiver** | Priya Nair | `priya.caregiver@eldercare.demo` | `RES-01` **Lakshmi Iyer** (Normal), `RES-02` **Rajesh Kulkarni** (Delayed), `RES-03` **Kamala Deshmukh** (15-Day Drift) |
| **Household B Caregiver** | Suresh Verma | `suresh.verma@eldercare.demo` | Isolated household (`RES-04` **Mohan Verma**) proving zero cross-tenant leaks |
| **Doctor (Clinician)** | Dr. Ananya Sharma | `dr.sharma@eldercare.demo` | Read-only analytical view; `RES-02` blocked (`HTTP 403`) by `clinician_sharing = false` |
| **Older Adult** | Lakshmi Iyer | `lakshmi.iyer@eldercare.demo` | Accessible personal routine, consent toggles, PDF/CSV exports, retention controls |

---

## Deployment Playbook

Full step-by-step details live in **[`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md)**.

### Option 1 — Vercel + Neon / Supabase PostgreSQL *(Recommended)*
1. Create a managed PostgreSQL database with TLS (`sslmode=require`).
2. Import **`Tannishtha3183/ElderCare`** into Vercel (`vercel.json` is pre-configured to run `node scripts/prepare-prisma.mjs && next build`).
3. Set `DATABASE_URL`, `SESSION_SECRET`, `ENABLE_DEMO_AUTH="false"`, `FORCE_SECURE_COOKIES="true"`, and `ALLOW_INSECURE_LOCAL="false"`.
4. Push the schema once: `DATABASE_URL="postgresql://...sslmode=require" npm run db:postgres:push`.
5. Confirm health at `https://<your-domain>/api/health`.

### Option 2 — Render One-Click Blueprint
1. In Render, choose **New → Blueprint** and select this repository.
2. Render reads [`render.yaml`](render.yaml) + multi-stage [`Dockerfile`](Dockerfile) (`${PORT:-3000}`, `AUTO_PUSH_SCHEMA=true`, `/api/health`).

### Option 3 — Docker Compose (PostgreSQL 16 Staging)
```bash
export POSTGRES_PASSWORD="CHANGE_ME_STRONG"
export SESSION_SECRET="$(node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))")"
docker compose -f docker-compose.postgres.yml up --build -d
```

---

## Testing, Audits & Quality Benchmarks

| Verification | Result |
| --- | --- |
| TypeScript (`npm run typecheck` / `npm run lint`) | **PASS — 0 errors** |
| Vitest (`npm test`) — crypto, RBAC, CSV injection, rate limits, device keys, 5 scenarios, suppression | **PASS — 2 files, 20/20 tests** |
| PostgreSQL schema validation (`prisma validate`) | **PASS — Valid** |
| 12-language UI dictionary coverage | **PASS — `100%` across all 12 locales** |
| Production build (`npm run build` via `prepare-prisma.mjs`) | **PASS — All routes compiled** |
| Live operational checks (`/api/health`, `/sensor-connection-steps.md`) | **PASS — HTTP `200`** |
| Live hardware API cycle (`attach → headless push → rotate → 401 old key → delete`) | **PASS** |
| Playwright visual QA (`1440×900`, `1280×800`, `768×1024`, `390×844`, EN & HI) | **PASS — `0` console errors · `0` page errors · `0` overflows** |

---

## Honest Limitations & Roadmap

| Stage | Scope |
| --- | --- |
| **Implemented** | All 13+ sections, 3 role views, RBAC & consent enforcement, multi-household isolation, hashed invitations, PDF & CSV exports, 12 languages (`100%` UI), 5-min bucketing, MAD/IQR/robust-z baseline, anomaly detection, 15-day LOTAR (OLS + Cohen's *d* + cosine similarity), 4-layer alert explanations, Demo Studio, `X-Device-Key` hardware ingestion, `vercel.json` / `render.yaml` / `Dockerfile` |
| **Live-Hardware Ready** | Touch (`TTP223`), IR (`FC-51`), Ultrasonic (`HC-SR04`), non-camera Fall Detector (`MPU-6050` / mmWave), PIR, Door/Fridge Contact, Smart Plug, Bed Pad, Smart Pillbox via ESP32, Raspberry Pi, or Home Assistant bridge |
| **Simulated in Demo** | Pre-seeded 30-day synthetic sensor streams, battery levels, and pillbox events (explicitly labeled `Sample data`) |
| **Pre-Production Gaps** | Live PostgreSQL runtime & RLS verification (not executed locally without Docker/psql), Redis/Upstash distributed rate limiting, real email/SMS delivery provider, legal/DPIA & regulatory review |
| **Future Integrations** | Native LiDAR, UWB/mmWave radar, floor-vibration adapters, FHIR/EHR interoperability contracts |
| **Research-Stage AI** | LSTM sequence modeling, Hierarchical Hidden Markov Models, routine-aware synthetic augmentation (`ai-service/lotar_engine.py`) |

---

## Repository Structure

<details>
<summary><b>Click to expand complete folder map</b></summary>

```text
ElderCare/
├── ai-service/lotar_engine.py         # Research-stage Python AI interface stub
├── docs/
│   ├── screenshots/                   # Verified app captures displayed in README
│   ├── SENSOR_CONNECTION_STEPS.md     # Wiring, ESP32, Python/Pi, HA YAML & troubleshooting
│   ├── DEPLOYMENT.md                  # Vercel, Render, Docker & prod checklist
│   ├── ARCHITECTURE.md                # System design & Option C blueprint
│   ├── API.md                         # REST API contracts
│   ├── DATA_MODEL.md                  # Schema & entity documentation
│   ├── AI_METHODOLOGY.md              # Statistical math, LOTAR & limitations
│   ├── DEMO_GUIDE.md                  # Hackathon evaluator script
│   ├── DEMO_LIMITATIONS.md            # Prototype transparency report
│   ├── RELEASE_AUDIT_RC1.md           # Phase 8 hardening audit
│   └── PHASE_9_AUDIT.md               # Phase 9 visual QA audit
├── prisma/
│   ├── schema.prisma                  # Local SQLite schema
│   ├── schema.postgres.prisma         # Production PostgreSQL schema
│   └── seed.ts                        # Deterministic Indian household seed
├── public/
│   ├── illustrations/                 # Cohesive Minimal Indian Heritage artwork (4 JPGs)
│   └── sensor-connection-steps.md     # In-app downloadable sensor guide
├── scripts/
│   ├── prepare-prisma.mjs             # Cross-platform SQLite/PostgreSQL Prisma selector
│   └── backup-sqlite.ps1              # Local SQLite backup script
├── src/
│   ├── app/
│   │   ├── page.tsx · login/page.tsx · invite/[token]/page.tsx
│   │   ├── app/                       # 14 authenticated views (overview .. demo)
│   │   └── api/                       # Protected REST endpoints + /api/health
│   ├── components/                    # UI kit, Charts, AuthFormCard, AppShell, i18n
│   └── lib/
│       ├── ai/                        # stats, baseline, anomaly, lotar, alerts
│       ├── auth/                      # crypto, session, device-keys, invitations
│       ├── i18n/                      # 12 languages + dedicated sensors.ts
│       ├── ingestion/                 # Adapter registry, Zod normalization & guardrails
│       ├── security/                  # Rate limiting
│       ├── simulation/                # Deterministic mulberry32 scenario generator
│       └── db.ts · pdf.ts · pipeline.ts · types.ts · utils.ts
├── tests/                             # auth-security.test.ts · engine.test.ts
├── Dockerfile · docker-compose.postgres.yml · render.yaml · vercel.json
└── package.json · tsconfig.json · next.config.ts · vitest.config.ts
```

</details>

---

## Documentation Index

| Document | Summary |
| --- | --- |
| [`docs/SENSOR_CONNECTION_STEPS.md`](docs/SENSOR_CONNECTION_STEPS.md) | Complete hardware wiring, firmware, Home Assistant & troubleshooting guide |
| [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) | Vercel, Render, Docker Compose & real-home hardening checklist |
| [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) | Option C hybrid architecture & design decisions |
| [`docs/API.md`](docs/API.md) | Detailed REST endpoint & payload reference |
| [`docs/DATA_MODEL.md`](docs/DATA_MODEL.md) | Entities, relationships & multi-tenant scoping |
| [`docs/AI_METHODOLOGY.md`](docs/AI_METHODOLOGY.md) | Baseline learning, robust Z/MAD, LOTAR & limitations |
| [`docs/DEMO_GUIDE.md`](docs/DEMO_GUIDE.md) | Step-by-step live walkthrough for evaluators |
| [`docs/DEMO_LIMITATIONS.md`](docs/DEMO_LIMITATIONS.md) | Transparent list of simulated vs. live capabilities |
| [`docs/RELEASE_AUDIT_RC1.md`](docs/RELEASE_AUDIT_RC1.md) | Phase 8 security, tenant isolation & AI audit |
| [`docs/PHASE_9_AUDIT.md`](docs/PHASE_9_AUDIT.md) | Phase 9 visual QA & demo readiness verification |

---

## Contributing & License

Contributions that improve accessibility, regional language translations, sensor adapters, or statistical rigor are welcome:

1. Fork or branch from `main`.
2. Never commit `.env`, SQLite `.db` files, or live `ec_dev_...` keys.
3. Run `npm run check` (`typecheck` + `test` + `build`) before opening a PR.
4. Keep UI copy plain, dignified, and strictly non-diagnostic.

**Project:** ElderCare — built for **SolveSphere 2026 (AI & DS Ideathon, Problem Statement P01: Quiet Decline at Home)**.  
**License:** No open-source license file is currently included; all rights are reserved by the repository author until a license is chosen.
