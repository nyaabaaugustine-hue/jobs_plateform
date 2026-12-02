import { and, desc, eq, inArray, isNull } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { z } from 'zod';

import { companies, db, ensureDb, jobInquiries, jobs, notificationOutbox, users, withTransaction } from '@/db';
import { authErrorResponse, requireAuth, requireCapability } from '@/lib/authz';
import { whatsappDeepLink } from '@/lib/company-contact';
import { isUuid } from '@/lib/ids';
import { OUTBOX_TEMPLATES, tryDispatchNow } from '@/lib/notifications';
import { isJobExpired } from '@/lib/query-utils';
import { clientIp, rateLimit, tooManyRequests } from '@/lib/rate-limit';
import { resolveCompanyScope } from '@/lib/tenant';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const createSchema = z.object({
  jobId: z.string().uuid(),
  channel: z.enum(['email', 'whatsapp']),
  note: z.string().trim().max(1000).optional(),
});

/**
 * GET /api/job-inquiries
 *  - `?scope=company`: the caller's company inbox (hiring-side capability)
 *  - default: the caller's own inquiry history (candidate)
 */
export async function GET(request: Request) {
  try {
    const context = await requireAuth(request);
    await ensureDb();

    const params = new URL(request.url).searchParams;
    const wantsCompany = params.get('scope') === 'company';

    if (wantsCompany) {
      if (!context.capabilities.has('applications:read:company')) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
      }

      const companyIds = await resolveCompanyScope(context);
      if (companyIds && companyIds.length === 0) {
        return NextResponse.json({ items: [], unreadCount: 0, scope: 'company' });
      }

      const conditions = [];
      if (companyIds) conditions.push(inArray(jobInquiries.companyId, companyIds));
      if (params.get('unread') === '1') conditions.push(isNull(jobInquiries.readAt));

      const channel = params.get('channel');
      if (channel === 'email' || channel === 'whatsapp') {
        conditions.push(eq(jobInquiries.channel, channel));
      }

      const jobId = params.get('jobId');
      if (jobId) {
        if (!isUuid(jobId)) {
          return NextResponse.json({ error: 'A valid jobId is required.' }, { status: 400 });
        }
        conditions.push(eq(jobInquiries.jobId, jobId));
      }

      const rows = await db
        .select({
          inquiry: jobInquiries,
          job: jobs,
          company: companies,
          candidate: users,
        })
        .from(jobInquiries)
        .innerJoin(jobs, eq(jobInquiries.jobId, jobs.id))
        .innerJoin(companies, eq(jobInquiries.companyId, companies.id))
        .leftJoin(users, eq(jobInquiries.candidateId, users.id))
        .where(conditions.length ? and(...conditions) : undefined)
        .orderBy(desc(jobInquiries.createdAt))
        .limit(200);

      const items = rows.map(shapeInquiry);
      return NextResponse.json({
        items,
        unreadCount: items.filter((item) => !item.readAt).length,
        scope: 'company',
      });
    }

    if (!context.capabilities.has('applications:read:own')) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const rows = await db
      .select({
        inquiry: jobInquiries,
        job: jobs,
        company: companies,
        candidate: users,
      })
      .from(jobInquiries)
      .innerJoin(jobs, eq(jobInquiries.jobId, jobs.id))
      .innerJoin(companies, eq(jobInquiries.companyId, companies.id))
      .leftJoin(users, eq(jobInquiries.candidateId, users.id))
      .where(eq(jobInquiries.candidateId, context.user.id))
      .orderBy(desc(jobInquiries.createdAt))
      .limit(100);

    return NextResponse.json({ items: rows.map(shapeInquiry), scope: 'own' });
  } catch (error) {
    const { status, body } = authErrorResponse(error);
    if (status === 500) console.error('[api/job-inquiries] GET failed:', error);
    return NextResponse.json(body, { status });
  }
}

/**
 * POST /api/job-inquiries  { jobId, channel, note? }
 *
 * Persists the candidate's intent before returning a deep link. The client
 * opens the link only after this succeeds, so every contact attempt is
 * readable by the company and admins.
 */
