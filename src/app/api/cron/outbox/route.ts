import { NextResponse } from 'next/server';
import { and, eq, lt, sql } from 'drizzle-orm';
import { db, notificationOutbox } from '@/db';
import { drainOutbox, OUTBOX_MAX_ATTEMPTS } from '@/lib/notifications';
import { isSlackConfigured, sendSlackAlert } from '@/lib/slack';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/** Alert when pending+retryable outbox rows exceed this threshold (item 41). */
const OUTBOX_BACKLOG_ALERT_THRESHOLD = Number(
  process.env.OUTBOX_BACKLOG_ALERT_THRESHOLD ?? 50,
);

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

    // Backlog alert (plan/100 item 41): count pending rows still within the
    // retry budget and alert operators when the queue is backing up.
    const [backlog] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(notificationOutbox)
      .where(
        and(
          eq(notificationOutbox.status, 'pending'),
          lt(notificationOutbox.attempts, OUTBOX_MAX_ATTEMPTS),
        ),
      );
    const pendingBacklog = Number(backlog?.count ?? 0);

    if (pendingBacklog > OUTBOX_BACKLOG_ALERT_THRESHOLD && isSlackConfigured()) {
      await sendSlackAlert({
        severity: pendingBacklog > OUTBOX_BACKLOG_ALERT_THRESHOLD * 5 ? 'CRITICAL' : 'HIGH',
        title: 'Notification outbox backlog above threshold',
        description: `Pending notification outbox backlog is ${pendingBacklog} (threshold ${OUTBOX_BACKLOG_ALERT_THRESHOLD}).`,
        service: 'cron/outbox',
        details: {
          pendingBacklog: String(pendingBacklog),
          threshold: String(OUTBOX_BACKLOG_ALERT_THRESHOLD),
          delivered: String(result.delivered),
          failed: String(result.failed),
          stillPending: String(result.stillPending),
        },
      });
    }

    return NextResponse.json({ ok: true, ...result, pendingBacklog, threshold: OUTBOX_BACKLOG_ALERT_THRESHOLD });
  } catch (error) {
    console.error('[api/cron/outbox] Drain failed:', error);
    return NextResponse.json({ ok: false, error: 'Outbox drain failed.' }, { status: 500 });
  }
}

export async function GET(request: Request) {
  return POST(request);
}
