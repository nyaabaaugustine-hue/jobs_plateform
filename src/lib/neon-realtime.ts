import { createRealtime, rawSql, type RawSqlQuery } from '@neon/realtime/server';
import { neonDatabaseName, requireEnv } from './neon-env';

/**
 * Server-only Neon Realtime helpers.
 *
 * The secret is read from the branch variables injected by `neon deploy`.
 * Only sealed queries are returned to callers; the SQL, parameters and secret
 * never leave the server.
 */
export type LiveJob = {
  id: string;
  title: string;
  slug: string;
  location: string;
  posted_at: string | Date;
};

/** Deterministic live query: no random or time-dependent functions. */
export function activeJobsQuery(limit: number) {
  return rawSql<LiveJob>(
    `SELECT id, title, slug, location, posted_at
       FROM jobs
      WHERE status = 'active'
      ORDER BY posted_at DESC
      LIMIT $1`,
    [limit],
  );
}

export function createNeonRealtime() {
  return createRealtime<RawSqlQuery<LiveJob>>({
    secret: requireEnv('NEON_REALTIME_SECRET'),
    url: requireEnv('NEON_REALTIME_URL'),
    db: neonDatabaseName(),
  });
}
