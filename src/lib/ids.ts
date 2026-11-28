/**
 * UUID guard for route params.
 *
 * Primary keys are `uuid` columns, so passing a raw segment (e.g. a mistyped
 * slug) into a query makes Postgres raise `22P02 invalid input syntax for type
 * uuid` — a 500/error boundary instead of a 404. Every route that puts a param
 * into an id lookup must check this first.
 */
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: string | undefined | null): value is string {
  return typeof value === 'string' && UUID_PATTERN.test(value.trim());
}
