<p align="center">
  <img src="docs/assets/readme-hero.png" alt="ElderCare — Quiet care. Peace of mind." width="100%" />
</p>

<p align="center">
  <a href="https://nextjs.org/"><img src="https://img.shields.io/badge/Next.js-16.5-654735?style=flat-square&logo=next.js&logoColor=F7F1E6" alt="Next.js 16.5" /></a>
  <a href="https://www.typescriptlang.org/"><img src="https://img.shields.io/badge/TypeScript-5.8-778568?style=flat-square&logo=typescript&logoColor=F7F1E6" alt="TypeScript 5.8" /></a>
  <a href="https://www.prisma.io/"><img src="https://img.shields.io/badge/Prisma_6-SQLite_%7C_PostgreSQL-A85E43?style=flat-square&logo=prisma&logoColor=F7F1E6" alt="Prisma 6" /></a>
  <a href="#13-verification-limitations--roadmap"><img src="https://img.shields.io/badge/Vitest-20%2F20_Passing-778568?style=flat-square" alt="Vitest 20/20 Passing" /></a>
  <a href="#6-prototype-workflow--live-screenshots"><img src="https://img.shields.io/badge/Languages-12_(100%25_UI)-654735?style=flat-square" alt="12 Languages" /></a>
  <a href="#10-security-database--api-overview"><img src="https://img.shields.io/badge/Cameras-Zero-A85E43?style=flat-square" alt="Zero Cameras" /></a>
  <a href="docs/ElderCare-Pitch-Deck.pdf"><img src="https://img.shields.io/badge/Pitch_Deck-PDF_(4_Slides)-D8C2A0?style=flat-square&labelColor=654735" alt="Pitch Deck PDF" /></a>
</p>

---

## Table of Contents

