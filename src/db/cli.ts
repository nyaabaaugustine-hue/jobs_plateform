/**
 * CLI entry point for database setup.
 *
 *   npm run db:migrate   -> apply migrations, seed only if empty
 *   npm run db:seed      -> wipe demo tables and reseed
 */
import 'dotenv/config';
import { sql } from 'drizzle-orm';
import { db, migrateDatabase } from './index';
import { seed, seedIfEmpty } from './seed';

const force = process.argv.includes('--force');

async function main(): Promise<void> {
  await migrateDatabase();

  if (force) {
    await db.execute(sql`
      truncate table
        job_views,
        notifications,
        messages,
        support_tickets,
        saved_jobs,
        reviews,
        job_inquiries,
        candidate_resumes,
        applications,
        blog_posts,
        jobs,
        admin_roles,
        companies,
        users
      restart identity cascade
    `);
    await seed();
  } else {
    await seedIfEmpty();
  }

  const [{ count }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(sql`jobs`);

  console.log(`[db] ready (${count} jobs).`);
  process.exit(0);
}

main().catch((error) => {
  console.error('[db] failed:', error);
  process.exit(1);
});
