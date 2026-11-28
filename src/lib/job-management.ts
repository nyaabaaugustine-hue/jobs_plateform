import { and, eq, or } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { companies, db } from '@/db';
import type { AuthContext } from '@/lib/authz';

export const jobMutationSchema = z.object({
  title: z.string().trim().min(3).max(160),
  description: z.string().trim().min(20).max(20000),
  requirements: z.string().trim().max(10000).optional().default(''),
  companyId: z.string().uuid().optional(),
  location: z.string().trim().min(2).max(160),
  type: z.enum(['Full-time', 'Part-time', 'Contract', 'Internship', 'Volunteer']),
  experienceLevel: z.enum(['Entry', 'Mid-level', 'Senior']),
  salaryRange: z.string().trim().max(100).optional().default(''),
  skills: z.array(z.string().trim().min(1).max(60)).max(30).default([]),
  isUrgent: z.boolean().default(false),
  status: z.enum(['draft', 'active', 'closed', 'archived']).default('active'),
  category: z.string().trim().max(80).optional().default(''),
  expiresAt: z.string().datetime().nullable().optional(),
});

export type JobMutation = z.infer<typeof jobMutationSchema>;

export async function resolveJobCompany(
  context: AuthContext,
  requestedCompanyId?: string,
) {
  if (context.isAdmin) {
    if (!requestedCompanyId) return undefined;
    const [company] = await db
      .select()
      .from(companies)
      .where(eq(companies.id, requestedCompanyId))
      .limit(1);
    return company;
  }

  const allowedCompany = or(
    eq(companies.employerId, context.user.id),
    ...(context.user.companyId ? [eq(companies.id, context.user.companyId)] : []),
  );
  const companyId = requestedCompanyId ?? context.user.companyId ?? undefined;
  const conditions = companyId
    ? and(eq(companies.id, companyId), allowedCompany)
    : allowedCompany;
  if (!conditions) return undefined;

  const [company] = await db.select().from(companies).where(conditions).limit(1);
  return company;
}

export function canManageJob(
  context: AuthContext,
  job: { employerId: string | null; companyId: string },
  company: { employerId: string | null },
): boolean {
  return context.isAdmin ||
    job.employerId === context.user.id ||
    company.employerId === context.user.id ||
    context.user.companyId === job.companyId;
}

export function jobSlug(title: string, companySlug: string): string {
  const base = `${companySlug}-${title}`
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 100);
  return `${base || 'job'}-${randomUUID().slice(0, 8)}`;
}

export function shapeManagedJob(
  job: {
    id: string;
    title: string;
    slug: string;
    description: string;
    requirements: string | null;
    companyId: string;
    employerId: string | null;
    location: string;
    type: string;
    experienceLevel: string;
    salaryRange: string | null;
    skills: string[];
    isUrgent: boolean;
    status: string;
    category: string | null;
    postedAt: Date;
    expiresAt: Date | null;
  },
  company: {
    id: string;
    name: string;
    logo: string | null;
    slug: string;
    location: string;
  },
  applicantCount = 0,
) {
  return {
    id: job.id,
    title: job.title,
    slug: job.slug,
    description: job.description,
    requirements: job.requirements ?? '',
    company: {
      id: company.id,
      name: company.name,
      logo: company.logo ?? '',
      slug: company.slug,
      location: company.location,
    },
    companyId: job.companyId,
    employerId: job.employerId,
    location: job.location,
    type: job.type,
    experienceLevel: job.experienceLevel,
    salaryRange: job.salaryRange ?? '',
    skills: job.skills,
    isUrgent: job.isUrgent,
    status: job.status,
    category: job.category ?? '',
    postedDate: job.postedAt.toISOString(),
    expiresAt: job.expiresAt?.toISOString() ?? null,
    applicantCount,
  };
}