1. [Who Faces the Problem & Why It Matters](#1-who-faces-the-problem--why-it-matters)
2. [Solution & Real-World Use](#2-solution--real-world-use)
3. [Uniqueness — How ElderCare Differs](#3-uniqueness--how-eldercare-differs)
4. [The Data We Use & Where It Comes From](#4-the-data-we-use--where-it-comes-from)
5. [AI & Data Science Approach](#5-ai--data-science-approach)
6. [Prototype, Workflow & Live Screenshots](#6-prototype-workflow--live-screenshots)
7. [Expected Impact, Risks & How We Measure Success](#7-expected-impact-risks--how-we-measure-success)
8. [Hardware & Sensor Integration](#8-hardware--sensor-integration)
9. [Tech Stack](#9-tech-stack)
10. [Security, Database & API Overview](#10-security-database--api-overview)
11. [How to Use (Quick Start & Demo Accounts)](#11-how-to-use-quick-start--demo-accounts)
12. [Deployment](#12-deployment)
13. [Verification, Limitations & Roadmap](#13-verification-limitations--roadmap)
14. [Project Structure, Documentation & Credits](#14-project-structure-documentation--credits)

---

## 1. Who Faces the Problem & Why It Matters

**Event:** SolveSphere 2026 — AI & DS Ideathon  
**Problem ID:** **P01 — Quiet Decline at Home**

### Who Faces It
- **Older adults living independently** (or alone during work hours) who want to stay in their own homes with dignity, without cameras watching them or wearables they forget to charge.
- **Family caregivers** (adult children working full-time or living in another city) who worry about missed meals, late mornings, or slow health changes — yet only learn something is wrong after a crisis or phone call goes unanswered.
- **Doctors & primary clinicians** who see older adults for short clinic visits and lack objective, day-to-day summaries of how sleep, meals, and movement have changed between appointments.

### Why It Matters
Gradual changes in everyday routines (**"quiet decline"**) — waking later, skipping meals, reduced movement, or restless nights — often appear **weeks before** a fall, hospitalization, or emergency. Existing approaches miss this window because they:
- **React only to emergencies** (panic buttons, isolated fall alerts).
- **Sacrifice privacy and dignity** (indoor cameras, always-on microphones).
- **Rely on memory** (wearables left uncharged or forgotten).
- **Trigger alert fatigue** using rigid fixed rules (e.g., *"no motion by 8 AM = alarm"*) that break on weekends, rest days, or when guests visit.

**Goal:** Learn each individual's *own* normal daily rhythm, distinguish one-off variations from persistent multi-week drift, and keep families and clinicians informed — gently, transparently, and without surveillance.

---

## 2. Solution & Real-World Use

**ElderCare** uses an **Option C software-first hybrid architecture**: it works immediately with zero hardware (using deterministic synthetic scenarios and manual entries) and seamlessly accepts live HTTPS pushes from low-cost, camera-free home sensors whenever a family chooses to attach them.

### Who Uses ElderCare & How

| User | Primary Use |
| :--- | :--- |
| **Older Adult** | Views a calm, large-text summary of their own day, sends simple check-ins, controls exactly what is shared (per-scope consent toggles), exports PDF/CSV data, and requests deletion anytime. |
| **Family Caregiver** | Monitors connected family profiles, sees whether today matches a normal day or a 15-day drift, reviews plain-language alert explanations, marks expected days (guests/rest), attaches sensors, and downloads PDF/CSV reports. |
| **Healthcare Professional (Doctor)** | Reviews longitudinal trend charts, baseline comparisons, and 4-layer evidence **strictly** for older adults who explicitly enabled `clinician_sharing`. |

### Everyday Use Cases
- Detecting a **late morning start** or skipped kitchen/meal activity for a single day without sounding a panic siren.
- Identifying **repeated nighttime/bathroom trips** corroborated across multiple sensors within a short window.
- Surfacing a **steady 15-day decline** in meals, wake consistency, and movement so family members can plan a kind check-in call or doctor visit.
- Receiving calm **"all-well" positive check-ins** when mornings follow the usual rhythm.

---

## 3. Uniqueness — How ElderCare Differs

<p align="center">
  <img src="docs/assets/readme-scenarios.png" alt="5-scenario comparison: Normal vs Delayed vs Repeated vs 15-Day Decline vs Long Inactivity" width="100%" />
</p>

| Capability | Panic Buttons | Wearables | Home Cameras | Fixed-Rule Sensors | **ElderCare** |
| :--- | :---: | :---: | :---: | :---: | :---: |
| Detects **gradual 15-day decline** | ✗ | Partial | Rare | ✗ | **✓ LOTAR sliding window** |
| Learns each person's **own** routine | ✗ | Partial | ✗ | ✗ | **✓ Weekday & weekend** |
| **Zero cameras / zero microphones** | ✓ | ✓ | ✗ | ✓ | **✓ Strictly camera-free** |
| Works **without buying hardware first** | ✗ | ✗ | ✗ | ✗ | **✓ Option C hybrid** |
| Open **ESP32 / Pi / HA** sensor webhook | ✗ | ✗ | ✗ | Vendor-locked | **✓ Per-device `X-Device-Key`** |
| Suppresses **expected off-days** | — | Poor | Poor | Poor | **✓ Context-aware tags** |
| Explains **why** an alert triggered | ✗ | ✗ | ✗ | Generic | **✓ 4-layer evidence** |
| **Positive "all-well" check-ins** | ✗ | ✗ | ✗ | Rare | **✓ Built in** |
| Per-scope **older-adult consent gates** | Minimal | Minimal | Minimal | Minimal | **✓ Server-enforced (`403`)** |
| **12 languages** with **Urdu RTL** | Rare | Rare | Rare | Rare | **✓ 100% active UI** |

---

## 4. The Data We Use & Where It Comes From

ElderCare is **sensor-agnostic** — it decouples analysis from any single device brand through one normalized event schema.

### Data Sources
| Mode | Source | Provenance Tag | Details |
| :--- | :--- | :--- | :--- |
| **Current Demo / Prototype** | Deterministic synthetic generator (`mulberry32`) | `simulated` | `30` days × `4` anonymized Indian households across 5 scenarios (clearly labeled `Sample data` in UI) |
| **Explicit User Input** | Manual routine logs & older-adult check-ins | `manual_entry` | Context tags (guests, rest day, travel) and simple *"I'm doing well"* confirmations |
| **Optional Live Hardware** | 10 non-camera ambient sensors (`ESP32`, `Raspberry Pi`, `Home Assistant`) | `consented_integration` | Touch (`TTP223`), IR (`FC-51`), Ultrasonic (`HC-SR04`), Fall Detector (`MPU-6050`/mmWave), PIR, Door/Fridge Contact, Smart Plug, Bed Pad, Smart Pillbox |

### Normalized Event Schema
Every incoming event stores: `eventId` · `residentId` · `timestamp` (UTC → local timezone, `288 × 5-min` bucket) · `eventType` · `activityCategory` · `sourceDevice` · `room` · `durationSeconds` · `confidence` (`0–1`) · `provenance` · `consentScope`.

### Data We Deliberately Do NOT Collect
- **No video / cameras** · **No audio / microphones** · **No continuous GPS tracking** · **No real patient/medical records** in demo mode.
- Passive sensors (IR, Touch, Ultrasonic, PIR) are explicitly **blocked** from asserting `medication_routine` events; only a consented `medication_dispenser` can log pillbox openings.

---

## 5. AI & Data Science Approach

Rather than applying opaque deep learning to tiny per-home histories (14–30 days), ElderCare uses **transparent, reproducible, robust statistics first** — every score in [`src/lib/ai/`](src/lib/ai) is computed directly from the individual's own past data, never random numbers or demographic assumptions.

| Algorithm / Method | Formula / Implementation | Role in ElderCare |
| :--- | :--- | :--- |
| **Temporal Bucketing** | `bucket5Min = floor(minuteOfDay / 5)` (`288` slots/day) | Aligns irregular events from multiple sensors in the resident's timezone |
| **Weekday / Weekend Split** | Separate reference arrays per day type | Prevents normal weekend schedule shifts from causing false alerts |
| **Median & MAD** | `MAD = median(\|x_i − median(x)\|)` | Outlier-resistant center & spread for personal baselines |
| **Modified Robust Z-Score** *(Iglewicz–Hoaglin)* | `z = 0.6745 × (x − median) / MAD` *(fallback: `(x − median) / max(IQR / 1.349, minScale)`)* | Detects unusual activity/wake shifts without dividing by zero on steady routines |
| **Tukey IQR Fences** | `[Q1 − 1.5 × IQR, Q3 + 1.5 × IQR]` | Bounds typical wake-up, meal, and movement counts |
| **Recurrence Burst Detection** | Sliding count inside configurable window (`repeatedBurstWindowMin`, `repeatedBurstMinCount`) | Flags repeated hallway/bathroom visits corroborated across sources |
| **Cosine Similarity Regularity** | `100 × (A · B) / (‖A‖ × ‖B‖)` on 24-hour activity vectors | Measures how closely today's *timing* matches the personal routine (`0–100%`) |
| **OLS Linear Slope** | Ordinary least squares trend slope per day across 15-day window | Quantifies sustained upward or downward direction in LOTAR |
| **Cohen's *d* Effect Size** | `(mean_recent − mean_baseline) / s_pooled` | Separates meaningful practical shifts from tiny fluctuations |
| **Context Suppression** | Tag-based rules (guests, rest days, travel, long showers) | Mitigates false positives on known exceptional days |
| **LOTAR Classification** | `temporary_variation` · `repeated_short_term_anomaly` · `persistent_behavioural_deviation` · `potential_long_term_decline` | Distinguishes off-days from gradual decline without making medical diagnoses |
| **4-Layer Alert Explainability** | `Observed event → Computed deviation → Model interpretation → Human response` | Makes every notification auditable and easy for families to understand |

**Future research stage (deferred until consented multi-home longitudinal data exists):** LSTM sequence forecasting, Hierarchical Hidden Markov Models (HMM), and routine-aware synthetic augmentation.

---

## 6. Prototype, Workflow & Live Screenshots

<p align="center">
  <img src="docs/assets/readme-pipeline.png" alt="5-stage ElderCare intelligence pipeline" width="100%" />
</p>

### End-to-End Workflow
1. **Onboard & Set Consent:** Choose role, language (12 available), and per-scope sharing consents (`routine_monitoring`, `clinician_sharing`, `medication_log`).
2. **Collect Events (Zero Cameras):** Attached physical sensors (`POST /api/events/ingest` with `X-Device-Key`), manual entries, or the 5-scenario simulator.
3. **Validate & Guard:** Zod validation, consent checks, RBAC boundaries, rate limits, timestamp bounds, and sensor capability rules.
4. **Normalize into 5-Minute Buckets:** Resident-timezone alignment into **`288` slots/day**.
5. **Learn Personal Baseline:** Separate weekday and weekend distributions using Median, MAD, and Tukey IQR fences.
6. **Detect Anomalies & 15-Day LOTAR Drift:** Compare today and the last 15 days against the personal baseline.
7. **Deliver Explainable, Human-First Alerts:** Suppress expected contexts; show **4 layers of evidence** so humans choose the next step (`acknowledge`, `resolve`, `snooze`, or `mark as expected`).

### Working Prototype Highlights
- **14 Complete Views:** Overview, Family Profiles, Daily Routine Timeline, Routine Insights, Short-Term Anomalies, 15-Day Patterns (LOTAR), Safety & Alerts, Care Circle, Doctor View, Home Sensors, Privacy & Sharing, Reports (PDF & CSV only), Settings & Text Size, and Try Scenarios Demo Studio (`/app/demo`).
- **5 Reproducible Demo Scenarios:** Normal Routine · Delayed Morning · Repeated Visits · Gradual 15-Day Decline · Long Inactivity.
- **12 Languages Offline (`100%` Active UI Coverage):** English, Hindi, Bengali, Marathi, Telugu, Tamil, Gujarati, Kannada, Malayalam, Punjabi, Urdu (**RTL**), and Spanish.

<p align="center">
  <img src="docs/assets/readme-languages.png" alt="12 languages supported offline with 100 percent active UI coverage including Urdu RTL" width="100%" />
</p>

### Live Application Captures

<table>
  <tr>
    <td width="50%" align="center" valign="top">
      <img src="docs/screenshots/landing.png" alt="ElderCare welcome and login page" /><br/>
      <sub><b>Welcome &amp; Inline Login / Sign up</b></sub>
    </td>
    <td width="50%" align="center" valign="top">
      <img src="docs/screenshots/dashboard-hi.png" alt="ElderCare Hindi caregiver dashboard" /><br/>
      <sub><b>Family Caregiver Dashboard (Hindi)</b></sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center" valign="top">
      <img src="docs/screenshots/sensors-key.png" alt="One-time X-Device-Key and ESP32/Python/curl snippets" /><br/>
      <sub><b>One-Time Sensor Key &amp; Snippets</b></sub>
    </td>
    <td width="50%" align="center" valign="top">
      <img src="docs/screenshots/sensors-live.png" alt="Attached sensor online live view" /><br/>
      <sub><b>Live Attached Hardware &amp; Guide Button</b></sub>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center" valign="top">
      <img src="docs/screenshots/privacy-ta.png" alt="Tamil consent and privacy controls" /><br/>
      <sub><b>Consent &amp; Sharing Controls (Tamil)</b></sub>
    </td>
    <td width="50%" align="center" valign="top">
      <img src="docs/screenshots/reports-ur-rtl.png" alt="Urdu RTL PDF and CSV reports" /><br/>
      <sub><b>Reports in Urdu (Automatic RTL)</b></sub>
    </td>
  </tr>
</table>

---

## 7. Expected Impact, Risks & How We Measure Success

### Expected Impact
- **Earlier awareness of quiet decline:** Helps families spot multi-week shifts in sleep, meals, and movement before a crisis forces emergency care.
- **Preserved dignity & independence:** Zero cameras, zero wearables, and clear consent toggles let older adults stay comfortable at home.
- **Calmer caregiving:** Context-aware suppression and positive *"all-well"* check-ins reduce anxiety and unnecessary alarm fatigue.
- **Better doctor conversations:** Printable PDF and CSV routine summaries replace vague *"I think she's been sleeping less"* recollections with dated evidence (always non-diagnostic).
- **Accessible across India & beyond:** Offline 12-language support (incl. Urdu RTL) and live Text Size controls remove language and readability barriers.

### Key Risks & Mitigations
| Risk | Why It Matters | Mitigation Built / Planned |
| :--- | :--- | :--- |
| **False positives (alert fatigue)** | Caregivers stop trusting alerts if guests or rest days trigger alarms | Separate weekday/weekend baselines, multi-source corroboration, context suppression tags, configurable thresholds |
| **False negatives / outages** | A missed fall, Wi-Fi outage, or unplugged sensor could delay help | Device `lastEventAt` status tracking, explicit human-first disclaimer (never replaces emergency care), planned offline retry queues |
| **Privacy or unauthorized access** | Daily routine data is sensitive | Zero cameras/mics/GPS, per-scope consent toggles (`HTTP 403`), household isolation, SHA-256 device keys, redacted audit logs |
| **Over-trust / clinical misreading** | A statistical deviation could be mistaken for a diagnosis | Non-diagnostic plain language everywhere, 4-layer evidence separating *data* from *human judgment* |
| **Cold-start & small-sample noise** | New households lack enough history for strong baselines | Data-sufficiency indicator communicates when history is limited; zero demographic stereotyping |

### How We Would Measure Success (Pilot KPIs)
*(Target evaluation metrics for a consented real-home pilot — not claimed prototype results.)*

| Metric | What It Measures |
| :--- | :--- |
| **False-alert rate per resident-week** | Whether baselines & context tags keep alerts calm and trustworthy |
| **"Mark as expected" ratio** | How often flagged deviations turn out to be legitimate routine changes |
| **Lead time to human review** | Days between a persistent LOTAR flag and a family/clinician-confirmed change |
| **Alert acknowledgment latency** | How quickly caregivers view and act on high-priority notifications |
| **Sensor uptime & dropped-event rate** | Hardware and Wi-Fi reliability across attached homes |
| **Older-adult comfort & trust score** | Qualitative survey confirming the system feels respectful, not intrusive |
| **Data-consent retention rate** | Whether older adults keep monitoring active after initial onboarding |

---

## 8. Hardware & Sensor Integration

<p align="center">
  <img src="docs/assets/readme-sensors.png" alt="10 non-camera sensors supported by ElderCare" width="100%" />
</p>

| Sensor Type | `deviceType` | Example Hardware | Primary Activity Cue | Safety Guardrail |
| :--- | :--- | :--- | :--- | :--- |
| **Touch Sensor** | `touch_sensor` | TTP223 capacitive pad | `wake_up` / `daily_movement` | Blocked from `medication_routine` |
| **IR Sensor** | `ir_sensor` | FC-51 / TCRT5000 | `room_transition` | Blocked from `medication_routine` |
| **Ultrasonic Sensor** | `ultrasonic_sensor` | HC-SR04 / JSN-SR04T | `daily_movement` (`distanceCm`) | Use 1kΩ/2kΩ divider on 5V `ECHO` |
| **Fall Detector** | `fall_detector` | MPU-6050 IMU / mmWave radar | `inactivity_alert` | Non-camera; human check-in alert only |
| **PIR Motion** | `pir_motion` | HC-SR501 / AM312 | `daily_movement` | Room movement cue only |
| **Door Contact** | `door_contact` | MC-38 magnetic reed | `room_transition` | Main / bathroom door transition |
| **Fridge Contact** | `fridge_contact` | MC-38 magnetic reed | `refrigerator_interaction` | Meal-time activity cue |
| **Smart Plug** | `smart_plug` | Power-monitoring plug | `meal_preparation` | Kettle / stove usage cue |
| **Under-Bed Pad** | `bed_pressure` | FSR / bed-mat sensor | `sleep_rest` | Rest & wake boundary cue |
| **Smart Pillbox** | `medication_dispenser` | Lid-switch box | `medication_routine` | Requires `medication_log` consent ON |

### Quick Hardware Push Test
```bash
curl -X POST "https://YOUR_ELDERCARE_DOMAIN/api/events/ingest" \
  -H "Content-Type: application/json" \
  -H "X-Device-Key: ec_dev_YOUR_ONE_TIME_KEY" \
  -d '{"eventType":"ultrasonic_presence","activityCategory":"daily_movement","distanceCm":48,"confidence":0.94}'
```

*Full wiring diagrams, ESP32 Arduino sketch, Raspberry Pi Python script, Home Assistant YAML (for Zigbee/BLE/Matter/MQTT), and troubleshooting live in **[`docs/SENSOR_CONNECTION_STEPS.md`](docs/SENSOR_CONNECTION_STEPS.md)** (also downloadable in `/app/devices`).*

---

## 9. Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Frontend Framework** | Next.js 16.5 (App Router, Turbopack), React 19, TypeScript 5.8 |
| **Styling & Icons** | Tailwind CSS v4, Lucide React, Minimal Indian Heritage CSS tokens |
| **Data Visualization** | Recharts 3 |
| **Backend & Validation** | Next.js Route Handlers (REST API), Zod 3 |
| **Database & ORM** | Prisma 6 — SQLite (`dev.db`) locally, PostgreSQL (`schema.postgres.prisma`) in production |
| **Auth & Security** | Node `crypto` salted `scrypt`, HMAC-SHA256 cookies, SHA-256 device & invite keys, CSRF `Origin` checks, sliding-window rate limiter, CSP & `Permissions-Policy` |
| **Exports** | Custom zero-dependency TypeScript `%PDF-1.4` builder (`src/lib/pdf.ts`) + formula-safe CSV |
| **Localization** | Offline 12-language dictionary (`src/lib/i18n/`, `100%` active UI coverage, Urdu RTL) |
| **Testing & QA** | Vitest 3 (`20/20` tests) + Playwright headless Chrome visual QA |
| **Deployment** | `vercel.json` (Vercel + Neon/Supabase), `render.yaml` (Render Blueprint), `Dockerfile`, `docker-compose.postgres.yml` |

---

## 10. Security, Database & API Overview

### Security & Privacy Controls
- **Zero silent tracking:** `Permissions-Policy: camera=(), microphone=(), geolocation=()`.
- **Fail-closed production secrets:** App throws explicitly in production runtime if `SESSION_SECRET` is unset or short.
- **Multi-tenant household isolation:** Server-side scoping on every query, per-resident `ResidentThresholdConfig`, and `[cross-household-redacted]` audit masking.
- **Consent enforcement:** Turning `clinician_sharing` OFF hides the older adult immediately and returns `HTTP 403` on direct API calls.
- **Hardware key hygiene:** `ec_dev_...` keys shown **once**, stored only as unique SHA-256 hashes, instant revocation on rotation, monotonic `lastEventAt`, and sanitized metadata capped at `2048` bytes.
- **Export protection:** CSV formula-injection neutralization (`csvCell()`) prevents spreadsheet execution attacks.

### Database Entity Relationship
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
*(Standalone operational models: `SystemConfig`, `AuditLog`.)*

### Core REST API Routes
| Group | Endpoints |
| :--- | :--- |
| **Health** | `GET /api/health` |
| **Auth** | `POST /api/auth/register` · `POST /api/auth/login` · `POST /api/auth/logout` · `GET /api/auth/me` · `POST /api/auth/demo` |
| **Residents & AI** | `GET /api/residents` · `GET /api/residents/[id]` · `GET /api/residents/[id]/analysis` · `GET /api/residents/[id]/events` |
| **Sensors & Push** | `GET / POST /api/devices` · `PATCH / DELETE /api/devices/[id]` · `POST /api/devices/[id]/rotate-key` · `POST /api/events/ingest` |
| **Alerts & Demo** | `GET /api/alerts` · `PATCH /api/alerts/[id]` · `POST /api/simulation/scenario` · `POST /api/simulation/demo-action` |
| **Care & Privacy** | `/api/caregivers` · `/api/invitations/**` · `/api/privacy/{consents,deletion,export}` |
| **Reports & Audit** | `GET / POST /api/reports` · `GET /api/reports/[id]/export?format=pdf\|csv` · `GET / PATCH /api/settings` · `GET /api/audit` |

Full contracts: [`docs/API.md`](docs/API.md) · [`docs/DATA_MODEL.md`](docs/DATA_MODEL.md).

---

## 11. How to Use (Quick Start & Demo Accounts)

**Prerequisites:** Node.js `>= 20` (tested on `v22.20.0`), npm `>= 10`.

```bash
git clone https://github.com/Tannishtha3183/ElderCare.git
cd ElderCare
cp .env.example .env
npm install
npm run db:setup     # Generates Prisma client, creates SQLite DB, seeds synthetic homes
npm run dev          # Opens http://localhost:3000
```

### Environment Variables
| Variable | Local Default | Production | Purpose |
| :--- | :--- | :--- | :--- |
| `DATABASE_URL` | `file:./dev.db` | `postgresql://...sslmode=require` | Auto-selects SQLite vs. PostgreSQL Prisma schema |
| `SESSION_SECRET` | Dev fallback | **Required (48+ chars)** | HMAC-SHA256 cookie signing key |
| `ENABLE_DEMO_AUTH` | `"true"` | **`"false"`** | Enables quick demo login cards & `/api/auth/demo` |
| `FORCE_SECURE_COOKIES` | `"false"` | **`"true"`** | Sends session cookies over HTTPS only |
| `ALLOW_INSECURE_LOCAL` | `"true"` | **`"false"`** | Only for local plain-HTTP `npm run start` testing |
| `AUTO_PUSH_SCHEMA` | `"false"` | `"true"` *(Render/Docker)* | Runs `prisma db push --skip-generate` on boot |

### Useful Scripts
```bash
npm run typecheck          # Strict TypeScript check
npm run lint               # Alias for typecheck verification
npm test                   # Runs Vitest suite (20/20 tests)
npm run build              # Auto Prisma schema selector + Next.js production build
npm run check              # typecheck + test + build
npm run build:postgres     # Force PostgreSQL schema generate + build
npm run db:postgres:push   # Push PostgreSQL schema to DATABASE_URL
npx tsx prisma/seed.ts --force   # Reset local synthetic demo data
```

### Synthetic Demo Accounts *(password: `ElderCareDemo!2026`)*
| Role | Name | Email | What It Demonstrates |
| :--- | :--- | :--- | :--- |
| **Family Caregiver** | Priya Nair | `priya.caregiver@eldercare.demo` | `RES-01` **Lakshmi Iyer** (Normal), `RES-02` **Rajesh Kulkarni** (Delayed), `RES-03` **Kamala Deshmukh** (15-Day Drift), Demo Studio & Sensor Attachment |
| **Household B** | Suresh Verma | `suresh.verma@eldercare.demo` | Isolated household (`RES-04` **Mohan Verma**) proving strict tenant separation |
| **Doctor** | Dr. Ananya Sharma | `dr.sharma@eldercare.demo` | Read-only trend view; `RES-02` hidden & blocked (`HTTP 403`) by `clinician_sharing = false` |
| **Older Adult** | Lakshmi Iyer | `lakshmi.iyer@eldercare.demo` | Simple check-in view, consent controls, PDF/CSV exports, retention & deletion |

---

## 12. Deployment

Full step-by-step instructions live in **[`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md)**.

1. **Vercel + Neon / Supabase PostgreSQL** *(recommended)*
   - Import **`Tannishtha3183/ElderCare`** (`vercel.json` runs `node scripts/prepare-prisma.mjs && next build`).
   - Add `DATABASE_URL`, `SESSION_SECRET`, `ENABLE_DEMO_AUTH="false"`, `FORCE_SECURE_COOKIES="true"`, and `ALLOW_INSECURE_LOCAL="false"`.
   - Push the schema once: `DATABASE_URL="postgresql://...sslmode=require" npm run db:postgres:push`.
   - Check readiness at `https://<your-domain>/api/health`.
2. **Render Blueprint** — Choose **New → Blueprint** (`render.yaml` + multi-stage `Dockerfile` with `${PORT:-3000}` and `AUTO_PUSH_SCHEMA=true`).
3. **Docker Compose** — Run `docker compose -f docker-compose.postgres.yml up --build -d` after exporting `POSTGRES_PASSWORD` and `SESSION_SECRET`.

---

## 13. Verification, Limitations & Roadmap

### Verified Results
| Check | Result |
| :--- | :--- |
| `npm run typecheck` / `npm run lint` | **PASS — 0 errors** |
| `npm test` (`vitest run`) | **PASS — 2 files, 20/20 passed** |
| `prisma validate --schema prisma/schema.postgres.prisma` | **PASS — Valid** |
| 12-language dictionary coverage | **PASS — `100%` across all 12 locales** |
| `npm run build` (`scripts/prepare-prisma.mjs && next build`) | **PASS** |
| Live `/api/health` & `/sensor-connection-steps.md` | **PASS — HTTP `200`** |
| Live hardware cycle (`attach → headless push → rotate → 401 old key → delete`) | **PASS** |
| Playwright visual QA (`1440px`, `1280px`, `768px`, `390px`, EN & HI) | **PASS — `0` console errors · `0` page errors · `0` overflows** |

### Status & Roadmap
| Stage | Scope |
| :--- | :--- |
| **Implemented** | All 14 app views, 3 role views, RBAC & consent gates, multi-household isolation, hashed invitations, PDF & CSV exports, 12 languages (`100%` UI), 5-min bucketing, MAD/IQR/robust-z baseline, anomaly detection, 15-day LOTAR (OLS + Cohen's *d* + cosine similarity), 4-layer alerts, Demo Studio, `X-Device-Key` hardware ingestion, `vercel.json` / `render.yaml` / `Dockerfile` |
| **Live-Hardware Ready** | Touch (`TTP223`), IR (`FC-51`), Ultrasonic (`HC-SR04`), non-camera Fall Detector (`MPU-6050` / mmWave), PIR, Door/Fridge Contact, Smart Plug, Bed Pad, Smart Pillbox via ESP32, Raspberry Pi, or Home Assistant bridge |
| **Simulated in Demo** | Pre-seeded 30-day multi-resident sensor streams, battery levels, and pillbox events (clearly labeled `Sample data`) |
| **Before Real-Home Production** | Live PostgreSQL runtime & RLS verification (not executed locally without Docker/psql), Redis/Upstash distributed rate limiting, transactional email/SMS provider, legal/DPIA & regulatory review |
| **Future Research & Integrations** | Native LiDAR, UWB/mmWave radar, floor-vibration adapters, FHIR/EHR contracts, LSTM & Hierarchical HMM sequence models (require consented longitudinal cohorts) |

---

## 14. Project Structure, Documentation & Credits

```text
ElderCare/
├── docs/
│   ├── assets/                        # 5 bespoke 2x Retina editorial README graphics
│   ├── screenshots/                   # 6 real verified app screenshots
│   ├── ElderCare-Pitch-Deck.pdf       # Team Shakthi 4-slide ideathon pitch deck
│   ├── SENSOR_CONNECTION_STEPS.md     # Wiring, ESP32, Pi, Home Assistant & troubleshooting
│   ├── DEPLOYMENT.md                  # Vercel, Render, Docker & production checklist
│   ├── ARCHITECTURE.md                # System architecture & Option C design
│   ├── API.md                         # REST API reference
│   ├── DATA_MODEL.md                  # Prisma schema & relationships
│   └── AI_METHODOLOGY.md              # Statistical formulas, LOTAR & limitations
├── prisma/
│   ├── schema.prisma                  # Local SQLite schema
│   ├── schema.postgres.prisma         # Production PostgreSQL schema
│   ├── seed.ts                        # Deterministic Indian household seed
│   └── migrations/README.md           # Migration & restore commands
├── public/
│   ├── illustrations/hero-couple.jpg  # Landing page hero watercolor illustration
│   └── sensor-connection-steps.md     # In-app downloadable copy of the sensor guide
├── scripts/
│   └── prepare-prisma.mjs             # Cross-platform SQLite/PostgreSQL Prisma selector
├── src/
│   ├── app/                           # Landing, login, invite, 14 /app views & /api routes
│   ├── components/                    # UI kit, Charts, AuthFormCard, AppShell, i18n
│   └── lib/                           # ai/, auth/, i18n/ (12 locales), ingestion/, security/, pdf.ts
├── tests/
│   ├── auth-security.test.ts          # Crypto, RBAC, CSV injection, rate limits, device keys
│   └── engine.test.ts                 # Reproducibility, 5 scenarios, false-positive suppression
├── Dockerfile · docker-compose.postgres.yml · render.yaml · vercel.json
└── package.json · tsconfig.json · next.config.ts · vitest.config.ts
```

---

### Safety Disclaimer & Credits

- **Not a medical device:** ElderCare provides everyday routine awareness only. It does not diagnose, treat, prevent, or monitor medical conditions and does **not** claim HIPAA, CE, or FDA compliance.
- **No automated emergency dispatch:** Alerts always require human judgment and manual action.
- **Synthetic demo data:** All seeded accounts and events are fictional and anonymized.
- **Credits & License:** Built by **Team Shakthi (Tannishtha · Spoorthi)** for **SolveSphere 2026 — AI & DS Ideathon (Problem Statement P01: Quiet Decline at Home)**. Pitch deck: [`docs/ElderCare-Pitch-Deck.pdf`](docs/ElderCare-Pitch-Deck.pdf). No open-source license file is currently attached; all rights remain reserved by the authors until a license is chosen.
