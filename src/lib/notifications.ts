/**
 * Durable notification dispatch — transactional outbox.
 *
 * (FAULT_TOLERANCE_PLAN.md §5.3) Writes that promise to notify someone
 * (application confirmation, employer alert, status change) insert their
 * messages into `notification_outbox` in the SAME transaction as the data.
 * Delivery then happens out-of-band:
 *
 *  - inline: `tryDispatchNow` fires right after the request commits so the
 *    happy path feels instant;
 *  - retry: `drainOutbox` (cron endpoint /api/cron/outbox) re-delivers rows
 *    the inline attempt could not send, with a bounded attempt budget.
 *
 * Postgres stays the source of truth: an outbox row is a work item, never a
 * record of delivery — the channel provider decides that.
 */
import { and, asc, eq, lt } from 'drizzle-orm';
import { db, notificationOutbox } from '@/db';
import { increment } from './metrics';
import { withRetry } from './resilience';
import {
  sendAdminBroadcastEmail,
  sendApplicationReceivedEmail,
  sendApplicationStatusEmail,
  sendInquiryConfirmationEmail,
  sendNewApplicationEmailToEmployer,
} from './email';
import { ADMIN_BROADCAST_TEMPLATE } from './broadcasts';
import {
  sendSlackApplicationEvent,
  sendSlackInquiry,
  sendSlackJobPosted,
} from './slack';

export type OutboxRow = typeof notificationOutbox.$inferSelect;
export type NewOutboxRow = typeof notificationOutbox.$inferInsert;

/** Logical template names — the dispatcher's routing keys. */
export const OUTBOX_TEMPLATES = {
  applicationReceivedCandidate: 'application.received.candidate',
  applicationReceivedEmployer: 'application.received.employer',
  applicationStatusCandidate: 'application.status.candidate',
  inquiryConfirmationCandidate: 'inquiry.confirmation.candidate',
  /** Admin broadcast fan-out (canonical value lives in broadcasts.ts). */
  adminBroadcast: ADMIN_BROADCAST_TEMPLATE,
  slackApplicationEvent: 'slack.application.event',
  slackInquiry: 'slack.inquiry',
  slackJobPosted: 'slack.job.posted',
} as const;

/** Rows stop being retried after this many failed attempts (then alert). */
export const OUTBOX_MAX_ATTEMPTS = 5;

/**
 * Deliver one row. Returns true when the provider accepted the message.
 * Retries transient provider failures within this call; permanent failures
 * (bad address, unconfigured channel) return false without throwing.
 */
async function deliver(row: OutboxRow): Promise<boolean> {
  const payload = row.payload as Record<string, unknown>;

  if (row.template === OUTBOX_TEMPLATES.applicationReceivedCandidate) {
    return sendApplicationReceivedEmail(payload as Parameters<typeof sendApplicationReceivedEmail>[0]);
  }
  if (row.template === OUTBOX_TEMPLATES.applicationReceivedEmployer) {
    return sendNewApplicationEmailToEmployer(payload as Parameters<typeof sendNewApplicationEmailToEmployer>[0]);
  }
  if (row.template === OUTBOX_TEMPLATES.applicationStatusCandidate) {
    return sendApplicationStatusEmail(payload as Parameters<typeof sendApplicationStatusEmail>[0]);
  }
  if (row.template === OUTBOX_TEMPLATES.inquiryConfirmationCandidate) {
    return sendInquiryConfirmationEmail(payload as Parameters<typeof sendInquiryConfirmationEmail>[0]);
  }
  if (row.template === OUTBOX_TEMPLATES.adminBroadcast) {
    return sendAdminBroadcastEmail(payload as Parameters<typeof sendAdminBroadcastEmail>[0]);
  }
  if (row.template === OUTBOX_TEMPLATES.slackApplicationEvent) {
    return sendSlackApplicationEvent(payload as Parameters<typeof sendSlackApplicationEvent>[0]);
  }
  if (row.template === OUTBOX_TEMPLATES.slackInquiry) {
    return sendSlackInquiry(payload as Parameters<typeof sendSlackInquiry>[0]);
  }
  if (row.template === OUTBOX_TEMPLATES.slackJobPosted) {
    return sendSlackJobPosted(payload as Parameters<typeof sendSlackJobPosted>[0]);
  }

  console.error(`[outbox] Unknown template "${row.template}" for row ${row.id}`);
  return false;
}

