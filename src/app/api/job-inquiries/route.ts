import { and, desc, eq, inArray } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { z } from 'zod';

import { companies, db, ensureDb, jobs, jobInquiries, users } from '@/db';
import {
  authErrorResponse,
  requireAuth,
  requireCapability,
  type AuthContext,
} from '@/lib/authz';
import { isUuid } from '@/lib/ids';
import { clientIp, rateLimit, tooManyRequests } from '@/lib/rate-limit';
import { resolveCompanyScope } from '@/lib/tenant';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const createSchema = z.object({
  jobId: z.string().uuid(),
  channel: z.enum(['email', 'whatsapp']),
  note: z.string().trim().max(500).optional(),
});

function deepLink(channel: 'email' | 'whatsapp', contact: string, jobTitle: string, note?: string) {
  const subject = encodeURIComponent(`Inquiry about ${jobTitle}`);
  const body = encodeURIComponent(note ? note : `Hi, I'm interested in the ${jobTitle} role.`);
  if (channel === 'email') {
    return `mailto:${contact}?subject=${subject}&body=${body}`;
  }
  const phone = contact.replace(/\D/g, '');
  const text = encodeURIComponent(note ? `${note}\n\nRegarding: ${jobTitle}` : `Hi, I'm interested in the ${jobTitle} role.`);
  return `https://wa.me/${phone}?text=${text}`;
}

export async function POST(request: Request) {
  try {
    const context = await requireCapability(request, 'applications:apply');
    const limitResult = await rateLimit({
      key: `inquiries:create:${context.user.id}`,
      limit: 20,
      windowMs: 60_000,
    });
    if (!limitResult.success) return tooManyRequests(limitResult);

    const body = await request.json().catch(() => null);
    const parsed = createSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Check the inquiry details and try again.' }, { status: 400 });
    }

    await ensureDb();

    const [job] = await db
      .select({ id: jobs.id, title: jobs.title, companyId: jobs.companyId, status: jobs.status, expiresAt: jobs.expiresAt })
      .from(jobs)
      .where(eq(jobs.id, parsed.data.jobId))
      .limit(1);
    if (!job) return NextResponse.json({ error: 'Job not found.' }, { status: 404 });
    if (job.status !== 'active') {
      return NextResponse.json({ error: 'This job is not accepting inquiries.' }, { status: 409 });
    }

    const [company] = await db
      .select({ id: companies.id, name: companies.name, contactEmail: companies.contactEmail, whatsappNumber: companies.whatsappNumber })
      .from(companies)
      .where(eq(companies.id, job.companyId))
      .limit(1);
    if (!company) return NextResponse.json({ error: 'Company not found.' }, { status: 404 });

    const contact = parsed.data.channel === 'email' ? company.contactEmail : company.whatsappNumber;
    if (!contact) {
      return NextResponse.json({ error: 'This company has no contact channel for that method.' }, { status: 409 });
    }

    const [created] = await db
      .insert(jobInquiries)
      .values({
        candidateId: context.user.id,
        jobId: job.id,
        companyId: company.id,
        channel: parsed.data.channel,
        note: parsed.data.note ?? null,
      })
      .returning();

    const link = deepLink(parsed.data.channel, contact, job.title, parsed.data.note);
    return NextResponse.json({ inquiry: created, deepLink: link }, { status: 201 });
  } catch (error) {
    const { status, body } = authErrorResponse(error);
    if (status === 500) console.error('[api/job-inquiries] POST failed:', error);
    return NextResponse.json(body, { status });
  }
}

export async function GET(request: Request) {
  try {
    const context = await requireAuth(request);
    await ensureDb();

    const scope = new URL(request.url).searchParams.get('scope');
    const unreadOnly = new URL(request.url).searchParams.get('unread') === '1';

    if (scope === 'company') {
      if (!context.capabilities.has('applications:read:company')) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
      }
      const companyIds = await resolveCompanyScope(context);
      if (companyIds && companyIds.length === 0) {
        return NextResponse.json({ items: [], count: 0 });
      }
      const condition = companyIds === null ? undefined : inArray(jobInquiries.companyId, companyIds);
      const rows = await db
        .select({
          inquiry: jobInquiries,
          candidate: users,
          job: jobs,
          company: companies,
        })
        .from(jobInquiries)
        .innerJoin(users, eq(jobInquiries.candidateId, users.id))
        .innerJoin(jobs, eq(jobInquiries.jobId, jobs.id))
        .innerJoin(companies, eq(jobInquiries.companyId, companies.id))
        .where(condition)
        .orderBy(desc(jobInquiries.createdAt))
        .limit(200);

      const filtered = unreadOnly ? rows.filter((r) => !r.inquiry.readAt) : rows;
      return NextResponse.json({
        items: filtered.map((r) => ({
          id: r.inquiry.id,
          channel: r.inquiry.channel,
          note: r.inquiry.note ?? null,
          readAt: r.inquiry.readAt?.toISOString() ?? null,
          createdAt: r.inquiry.createdAt.toISOString(),
          candidate: { id: r.candidate.id, name: r.candidate.name, email: r.candidate.email },
          job: { id: r.job.id, title: r.job.title, slug: r.job.slug },
          company: { id: r.company.id, name: r.company.name },
        })),
        count: filtered.length,
      });
    }

    // candidate own history
    if (!context.capabilities.has('applications:read:own')) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }
    const rows = await db
      .select({ inquiry: jobInquiries, job: jobs, company: companies })
      .from(jobInquiries)
      .innerJoin(jobs, eq(jobInquiries.jobId, jobs.id))
      .innerJoin(companies, eq(jobInquiries.companyId, companies.id))
      .where(eq(jobInquiries.candidateId, context.user.id))
      .orderBy(desc(jobInquiries.createdAt))
      .limit(200);
    return NextResponse.json({
      items: rows.map((r) => ({
        id: r.inquiry.id,
        channel: r.inquiry.channel,
        note: r.inquiry.note ?? null,
        readAt: r.inquiry.readAt?.toISOString() ?? null,
        createdAt: r.inquiry.createdAt.toISOString(),
        job: { id: r.job.id, title: r.job.title, slug: r.job.slug },
        company: { id: r.company.id, name: r.company.name },
      })),
      count: rows.length,
    });
  } catch (error) {
    const { status, body } = authErrorResponse(error);
    if (status === 500) console.error('[api/job-inquiries] GET failed:', error);
    return NextResponse.json(body, { status });
  }
}