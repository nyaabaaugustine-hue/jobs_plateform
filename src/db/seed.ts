/**
 * Seeds PostgreSQL with demo content. Runs automatically the first time the
 * app touches an empty database, and can be forced with `npm run db:seed`.
 */
import { sql } from 'drizzle-orm';
import { db } from './index';
import {
  adminRoles,
  applications,
  blogPosts,
  companies,
  jobs,
  notifications,
  reviews,
  savedJobs,
  siteContacts,
  supportTickets,
  users,
} from './schema';
import {
  SEED_BLOG_POSTS,
  blogContent,
  seedCompanies,
  seedJobs,
  seedReviews,
  seedUsers,
} from './seed-data';

export async function seedIfEmpty(): Promise<void> {
  const [{ count }] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(jobs);

  if (count > 0) return;

  await seed();
}

export async function seed(): Promise<void> {
  const seedUserRows = seedUsers();
  const seedCompanyRows = seedCompanies(seedUserRows);
  const seedJobRows = seedJobs(seedCompanyRows);

  /* Users ------------------------------------------------------------------ */
  await db.insert(users).values(
    seedUserRows.map((user) => ({
      id: user.id,
      email: user.email,
      name: user.name,
      firstName: user.firstName,
      lastName: user.lastName,
      avatar: user.avatar,
      role: user.role,
      professionalTitle: user.professionalTitle,
      profileData: {
        skills: ['Communication', 'Problem Solving', 'Teamwork'],
        profileStrength: 60,
      },
    })),
  );

  const admin = seedUserRows.find((user) => user.role === 'admin');
  if (admin) {
    await db.insert(adminRoles).values({
      userId: admin.id,
      permissions: ['all'],
    });
  }

  /* Managed section contacts ----------------------------------------------- */
  await db
    .insert(siteContacts)
    .values({
      key: 'salary_transparency',
      email: 'careers@chapelhill.com.gh',
      whatsappNumber: '+233 24 000 0000',
    })
    .onConflictDoNothing();

  /* Companies -------------------------------------------------------------- */
  const userByEmail = new Map(seedUserRows.map((user) => [user.email, user]));

  await db.insert(companies).values(
    seedCompanyRows.map((company) => ({
      id: company.id,
      name: company.name,
      slug: company.slug,
      logo: company.logo,
      industry: company.industry,
      location: company.location,
      description: company.description,
      website: company.website,
      contactEmail: company.contactEmail,
      whatsappNumber: company.whatsappNumber,
      employerId: userByEmail.get(company.employerEmail)?.id ?? null,
      size: company.size,
      subscriptionTier: company.subscriptionTier,
      rating: company.rating,
    })),
  );

  /* Link staff users to their company -------------------------------------- */
  const companyByName = new Map(seedCompanyRows.map((company) => [company.name, company]));
  for (const user of seedUserRows) {
    if (!user.companyName) continue;
    const company = companyByName.get(user.companyName);
    if (!company) continue;
    await db.execute(
      sql`update ${users} set company_id = ${company.id} where id = ${user.id}`,
    );
  }

  /* Jobs ------------------------------------------------------------------- */
  const companyIdByName = new Map(seedCompanyRows.map((company) => [company.name, company.id]));

  await db.insert(jobs).values(
    seedJobRows.map((job) => {
      const company = seedCompanyRows.find((row) => row.name === job.companyName)!;
      return {
        id: job.id,
        title: job.title,
        slug: job.slug,
        description: job.description,
        requirements: job.requirements,
        companyId: companyIdByName.get(job.companyName)!,
        employerId: userByEmail.get(company.employerEmail)?.id ?? null,
        location: job.location,
        type: job.type,
        experienceLevel: job.experienceLevel,
        salaryRange: job.salaryRange,
        skills: job.skills,
        isUrgent: job.isUrgent,
        status: 'active' as const,
        category: job.category,
        aiPriorityScore: job.aiPriorityScore,
        postedAt: daysAgo(job.daysAgo),
        expiresAt: daysFromNow(job.expiresInDays),
      };
    }),
  );

  /* Applications ----------------------------------------------------------- */
  const seekers = seedUserRows.filter((user) => user.role === 'jobSeeker');
  const statuses = [
    'APPLIED',
    'UNDER_REVIEW',
    'SHORTLISTED',
    'INTERVIEW',
    'OFFER',
    'HIRED',
    'REJECTED',
  ] as const;

  const applicationRows = seekers.slice(0, 18).flatMap((seeker, seekerIndex) => {
    const count = 1 + (seekerIndex % 3);
    return Array.from({ length: count }, (_, k) => {
      const job = seedJobRows[(seekerIndex * 3 + k) % seedJobRows.length];
      const status = statuses[(seekerIndex + k) % statuses.length];
      return {
        jobId: job.id,
        applicantId: seeker.id,
        companyId: companyIdByName.get(job.companyName)!,
        status,
        coverLetter:
          'I am excited about this role and believe my experience in ' +
          job.skills.slice(0, 2).join(' and ') +
          ' makes me a strong fit for your team.',
        aiMatchScore: 60 + ((seekerIndex * 5 + k) % 40),
        screeningScore: 55 + ((seekerIndex * 3 + k) % 45),
        interviewScore: status === 'INTERVIEW' || status === 'OFFER' || status === 'HIRED' ? 65 + ((seekerIndex + k) % 30) : null,
        interviewDate:
          status === 'INTERVIEW' ? daysFromNow(2 + (k % 5)) : null,
        pipelineStage: status,
        appliedAt: daysAgo(seekerIndex + k + 1),
        timelineEvents: [
          { at: daysAgo(seekerIndex + k + 1).toISOString(), label: 'Application received' },
          ...(status !== 'APPLIED'
            ? [{ at: daysAgo(Math.max(0, seekerIndex + k)).toISOString(), label: `Moved to ${status}` }]
            : []),
        ],
      };
    });
  });

  // Deduplicate on (jobId, applicantId) because the unique index enforces it.
  const seen = new Set<string>();
  const uniqueApplications = applicationRows.filter((row) => {
    const key = `${row.jobId}:${row.applicantId}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });

  if (uniqueApplications.length > 0) {
    await db.insert(applications).values(uniqueApplications);
  }

  /* Reviews ---------------------------------------------------------------- */
  const reviewRows = seedReviews(seedCompanyRows, seedUserRows);
  if (reviewRows.length > 0) {
    await db.insert(reviews).values(reviewRows);
  }

  /* Blog ------------------------------------------------------------------- */
  if (admin) {
    await db.insert(blogPosts).values(
      SEED_BLOG_POSTS.map((post) => ({
        slug: post.slug,
        title: post.title,
        content: blogContent(post.title, post.excerpt),
        excerpt: post.excerpt,
        image: post.image,
        authorId: admin.id,
        status: post.status,
        publishedAt: daysAgo(post.daysAgo),
      })),
    );
  }

  /* Saved jobs ------------------------------------------------------------- */
  const savedRows = seekers.slice(0, 10).flatMap((seeker, index) => {
    const job = seedJobRows[index % seedJobRows.length];
    return [{ userId: seeker.id, jobId: job.id }];
  });
  if (savedRows.length > 0) {
    await db.insert(savedJobs).values(savedRows).onConflictDoNothing();
  }

  /* Notifications ---------------------------------------------------------- */
  const notificationRows = seekers.slice(0, 12).flatMap((seeker, index) => [
    {
      userId: seeker.id,
      type: 'application_update',
      title: 'Your application was viewed',
      body: `An employer reviewed your application for ${seedJobRows[index % seedJobRows.length].title}.`,
      href: '/dashboard/applications',
      createdAt: daysAgo(index + 1),
    },
    {
      userId: seeker.id,
      type: 'job_alert',
      title: 'New job matches your profile',
      body: `${seedJobRows[(index + 4) % seedJobRows.length].title} was posted recently.`,
      href: '/jobs',
      createdAt: daysAgo(index + 2),
    },
  ]);
  if (notificationRows.length > 0) {
    await db.insert(notifications).values(notificationRows);
  }

  /* Support tickets -------------------------------------------------------- */
  await db.insert(supportTickets).values(
    seekers.slice(0, 6).map((seeker, index) => ({
      userId: seeker.id,
      subject: [
        'Cannot upload my CV',
        'Employer has not responded',
        'Billing question about Pro plan',
        'How do I delete my account?',
        'Job posting appears duplicated',
        'Password reset email not arriving',
      ][index],
      message:
        'Hi team, I need help with the issue described in the subject. Thanks in advance.',
      status: (['open', 'pending', 'resolved', 'closed'] as const)[index % 4],
      priority: (['normal', 'high', 'low', 'urgent'] as const)[index % 4],
      createdAt: daysAgo(index + 1),
    })),
  );

  console.log(
    `[db] seeded ${seedUserRows.length} users, ${seedCompanyRows.length} companies, ` +
      `${seedJobRows.length} jobs, ${uniqueApplications.length} applications.`,
  );
}

function daysAgo(days: number): Date {
  return new Date(Date.now() - days * 24 * 60 * 60 * 1000);
}

function daysFromNow(days: number): Date {
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000);
}
