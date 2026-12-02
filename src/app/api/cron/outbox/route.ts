import { NextResponse } from 'next/server';
import { drainOutbox } from '@/lib/notifications';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/**
 * POST /api/cron/outbox — deliver pending notification-outbox rows.
 *
 * The durable retry path for emails/Slack alerts that inline dispatch could
 * not send (FAULT_TOLERANCE_PLAN.md §5.3). Idempotent and safe to run on any
 * schedule; every run only transitions `pending` rows.
 *
 * Auth (fail closed): set `CRON_SECRET` and the caller must present
 * `Authorization: Bearer <CRON_SECRET>` — Vercel Cron does this automatically
 * when the variable is defined for the schedule. Without a configured secret
 * the endpoint is dev-only.
 */
export async function POST(request: Request) {
  const secret = process.env.CRON_SECRET?.trim();
  if (secret) {
    const header = request.headers.get('authorization');
    if (header !== `Bearer ${secret}`) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }
  } else if (process.env.NODE_ENV === 'production') {
    return NextResponse.json(
      { error: 'CRON_SECRET is not configured; outbox drain is disabled in production.' },
      { status: 403 },
    );
  }

  try {
    const result = await drainOutbox(25);
    return NextResponse.json({ ok: true, ...result });
  } catch (error) {
    console.error('[api/cron/outbox] Drain failed:', error);
    return NextResponse.json({ ok: false, error: 'Outbox drain failed.' }, { status: 500 });
  }
}

export async function GET(request: Request) {
  return POST(request);
}
