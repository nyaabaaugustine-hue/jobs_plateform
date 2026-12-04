import { randomUUID } from 'node:crypto';
import { and, desc, eq, inArray, or } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { applications, db, ensureDb, messages, users } from '@/db';
import { authErrorResponse, requireAuth } from '@/lib/authz';
import { isUuid } from '@/lib/ids';
import { canMessageRecipient } from '@/lib/message-policy';
import { clientIp, rateLimit, tooManyRequests } from '@/lib/rate-limit';
import { resolveCompanyScope } from '@/lib/tenant';
import { sendMessageNotificationEmail } from '@/lib/email';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const sendSchema = z.object({
  recipientId: z.string().uuid(),
  body: z.string().trim().min(1).max(5000),
  applicationId: z.string().uuid().optional(),
});

function relativeTime(date: Date): string {
  const minutes = Math.max(0, Math.floor((Date.now() - date.getTime()) / 60_000));
  if (minutes < 1) return 'now';
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.floor(hours / 24);
  return days < 7 ? `${days}d` : `${Math.floor(days / 7)}w`;
}

export async function GET(request: Request) {
  const limited = await rateLimit({
    key: `messages:list:${clientIp(request)}`,
    limit: 120,
    windowMs: 60_000,
  });
  if (!limited.success) return tooManyRequests(limited);

  try {
    const context = await requireAuth(request);
    const userId = context.user.id;
    await ensureDb();

    const rows = await db
      .select()
      .from(messages)
      .where(or(eq(messages.senderId, userId), eq(messages.recipientId, userId)))
      .orderBy(desc(messages.createdAt))
      .limit(400);

    const counterpartIds = Array.from(
      new Set(
        rows.map((message) =>
          message.senderId === userId ? message.recipientId : message.senderId,
        ),
      ),
    );
    const counterpartRows =
      counterpartIds.length > 0
        ? await db
            .select({ id: users.id, name: users.name, avatar: users.avatar })
            .from(users)
            .where(inArray(users.id, counterpartIds))
        : [];
    const people = new Map(counterpartRows.map((person) => [person.id, person]));

    const grouped = new Map<
      string,
      { id: string; name: string; avatar: string; lastMessage: string; lastMessageTime: string; messages: { from: 'me' | 'them'; text: string }[] }
    >();
    for (const message of rows) {
      const counterpartId =
        message.senderId === userId ? message.recipientId : message.senderId;
      const person = people.get(counterpartId);
      if (!person) continue;

      const entry = grouped.get(counterpartId) ?? {
        id: counterpartId,
        name: person.name,
        avatar: person.avatar ?? '',
        lastMessage: message.body,
        lastMessageTime: relativeTime(message.createdAt),
        messages: [],
      };
      entry.messages.unshift({
        from: message.senderId === userId ? 'me' : 'them',
        text: message.body,
      });
      grouped.set(counterpartId, entry);
    }

    return NextResponse.json({ conversations: Array.from(grouped.values()) });
  } catch (error) {
    const { status, body } = authErrorResponse(error);
    if (status === 500) console.error('[api/messages] GET failed:', error);
    return NextResponse.json(body, { status });
  }
}

export async function POST(request: Request) {
  const limited = await rateLimit({
    key: `messages:send:${clientIp(request)}`,
    limit: 30,
    windowMs: 60_000,
  });
  if (!limited.success) return tooManyRequests(limited);

  try {
    const context = await requireAuth(request);
    const body = await request.json().catch(() => null);
    const parsed = sendSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'A valid recipient and message are required.' },
        { status: 400 },
      );
    }
    if (parsed.data.recipientId === context.user.id) {
      return NextResponse.json({ error: 'You cannot message yourself.' }, { status: 400 });
    }
    await ensureDb();

    const [recipient] = await db
      .select({ id: users.id, role: users.role })
      .from(users)
      .where(eq(users.id, parsed.data.recipientId))
      .limit(1);
    if (!recipient) {
      return NextResponse.json({ error: 'Recipient not found.' }, { status: 404 });
    }

    let recipientHasApplied = false;
    if (context.role === 'employer' && recipient.role === 'jobSeeker') {
      const companyIds = await resolveCompanyScope(context);
      if (companyIds && companyIds.length > 0) {
        const [application] = await db
          .select({ id: applications.id })
          .from(applications)
          .where(
            and(
              eq(applications.applicantId, recipient.id),
              inArray(applications.companyId, companyIds),
            ),
          )
          .limit(1);
        recipientHasApplied = Boolean(application);
      }
    }

    let hasConversation = false;
    if (
      context.role === 'jobSeeker' &&
      (recipient.role === 'employer' || recipient.role === 'admin')
    ) {
      const [existingMessage] = await db
        .select({ id: messages.id })
        .from(messages)
        .where(
          or(
            and(
              eq(messages.senderId, context.user.id),
              eq(messages.recipientId, recipient.id),
            ),
            and(
              eq(messages.senderId, recipient.id),
              eq(messages.recipientId, context.user.id),
            ),
          ),
        )
        .limit(1);
      hasConversation = Boolean(existingMessage);
    }

    if (
      !canMessageRecipient({
        senderRole: context.role,
        senderIsAdmin: context.isAdmin,
        recipientRole: recipient.role,
        recipientHasApplied,
        hasConversation,
      })
    ) {
      return NextResponse.json({ error: 'You cannot message this user.' }, { status: 403 });
    }

    const [created] = await db
      .insert(messages)
      .values({
        id: randomUUID(),
        senderId: context.user.id,
        recipientId: parsed.data.recipientId,
        applicationId: parsed.data.applicationId ?? null,
        body: parsed.data.body,
      })
      .returning();

    // Send email notification to the recipient
    let emailSent = false;
    try {
      const senderRole = context.user.role as 'job seeker' | 'employer' | 'admin' | undefined;
      // recipient is the first (and only) result from .limit(1)
      const recipientId = recipient?.id;
      if (!recipientId) {
        return NextResponse.json({ item: created, emailSent: false }, { status: 201 });
      }
      await sendMessageNotificationEmail({
        to: recipientId,
        senderName: context.user.name ?? 'Someone',
        senderRole: senderRole ?? 'job seeker',
        messageBody: parsed.data.body,
        jobTitle: parsed.data.applicationId ? 'Job application message' : undefined,
      });
      emailSent = true;
    } catch (emailError) {
      console.error('[api/messages] Email notification failed:', emailError);
      // Email failure does not block the message save
    }

    return NextResponse.json({ item: created, emailSent }, { status: 201 });
  } catch (error) {
    const { status, body } = authErrorResponse(error);
    if (status === 500) console.error('[api/messages] POST failed:', error);
    return NextResponse.json(body, { status });
  }
}
