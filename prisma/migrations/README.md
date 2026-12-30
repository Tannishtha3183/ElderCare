# ElderCare Database Migration & Restoration Guide

## SQLite (Local Development & Ideathon Demo)
- Schema: `prisma/schema.prisma`
- Setup: `npm run db:setup`
- Backup: `powershell -ExecutionPolicy Bypass -File scripts/backup-sqlite.ps1`
- Reset demo data: `npx tsx prisma/seed.ts --force`

## PostgreSQL (Staging & Production)
- Schema: `prisma/schema.postgres.prisma`
- Steps:
  1. Take a snapshot backup before every migration (`pg_dump -Fc -f backup.dump "$DATABASE_URL"`).
  2. Generate baseline migration:
     ```bash
     npx prisma migrate dev --schema=prisma/schema.postgres.prisma --name init_rc1
     ```
  3. Apply in staging/production without dropping data:
     ```bash
     npx prisma migrate deploy --schema=prisma/schema.postgres.prisma
     ```
  4. Verify connectivity and schema health:
     ```bash
     curl -fsS http://127.0.0.1:3000/api/health
     ```
  5. Restore procedure (disaster recovery test):
     ```bash
     pg_restore --clean --if-exists -d "$DATABASE_URL" backup.dump
     ```
- Recommended PostgreSQL controls before real resident onboarding:
  - Enable TLS (`sslmode=require`) and encryption at rest (KMS).
  - Apply PostgreSQL Row-Level Security (RLS) keyed by `householdId` / `CaregiverAssignment`.
  - Do **not** run `prisma/seed.ts` in production.
