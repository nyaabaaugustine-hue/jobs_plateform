import { desc, eq, count } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { applications, db, ensureDb, jobs, users } from '@/db';
import { authErrorResponse, requireAdmin } from '@/lib/authz';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function statusLabel(status: string): 'Subscribed' | 'Inactive' | 'Unsubscribed' {
  const s = status.toUpperCase();
  if (['HIRED', 'OFFER', 'INTERVIEW', 'SHORTLISTED'].includes(s)) return 'Subscribed';
  if (['REJECTED', 'WITHDRAWN'].includes(s)) return 'Unsubscribed';
  return 'Inactive';
}
function billingLabel(status: string): 'Paid' | 'Pending' | 'Overdue' | 'Trial' {
  const s = status.toUpperCase();
  if (s === 'HIRED') return 'Paid';
  if (s === 'OFFER') return 'Pending';
  if (s === 'REJECTED') return 'Overdue';
  return 'Trial';
}

export async function GET(request: Request) {
  try {
    await requireAdmin(request);
    await ensureDb();
    const { searchParams } = new URL(request.url);
    const limit = Math.min(100, Math.max(1, Number(searchParams.get('limit') ?? 60) || 60));

    const [rows, totalRows] = await Promise.all([
      db
        .select({
          id: applications.id,
          status: applications.status,
          appliedAt: applications.appliedAt,
          userName: users.name,
          userEmail: users.email,
          jobTitle: jobs.title,
        })
        .from(applications)
        .leftJoin(users, eq(applications.applicantId, users.id))
        .leftJoin(jobs, eq(applications.jobId, jobs.id))
        .orderBy(desc(applications.appliedAt))
        .limit(limit),
      db.select({ total: count() }).from(applications),
    ]);

    const items = rows.map((r) => ({
      id: r.id,
      name: r.userName ?? r.userEmail ?? 'Candidate',
      email: r.userEmail ?? '',
      plan: r.jobTitle ?? '—',
      status: statusLabel(String(r.status ?? 'APPLIED')),
      billing: billingLabel(String(r.status ?? 'APPLIED')),
      joined: (r.appliedAt ? new Date(r.appliedAt) : new Date()).toISOString(),
    }));

    return NextResponse.json({ items, total: Number(totalRows[0]?.total ?? items.length) });
  } catch (error) {
    const { status, body } = authErrorResponse(error);
    if (status === 500) console.error('[api/admin/applications/recent] GET failed:', error);
    return NextResponse.json(body, { status });
  }
}
