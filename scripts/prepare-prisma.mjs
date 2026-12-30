import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";

/**
 * Selects the matching Prisma schema based on DATABASE_URL without mutating
 * tracked files:
 *   - postgres:// or postgresql:// -> prisma/schema.postgres.prisma
 *   - otherwise (local dev)        -> prisma/schema.prisma (SQLite)
 */
const url = (process.env.DATABASE_URL ?? "").trim().toLowerCase();
const isPostgres =
  url.startsWith("postgres://") || url.startsWith("postgresql://");
const schema = isPostgres
  ? "prisma/schema.postgres.prisma"
  : "prisma/schema.prisma";

console.log(
  `[prepare-prisma] Using ${isPostgres ? "PostgreSQL" : "SQLite"} schema: ${schema}`
);

const require = createRequire(import.meta.url);
const prismaCli = require.resolve("prisma/build/index.js");

const result = spawnSync(
  process.execPath,
  [prismaCli, "generate", "--schema", schema],
  { stdio: "inherit" }
);

if (result.error) {
  console.error("[prepare-prisma] Failed to run prisma generate:", result.error);
  process.exit(1);
}
process.exit(result.status ?? 0);
