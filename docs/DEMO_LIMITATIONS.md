# ElderCare — Demonstration Limitations & Transparency Statement

This document explicitly distinguishes **real implemented software**, **simulated inputs**, **environmentally blocked checks**, and **future development**.

## 1. What Is Real & Implemented
- Next.js 16 App Router full-stack application (public site, `/login`, `/invite/[token]`, 14 `/app/*` sections including Demo Studio, 24 API routes).
- Real SQLite persistence via Prisma ORM (with validated PostgreSQL schema in `prisma/schema.postgres.prisma`).
- Deterministic statistical AI pipeline (5-min bucketing, weekday/weekend baseline, MAD/IQR/robust-z, nighttime restlessness, recurrence checks, 15-day LOTAR sliding window, 4-layer explainability separation, context-tag false-positive mitigation).
- Real security enforcement: salted `scrypt` passwords, HMAC-SHA256 `HttpOnly` cookies, CSRF origin check, sliding-window rate limiting (`429`), single-use SHA-256 hashed invitation tokens, multi-tenant `ResidentThresholdConfig`, consent-gated APIs/exports/reports, CSV formula-injection neutralization, and cross-household audit ID masking.

## 2. What Is Simulated
- **Sensor Events:** Generated deterministically with `mulberry32` seeded PRNG (`provenance: "simulated"`). No physical hardware is connected.
- **Device Battery & Data Quality:** Synthetic illustrative metrics on simulated adapters.
- **Medication Dispenser Events:** Simulated explicit compartment-open events (never inferred from motion sensors).
- **Email / SMS / Invitation Delivery:** Channel toggles save preferences locally; invitation creation prints a one-time simulated activation URL (`/invite/<token>`) instead of sending an actual email.

## 3. Not Verified Locally / Future Production Work
- **PostgreSQL Runtime Execution:** `prisma/schema.postgres.prisma` passed `prisma validate`, **but** neither `docker` nor `psql` is installed on this workstation, so live PostgreSQL migration, connection, and runtime startup were **not** executed locally.
- **Distributed Infrastructure:** Current rate limiter is in-memory (single-node); multi-instance deployment requires Redis/Upstash, managed TLS PostgreSQL with RLS & KMS encryption, external immutable audit logs, and real email/notification providers.
- **Clinical & Regulatory Status:** ElderCare is a **non-diagnostic research/ideathon prototype**. It is **not** HIPAA-, GDPR-, CE-, or FDA-certified, does **not** detect falls via cameras, and does **not** automatically contact emergency services.
- **Research-Stage AI:** LSTM forecasting and Hierarchical Hidden Markov Models remain stubs in `ai-service/lotar_engine.py`.
