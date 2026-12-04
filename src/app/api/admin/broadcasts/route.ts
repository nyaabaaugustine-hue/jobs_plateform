import { count, desc, eq } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import {
  broadcasts,
  db,
  ensureDb,
  notificationOutbox,
  notifications,
  users,
  withTransaction,
} from '@/db';
import { authErrorResponse, requireAdmin } from '@/lib/authz';
import {
  buildNotificationRows,
  buildOutboxRows,
  broadcastSchema,
} from '@/lib/broadcasts';
import { isEmailConfigured } from '@/lib/email';
import { tryDispatchNow } from '@/lib/notifications';
import { rateLimit, tooManyRequests } from '@/lib/rate-limit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Inline dispatch cap per broadcast. Resend's free tier allows 100 emails/day,
 * so firing the first 100 inline gives instant delivery for a small platform;
 * anything beyond that stays `pending` and leaves through the daily outbox
 * drain instead of hammering the provider in one request.
 */
const INLINE_EMAIL_DISPATCH_CAP = 100;

/** Hard bound on one fan-out transaction (in-app rows = one per recipient). */
const MAX_RECIPIENTS = 10_000;

export async function GET(request: Request) {
  try {
    await requireAdmin(request);
    await ensureDb();

    const searchParams = new URL(request.url).searchParams;
    const limit = Math.min(Math.max(Number(searchParams.get('limit')) || 20, 1), 100);
    const offset = Math.max(Number(searchParams.get('offset')) || 0, 0);

    const [rows, totalRow] = await Promise.all([
      db
        .select()
        .from(broadcasts)
        .orderBy(desc(broadcasts.createdAt))
        .limit(limit)
        .offset(offset),
      db.select({ total: count() }).from(broadcasts),
    ]);

    return NextResponse.json({
      items: rows,
      total: totalRow[0]?.total ?? 0,
      limit,
      offset,
    });
  } catch (error) {
    const { status, body } = authErrorResponse(error);
    if (status === 500) console.error('[api/admin/broadcasts] GET failed:', error);
    return NextResponse.json(body, { status });
  }
}

export async function POST(request: Request) {
  try {
    const context = await requireAdmin(request);
    const limitResult = await rateLimit({
      key: `admin:broadcast:${context.user.id}`,
      limit: 5,
      windowMs: 60_000,
    });
    if (!limitResult.success) return tooManyRequests(limitResult);

    await ensureDb();
    const body = await request.json().catch(() => null);
    const parsed = broadcastSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Check the message and try again.', issues: parsed.error.issues },
        { status: 400 },
      );
    }
    const input = parsed.data;

    // Recipients: every user, or one role. Resolved before the transaction so
    // an empty audience fails fast without opening one. ('all' is not a role,
    // hence the branch rather than a filter value.)
    const recipientRows = await db
      .select({ id: users.id, email: users.email })
      .from(users)
      .where(input.audience === 'all' ? undefined : eq(users.role, input.audience));

    if (recipientRows.length === 0) {
      return NextResponse.json(
        { error: 'No users match that audience yet.' },
        { status: 400 },
      );
    }
    if (recipientRows.length > MAX_RECIPIENTS) {
      return NextResponse.json(
        { error: `Audience is too large (max ${MAX_RECIPIENTS} recipients).` },
        { status: 400 },
      );
    }

    // Email is optional and degrades to in-app only when Resend is missing.
    const sendEmail = input.email && isEmailConfigured();
    const outboxRows = sendEmail ? buildOutboxRows(recipientRows, input) : [];

    const result = await withTransaction(async (tx) => {
      const [broadcast] = await tx
        .insert(broadcasts)
        .values({
          createdBy: context.user.id,
          title: input.title,
          body: input.body,
          audience: input.audience,
          recipientCount: recipientRows.length,
          emailQueued: outboxRows.length,
        })
        .returning();

      // In-app: one notification row per recipient, same transaction as the
      // history record so the counts can never drift from reality.
      const notificationRows = buildNotificationRows(recipientRows, input);
      if (notificationRows.length > 0) {
        await tx.insert(notifications).values(notificationRows);
      }

      let outboxIds: string[] = [];
      if (outboxRows.length > 0) {
        const inserted = await tx
          .insert(notificationOutbox)
          .values(outboxRows)
          .returning({ id: notificationOutbox.id });
        outboxIds = inserted.map((row) => row.id);
      }

      return { broadcast, outboxIds };
    });

    // Deliver the first batch inline (fire-and-forget); the rest waits for the
    // daily cron drain. tryDispatchNow never throws, so a provider failure
    // cannot fail the request — the rows stay `pending` and retry.
    for (const id of result.outboxIds.slice(0, INLINE_EMAIL_DISPATCH_CAP)) {
      tryDispatchNow(id);
    }

    return NextResponse.json(
      {
        item: result.broadcast,
        recipients: recipientRows.length,
        emailQueued: result.outboxIds.length,
        emailDispatchedInline: Math.min(result.outboxIds.length, INLINE_EMAIL_DISPATCH_CAP),
        emailConfigured: isEmailConfigured(),
        note: sendEmail
          ? undefined
          : input.email
            ? 'Email skipped: RESEND_API_KEY is not configured. In-app notifications were still created.'
            : undefined,
      },
      { status: 201 },
    );
  } catch (error) {
    const { status, body } = authErrorResponse(error);
    if (status === 500) console.error('[api/admin/broadcasts] POST failed:', error);
    return NextResponse.json(body, { status });
  }
}
