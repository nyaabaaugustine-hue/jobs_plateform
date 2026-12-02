/**
 * Database connection.
 *
 * - If DATABASE_URL is set, connects to a real PostgreSQL server (postgres.js).
 * - Otherwise runs PGlite, the PostgreSQL engine compiled to WASM, persisted
 *   under ./.pglite. Same SQL dialect, same schema, zero install.
 *
 * The active connection is cached on globalThis so Next.js dev HMR does not
 * open a new database on every reload.
 */
import { PGlite } from '@electric-sql/pglite';
import { drizzle as drizzlePglite, type PgliteDatabase } from 'drizzle-orm/pglite';
import { drizzle as drizzlePostgres, type PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import type { PgTransaction } from 'drizzle-orm/pg-core';
import postgres from 'postgres';
import * as schema from './schema';

export type Database =
  | PgliteDatabase<typeof schema>
  | PostgresJsDatabase<typeof schema>;

/**
 * Common transaction surface shared by both drivers. `QueryResultHKT` and the
 * schema generics are loosened because the pglite and postgres-js transaction
 * types only differ there; table-level insert/update/select typing is intact.
 */
export type TransactionExecutor = PgTransaction<any, any, any>;

type DbGlobal = {
  __chapelDb?: Database;
  __chapelDbInit?: Promise<void>;
};

const globalForDb = globalThis as unknown as DbGlobal;

/** Kept so graceful shutdown can close the socket cleanly. */
let postgresClient: postgres.Sql | null = null;

const rawDatabaseUrl = process.env.DATABASE_URL?.trim() ?? '';

/**
 * Points the *runtime* connection at Neon's transaction-mode pooler.
 *
 * Serverless fan-out multiplies per-instance pools (FAULT_TOLERANCE_PLAN.md
 * §4), so each isolate should dial `ep-xxx-pooler.<region>.neon.tech` instead
 * of the endpoint directly. Set `DATABASE_FORCE_DIRECT=true` to opt out.
 * Migrations deliberately bypass this (see migrateDatabase) — DDL runs on the
 * direct endpoint, matching Neon's guidance.
 */
function preferNeonPooledUrl(url: string): string {
  if (process.env.DATABASE_FORCE_DIRECT === 'true' || !url) return url;
  try {
    const parsed = new URL(url);
    const host = parsed.hostname;
    if (!host.endsWith('.neon.tech') || host.includes('-pooler.')) return url;
    const firstDot = host.indexOf('.');
    const endpoint = host.slice(0, firstDot);
    if (endpoint.endsWith('-pooler')) return url;
    parsed.hostname = `${endpoint}-pooler${host.slice(firstDot)}`;
    return parsed.toString();
  } catch {
    return url;
  }
}

/**
 * Closes the underlying postgres.js client (graceful shutdown, SIGTERM).
 * Safe to call when PGlite is active or the client was never created.
 */
export async function closeDb(): Promise<void> {
  if (postgresClient) {
    await postgresClient.end({ timeout: 5 });
    postgresClient = null;
  }
  globalForDb.__chapelDbInit = undefined;
}

/**
 * Runs `fn` inside a database transaction on whichever driver is active.
 *
 * Typed loosely because drizzle's pglite and postgres-js transaction types
 * are structurally incompatible in TypeScript even though the query surface
 * used by callers (insert / update / select) is identical — calling
 * `db.transaction` directly on the `Database` union does not typecheck.
 */
export async function withTransaction<T>(
  fn: (tx: TransactionExecutor) => Promise<T>,
): Promise<T> {
  return (db as unknown as {
    transaction: (callback: (tx: TransactionExecutor) => Promise<T>) => Promise<T>;
  }).transaction(fn);
}

function createConnection(): Database {
  const url = preferNeonPooledUrl(rawDatabaseUrl);

  if (url) {
    const client = postgres(url, {
      // Serverless fan-out multiplies per-instance pools; keep the cap low and
      // point DATABASE_URL at Neon's -pooler endpoint (FAULT_TOLERANCE_PLAN §4).
      max: Number(process.env.DATABASE_POOL_MAX ?? 10),
      idle_timeout: 20,
      connect_timeout: 10,
      // Recycle connections so Neon/LB-side idle drops never surface as
      // surprise "connection closed" errors mid-request.
      max_lifetime: 60 * 15,
      // Prepare statements once per connection (postgres.js default) breaks
      // behind transaction-mode poolers that move queries between backends.
      prepare: process.env.DATABASE_PREPARE === 'true',
      // A runaway query releases its connection after this long instead of
      // pinning pool capacity indefinitely (passed as a server parameter).
      connection: {
        statement_timeout: Number(process.env.DATABASE_STATEMENT_TIMEOUT_MS ?? 10_000),
      },
    });
    postgresClient = client;
    return drizzlePostgres(client, { schema });
  }

  // Production runtime REQUIRES DATABASE_URL — no silent embedded fallback.
  // The contract applies at request time; during `next build`
  // (NEXT_PHASE=phase-production-build) page-data collection must not need a
  // live database (and secret-less CI builds have none), so a build-only
  // PGlite stand-in is constructed instead (no queries run on it for the
  // force-dynamic routes; nothing is persisted or served).
  if (
    process.env.NODE_ENV === 'production' &&
    process.env.NEXT_PHASE !== 'phase-production-build'
  ) {
    throw new Error(
      'DATABASE_URL is required in production. Point it at your PostgreSQL server ' +
        '(Neon, Supabase, RDS, or self-hosted).',
    );
  }

  const client = new PGlite(process.env.PGLITE_DIR ?? './.pglite');
  return drizzlePglite(client, { schema });
}

export const db: Database = globalForDb.__chapelDb ?? createConnection();

if (process.env.NODE_ENV !== 'production') {
  globalForDb.__chapelDb = db;
}

/**
 * Ensures the database is usable before a query.
 * Safe to call from every query; it only does work once per process, and with
 * `DATABASE_URL` set (managed Postgres) it performs no migrations or seeds.
 */
export function ensureDb(): Promise<void> {
  if (!globalForDb.__chapelDbInit) {
    globalForDb.__chapelDbInit = bootstrap().catch((error) => {
      // Allow a later call to retry (e.g. after fixing DATABASE_URL).
      globalForDb.__chapelDbInit = undefined;
      throw error;
    });
  }
  return globalForDb.__chapelDbInit;
}

/**
 * Applies migrations (and seeds an empty PGlite database).
 *
 * This is a **deploy step** (`npm run db:migrate`), never request-time work for
 * a managed Postgres: on Vercel every new instance would otherwise run DDL and
 * seed concurrently on its first request, which is both slow (measured ~17s
 * cold start) and unsafe.
 */
export async function migrateDatabase(): Promise<void> {
  const migrationsFolder = process.env.DRIZZLE_MIGRATIONS_DIR ?? './drizzle';

  if (rawDatabaseUrl) {
    // Migrations run on a dedicated DIRECT connection: DDL belongs on the
    // endpoint, not the transaction-mode pooler the runtime dials.
    const { migrate } = await import('drizzle-orm/postgres-js/migrator');
    const direct = postgres(rawDatabaseUrl, {
      max: 1,
      connect_timeout: 10,
      prepare: false,
    });
    try {
      const directDb = drizzlePostgres(direct, { schema });
      await migrate(directDb, { migrationsFolder });
    } finally {
      await direct.end({ timeout: 5 });
    }
  } else {
    const { migrate } = await import('drizzle-orm/pglite/migrator');
    await migrate(db as PgliteDatabase<typeof schema>, { migrationsFolder });
  }
}

async function bootstrap(): Promise<void> {
  // Managed Postgres: the schema is provisioned by `npm run db:migrate`; a
  // request must never pay for migrations, so this returns immediately.
  if (process.env.DATABASE_URL?.trim()) return;

  // Local PGlite is a throwaway file database, so keep it self-provisioning.
  await migrateDatabase();
  const { seedIfEmpty } = await import('./seed');
  await seedIfEmpty();
}

export * as schema from './schema';
export * from './schema';
