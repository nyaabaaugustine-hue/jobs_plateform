import { and, count, eq, inArray } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { applications, blogPosts, companies, db, ensureDb, jobs, supportTickets, users } from '@/db';
import { authErrorResponse, requireAdmin } from '@/lib/authz';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    await requireAdmin(request);
    await ensureDb();

    const [userRows, companyRows, jobRows, applicantRows, ticketRows, reviewRows] = await Promise.all([
      db.select({ total: count() }).from(users),
      db.select({ total: count() }).from(companies),
      db.select({ total: count() }).from(jobs).where(eq(jobs.status, 'active')),
      db.select({ total: count() }).from(applications),
      db
        .select({ total: count() })
        .from(supportTickets)
        .where(inArray(supportTickets.status, ['open', 'pending'])),
      db
        .select({ total: count() })
        .from(blogPosts)
        .where(and(eq(blogPosts.status, 'Pending Review'))),
    ]);

    return NextResponse.json({
      users: userRows[0]?.total ?? 0,
      companies: companyRows[0]?.total ?? 0,
      activeJobs: jobRows[0]?.total ?? 0,
      applications: applicantRows[0]?.total ?? 0,
      openTickets: ticketRows[0]?.total ?? 0,
      postsAwaitingReview: reviewRows[0]?.total ?? 0,
    });
  } catch (error) {
    const { status, body } = authErrorResponse(error);
    if (status === 500) console.error('[api/admin/overview] GET failed:', error);
    return NextResponse.json(body, { status });
  }
}