export async function POST(request: Request) {
  const limitResult = await rateLimit({
    key: `inquiries:create:${clientIp(request)}`,
    limit: 20,
    windowMs: 60_000,
  });
  if (!limitResult.success) return tooManyRequests(limitResult);

  try {
    const context = await requireCapability(request, 'applications:apply');
    if (context.role !== 'jobSeeker') {
      return NextResponse.json(
        { error: 'Only job-seeker accounts can contact employers.' },
        { status: 403 },
      );
    }

    const body = await request.json().catch(() => null);
    const parsed = createSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Choose a channel and try again.' },
        { status: 400 },
      );
    }

    await ensureDb();
    const [row] = await db
      .select({
        id: jobs.id,
        title: jobs.title,
        status: jobs.status,
        expiresAt: jobs.expiresAt,
        companyId: companies.id,
        companyName: companies.name,
        contactEmail: companies.contactEmail,
        whatsappNumber: companies.whatsappNumber,
      })
      .from(jobs)
      .innerJoin(companies, eq(jobs.companyId, companies.id))
      .where(eq(jobs.id, parsed.data.jobId))
      .limit(1);

    if (!row) return NextResponse.json({ error: 'Job not found.' }, { status: 404 });
    if (row.status !== 'active' || isJobExpired(row.expiresAt)) {
      return NextResponse.json(
        { error: 'This job is no longer accepting inquiries.' },
        { status: 409 },
      );
    }

    const message =
      `Hello ${row.companyName}, I found the ${row.title} role on Chapel Hill and would like to learn more.` +
      (parsed.data.note ? `\n\n${parsed.data.note}` : '');

    let deepLink: string | null = null;
    if (parsed.data.channel === 'email') {
      const email = row.contactEmail?.trim();
      if (!email) {
        return NextResponse.json(
          { error: 'This employer has not added a contact email yet.' },
          { status: 409 },
        );
      }
      deepLink = `mailto:${email}?subject=${encodeURIComponent(`Question about ${row.title}`)}&body=${encodeURIComponent(message)}`;
    } else {
      deepLink = whatsappDeepLink(row.whatsappNumber ?? undefined, message);
      if (!deepLink) {
        return NextResponse.json(
          { error: 'This employer has not added a WhatsApp number yet.' },
          { status: 409 },
        );
      }
    }

    // The inquiry and its promised notifications are one transaction (outbox
    // pattern, FAULT_TOLERANCE_PLAN.md §5.3): delivery happens inline first,
    // and the /api/cron/outbox drain retries anything left pending.
    const { created, outboxIds } = await withTransaction(async (tx) => {
      const [createdRow] = await tx
        .insert(jobInquiries)
        .values({
          candidateId: context.user.id,
          jobId: row.id,
          companyId: row.companyId,
          channel: parsed.data.channel,
          note: parsed.data.note || null,
        })
        .returning();

      const inserted = await tx
        .insert(notificationOutbox)
        .values([
          {
            channel: 'slack' as const,
            template: OUTBOX_TEMPLATES.slackInquiry,
            payload: {
              channel: parsed.data.channel,
              candidateName: context.user.name,
              jobTitle: row.title,
              companyName: row.companyName,
              ...(parsed.data.note ? { note: parsed.data.note } : {}),
            },
          },
          {
            channel: 'email' as const,
            template: OUTBOX_TEMPLATES.inquiryConfirmationCandidate,
            payload: {
              to: context.user.email,
              candidateName: context.user.name,
              jobTitle: row.title,
              companyName: row.companyName,
              channel: parsed.data.channel,
            },
          },
        ])
        .returning({ id: notificationOutbox.id });

      return { created: createdRow, outboxIds: inserted.map((r) => r.id) };
    });

    // Best-effort inline delivery; failures stay pending for the cron drain.
    for (const id of outboxIds) tryDispatchNow(id);

    return NextResponse.json(
      {
        inquiry: {
          id: created.id,
          channel: created.channel,
          createdAt: created.createdAt.toISOString(),
        },
        deepLink,
      },
      { status: 201 },
    );
  } catch (error) {
    const { status, body } = authErrorResponse(error);
    if (status === 500) console.error('[api/job-inquiries] POST failed:', error);
    return NextResponse.json(body, { status });
  }
}

function shapeInquiry(row: {
  inquiry: typeof jobInquiries.$inferSelect;
  job: typeof jobs.$inferSelect;
  company: typeof companies.$inferSelect;
  candidate?: typeof users.$inferSelect | null;
}) {
  const { inquiry, job, company, candidate } = row;
  return {
    id: inquiry.id,
    channel: inquiry.channel,
    note: inquiry.note ?? null,
    readAt: inquiry.readAt?.toISOString() ?? null,
    createdAt: inquiry.createdAt.toISOString(),
    candidate: candidate
      ? {
          id: candidate.id,
          name: candidate.name,
          email: candidate.email,
          avatar: candidate.avatar ?? null,
          professionalTitle: candidate.professionalTitle ?? null,
        }
      : null,
    job: {
      id: job.id,
      slug: job.slug,
      title: job.title,
      location: job.location,
    },
    company: {
      id: company.id,
      name: company.name,
      logo: company.logo ?? '',
    },
  };
}
