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
import postgres from 'postgres';
import * as schema from './schema';

export type Database =
  | PgliteDatabase<typeof schema>
  | PostgresJsDatabase<typeof schema>;

type DbGlobal = {
  __chapelDb?: Database;
  __chapelDbInit?: Promise<void>;
};

const globalForDb = globalThis as unknown as DbGlobal;

function createConnection(): Database {
  const url = process.env.DATABASE_URL?.trim();

  if (url) {
    const client = postgres(url, {
      max: Number(process.env.DATABASE_POOL_MAX ?? 10),
      idle_timeout: 20,
      connect_timeout: 10,
    });
    return drizzlePostgres(client, { schema });
  }

  if (process.env.NODE_ENV === 'production') {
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

  if (process.env.DATABASE_URL?.trim()) {
    const { migrate } = await import('drizzle-orm/postgres-js/migrator');
    await migrate(db as PostgresJsDatabase<typeof schema>, { migrationsFolder });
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