/** Records a delivery outcome on the row (status, attempts, last_error). */
async function recordOutcome(row: OutboxRow, sent: boolean, errorMessage?: string): Promise<void> {
  const attempts = row.attempts + 1;
  const finalFailure = !sent && attempts >= OUTBOX_MAX_ATTEMPTS;
  if (sent) increment('outboxDrained');
  if (finalFailure) {
    increment('outboxFailedFinal');
    console.error(
      `[outbox] Row ${row.id} (${row.template}) exhausted ${OUTBOX_MAX_ATTEMPTS} attempts — needs operator attention.`,
    );
  }
  await db
    .update(notificationOutbox)
    .set({
      status: sent ? 'sent' : finalFailure ? 'failed' : 'pending',
      attempts,
      lastError: sent ? null : (errorMessage ?? 'delivery failed').slice(0, 500),
      sentAt: sent ? new Date() : null,
      updatedAt: new Date(),
    })
    .where(eq(notificationOutbox.id, row.id));
}

/**
 * Fire-and-forget delivery for the request path. Never throws: a delivery
 * failure leaves the row `pending` for the cron drain, and the response the
 * user is waiting on is already committed.
 */
export function tryDispatchNow(rowId: string): void {
  void (async () => {
    try {
      const [row] = await db
        .select()
        .from(notificationOutbox)
        .where(eq(notificationOutbox.id, rowId))
        .limit(1);
      if (!row || row.status !== 'pending') return;

      try {
        const sent = await withRetry(() => deliver(row), {
          attempts: 2,
          label: `outbox:${row.template}`,
        });
        await recordOutcome(row, sent);
      } catch (error) {
        await recordOutcome(
          row,
          false,
          error instanceof Error ? error.message : 'delivery error',
        );
      }
    } catch (error) {
      increment('outboxInlineFailures');
      console.error('[outbox] Inline dispatch failed:', error);
    }
  })();
}

export type DrainResult = {
  delivered: number;
  failed: number;
  stillPending: number;
};

/**
 * Delivers pending outbox rows oldest-first (cron entry point).
 * Idempotent: safe to run concurrently with inline dispatch because each run
 * re-reads the row and only transitions `pending` rows.
 */
export async function drainOutbox(limit = 25): Promise<DrainResult> {
  // `status = 'pending'` matches the JS filter below but lets Postgres walk
  // notification_outbox_status_created_idx (status, created_at) in order
  // instead of loading every row ever queued and sorting it; rows already
  // sent/failed are excluded before the LIMIT applies.
  const rows = await db
    .select()
    .from(notificationOutbox)
    .where(
      and(
        eq(notificationOutbox.status, 'pending'),
        lt(notificationOutbox.attempts, OUTBOX_MAX_ATTEMPTS),
      ),
    )
    .orderBy(asc(notificationOutbox.createdAt))
    .limit(limit);

  let delivered = 0;
  let failed = 0;
  let stillPending = 0;

  for (const row of rows.filter((r) => r.status === 'pending')) {
    try {
      const sent = await withRetry(() => deliver(row), {
        attempts: 2,
        label: `outbox-drain:${row.template}`,
      });
      await recordOutcome(row, sent);
      if (sent) delivered++;
      else if (row.attempts + 1 >= OUTBOX_MAX_ATTEMPTS) failed++;
      else stillPending++;
    } catch (error) {
      await recordOutcome(
        row,
        false,
        error instanceof Error ? error.message : 'drain error',
      );
      if (row.attempts + 1 >= OUTBOX_MAX_ATTEMPTS) failed++;
      else stillPending++;
    }
  }

  return { delivered, failed, stillPending };
}
