# ElderCare — Local Setup & Live Deployment Guide

## 1. Local Development Setup

Prerequisites: Node.js `>=20` (tested on Node `22.20`), npm `>=10`.

```bash
cp .env.example .env
npm install
npm run db:setup
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## 2. Verification Commands

```bash
npm run typecheck
npm test
npm run build
# or all three at once:
npm run check
```

## 3. Important Git Note Before Pushing

Run `git status` **inside** `ECare`. If there is no `.git` folder inside `ECare` itself, initialize one cleanly inside `ECare` (`git init`) before pushing to GitHub so you never accidentally push files from a parent directory.

## 4. Option A — Deploy Live on Vercel + Neon PostgreSQL (Recommended)

1. Push only the `ECare` folder to a new private GitHub repository.
2. Provision a free PostgreSQL database on **Neon** (or **Supabase**) with TLS (`sslmode=require`).
3. Import the repo into **Vercel** (`vercel.json` is pre-configured — `node scripts/prepare-prisma.mjs && next build` automatically selects `prisma/schema.postgres.prisma` whenever `DATABASE_URL` starts with `postgres://` or `postgresql://`).
4. Set these **Environment Variables** in Vercel:
   - `DATABASE_URL="postgresql://...sslmode=require"`
   - `SESSION_SECRET="<48+ random chars>"` (generate with `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"`)
   - `ENABLE_DEMO_AUTH="false"` (set `"true"` **only** for a hackathon demo link with synthetic accounts)
   - `FORCE_SECURE_COOKIES="true"`
   - `ALLOW_INSECURE_LOCAL="false"`
5. From your terminal, push the PostgreSQL schema once:
   ```bash
   DATABASE_URL="postgresql://...sslmode=require" npm run db:postgres:push
   ```
   *(For a synthetic hackathon demo link only, run `DATABASE_URL="postgresql://...sslmode=require" npx tsx prisma/seed.ts` — never seed demo accounts into a real patient/family database.)*
6. Verify your live link at `https://your-app.vercel.app/api/health` (`{"status":"ok","database":{"status":"connected","engine":"postgresql"}}`).

## 5. Option B — Deploy Live on Render (One-Click Blueprint)

`render.yaml` and the production `Dockerfile` are pre-configured (`AUTO_PUSH_SCHEMA=true`, dynamic `${PORT:-3000}`, `/api/health` health check, `ENABLE_DEMO_AUTH=false`, `FORCE_SECURE_COOKIES=true`).

1. Push `ECare` to GitHub.
2. On **Render**, choose **New → Blueprint** and select your repo.
3. Render provisions PostgreSQL + the Docker web service, generates `SESSION_SECRET`, pushes the schema on first boot, and serves your live `https://*.onrender.com` link.

## 6. Option C — Docker Compose (PostgreSQL Staging)

```bash
export POSTGRES_PASSWORD="CHANGE_ME_STRONG"
export SESSION_SECRET="$(node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))")"
docker compose -f docker-compose.postgres.yml up --build -d
```

## 7. Connecting Physical Sensors to Your Live Link

Once live, follow [docs/SENSOR_CONNECTION_STEPS.md](./SENSOR_CONNECTION_STEPS.md) (also downloadable inside the app under **Home Sensors → Connection guide**) to connect Touch, IR, Ultrasonic, non-camera Fall Detector, Door/Fridge, PIR, Smart Plug, Bed Pad, or Smart Pillbox sensors to `https://<your-live-domain>/api/events/ingest`.

## 8. Production Hardening Checklist (Before Real Homes)

- Verify `ENABLE_DEMO_AUTH="false"` and `FORCE_SECURE_COOKIES="true"`.
- Enable PostgreSQL Row-Level Security (RLS) scoped by caregiver assignment & consent.
- Replace in-memory rate limiting (`src/lib/security/rate-limit.ts`) with Redis / Upstash when running multiple replicas.
- Wire an email/SMS provider for account invitations and alerts.
- Complete legal, ethics, privacy impact assessment (DPIA), and applicable regulatory review before onboarding real older adults.
