import 'dotenv/config';
import { defineConfig } from 'drizzle-kit';

/**
 * Drizzle Kit is only used to *generate* SQL migrations from src/db/schema.ts.
 * The app applies them via `npm run db:migrate` against the DATABASE_URL server.
 */
export default defineConfig({
  schema: './src/db/schema.ts',
  out: './drizzle',
  dialect: 'postgresql',
  dbCredentials: {
    url:
      process.env.DATABASE_URL ??
      'postgres://postgres:postgres@localhost:5432/chapelhill',
  },
  verbose: true,
  strict: true,
});
