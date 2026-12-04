/**
 * PostgreSQL schema for Chapel Hill (job platform).
 *
 * Tables: users, admin_roles, companies, jobs, applications, blog_posts,
 * plus the supporting tables the UI already implies
 * (saved jobs, reviews, messages, notifications, support tickets, job views).
 */
import { relations, sql } from 'drizzle-orm';
import {
  boolean,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
  type AnyPgColumn,
} from 'drizzle-orm/pg-core';

/* -------------------------------------------------------------------------- */
/* Enums                                                                       */
/* -------------------------------------------------------------------------- */

export const userRoleEnum = pgEnum('user_role', [
  'jobSeeker',
  'employer',
  'recruiter',
  'hiringManager',
  'admin',
]);

export const subscriptionTierEnum = pgEnum('subscription_tier', [
  'basic',
  'pro',
  'enterprise',
]);

export const jobTypeEnum = pgEnum('job_type', [
  'Full-time',
  'Part-time',
  'Contract',
  'Internship',
  'Volunteer',
]);

export const experienceLevelEnum = pgEnum('experience_level', [
  'Entry',
  'Mid-level',
  'Senior',
]);

export const jobStatusEnum = pgEnum('job_status', [
  'draft',
  'active',
  'closed',
  'archived',
]);

export const applicationStatusEnum = pgEnum('application_status', [
  'APPLIED',
  'UNDER_REVIEW',
  'SHORTLISTED',
  'INTERVIEW',
  'OFFER',
  'HIRED',
  'REJECTED',
]);

export const inquiryChannelEnum = pgEnum('inquiry_channel', ['email', 'whatsapp']);

export const blogStatusEnum = pgEnum('blog_status', [
  'Published',
  'Draft',
  'Pending Review',
  'Rejected',
]);

export const ticketStatusEnum = pgEnum('ticket_status', [
  'open',
  'pending',
  'resolved',
  'closed',
]);

export const ticketPriorityEnum = pgEnum('ticket_priority', [
  'low',
  'normal',
  'high',
  'urgent',
]);

/* -------------------------------------------------------------------------- */
/* Users                                                                       */
/* -------------------------------------------------------------------------- */

export const users = pgTable(
  'users',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    /** Neon Auth user ID (sub of the verified Neon Auth JWT). Null for seeded demo accounts that never log in. */
    authId: text('auth_id'),
    email: text('email').notNull(),
    name: text('name').notNull(),
    firstName: text('first_name'),
    lastName: text('last_name'),
    avatar: text('avatar'),
    role: userRoleEnum('role').notNull().default('jobSeeker'),
    professionalTitle: text('professional_title'),
    companyId: uuid('company_id').references((): AnyPgColumn => companies.id, {
      onDelete: 'set null',
    }),
    profileData: jsonb('profile_data').$type<{
      skills?: string[];
      education?: unknown[];
      experience?: unknown[];
      resumeUrl?: string;
      resumeKey?: string;
      /** Legacy single-resume key; new applications use candidate_resumes. */
      resumes?: {
        id: string;
        name: string;
        key: string;
        contentType?: string;
        size?: number;
        isDefault?: boolean;
        uploadedAt?: string;
      }[];
      profileStrength?: number;
      bio?: string;
      location?: string;
      phone?: string;
    }>(),
    aiScore: integer('ai_score'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('users_email_unique').on(sql`lower(${table.email})`),
    uniqueIndex('users_auth_id_unique').on(table.authId),
    // Composite replaces the old single-column role index: every role filter in
    // the codebase (browse-candidates, broadcast audiences, admin lists) also
    // orders by createdAt, so this serves both without a separate sort step.
    index('users_role_created_idx').on(table.role, table.createdAt),
    index('users_company_idx').on(table.companyId),
  ],
);

/** Role grants for admin-privileged users (app-level admin_roles table). */
export const adminRoles = pgTable('admin_roles', {
  userId: uuid('user_id')
    .primaryKey()
    .references(() => users.id, { onDelete: 'cascade' }),
  permissions: text('permissions').array().notNull().default(sql`ARRAY[]::text[]`),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

/* -------------------------------------------------------------------------- */
/* Companies                                                                   */
/* -------------------------------------------------------------------------- */

export const companies = pgTable(
  'companies',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    name: text('name').notNull(),
    slug: text('slug').notNull(),
    logo: text('logo'),
    industry: text('industry').notNull(),
    location: text('location').notNull(),
    description: text('description'),
    website: text('website'),
    /** Managed in admin; powers the premium contact buttons on company pages. */
    contactEmail: text('contact_email'),
    whatsappNumber: text('whatsapp_number'),
    employerId: uuid('employer_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    size: text('size'),
    subscriptionTier: subscriptionTierEnum('subscription_tier').notNull().default('basic'),
    /** Denormalised rating, kept in sync by reviews aggregation. */
    rating: integer('rating'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('companies_slug_unique').on(table.slug),
    index('companies_industry_idx').on(table.industry),
    index('companies_employer_idx').on(table.employerId),
    // Partners and /companies both order by rating desc with no other filter;
    // an index scan avoids re-sorting the table on every homepage render.
    index('companies_rating_idx').on(table.rating),
  ],
);

/* -------------------------------------------------------------------------- */
/* Managed public contact details                                              */
/* -------------------------------------------------------------------------- */

/**
 * Small key/value table for contact buttons attached to editorial sections
 * (for example the homepage "Salary transparency" slide). Company-specific
 * contact details live on `companies`.
 */
export const siteContacts = pgTable('site_contacts', {
  key: text('key').primaryKey(),
  email: text('email'),
  whatsappNumber: text('whatsapp_number'),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

/* -------------------------------------------------------------------------- */
/* Jobs                                                                        */
/* -------------------------------------------------------------------------- */

export const jobs = pgTable(
  'jobs',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    title: text('title').notNull(),
    slug: text('slug').notNull(),
    description: text('description').notNull(),
    requirements: text('requirements'),
    companyId: uuid('company_id')
      .notNull()
      .references(() => companies.id, { onDelete: 'cascade' }),
    employerId: uuid('employer_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    location: text('location').notNull(),
    type: jobTypeEnum('type').notNull(),
    experienceLevel: experienceLevelEnum('experience_level').notNull(),
    salaryRange: text('salary_range'),
    skills: text('skills').array().notNull().default(sql`ARRAY[]::text[]`),
    isUrgent: boolean('is_urgent').notNull().default(false),
    status: jobStatusEnum('status').notNull().default('active'),
    category: text('category'),
    aiPriorityScore: integer('ai_priority_score'),
    postedAt: timestamp('posted_at', { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp('expires_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('jobs_slug_unique').on(table.slug),
    index('jobs_company_idx').on(table.companyId),
    index('jobs_employer_idx').on(table.employerId),
    index('jobs_status_posted_idx').on(table.status, table.postedAt),
    index('jobs_category_idx').on(table.category),
    index('jobs_location_idx').on(table.location),
    index('jobs_type_idx').on(table.type),
    index('jobs_experience_idx').on(table.experienceLevel),
    index('jobs_search_idx').using(
      'gin',
      sql`to_tsvector('english', ${table.title} || ' ' || ${table.description})`,
    ),
  ],
);

/* -------------------------------------------------------------------------- */
/* Applications                                                                */
/* -------------------------------------------------------------------------- */

export const applications = pgTable(
  'applications',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    jobId: uuid('job_id')
      .notNull()
      .references(() => jobs.id, { onDelete: 'cascade' }),
    applicantId: uuid('applicant_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    companyId: uuid('company_id')
      .notNull()
      .references(() => companies.id, { onDelete: 'cascade' }),
    status: applicationStatusEnum('status').notNull().default('APPLIED'),
    resumeUrl: text('resume_url'),
    /** Snapshot of the CV selected at submit time; survives later CV edits. */
    resumeKey: text('resume_key'),
    resumeName: text('resume_name'),
    profileSnapshot: jsonb('profile_snapshot').$type<{
      name?: string;
      email?: string;
      headline?: string;
      bio?: string;
      location?: string;
      phone?: string;
      skills?: string[];
      experience?: unknown[];
      education?: unknown[];
    }>(),
    coverLetter: text('cover_letter'),
    aiMatchScore: integer('ai_match_score'),
    screeningScore: integer('screening_score'),
    interviewScore: integer('interview_score'),
    interviewDate: timestamp('interview_date', { withTimezone: true }),
    offerDetails: text('offer_details'),
    pipelineStage: text('pipeline_stage'),
    timelineEvents: jsonb('timeline_events').$type<
      { at: string; label: string; note?: string }[]
    >(),
    appliedAt: timestamp('applied_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('applications_job_applicant_unique').on(table.jobId, table.applicantId),
    index('applications_applicant_applied_idx').on(table.applicantId, table.appliedAt),
    index('applications_job_idx').on(table.jobId),
    index('applications_company_applied_idx').on(table.companyId, table.appliedAt),
    index('applications_company_status_idx').on(table.companyId, table.status),
  ],
);

/* -------------------------------------------------------------------------- */
/* Candidate CV library                                                        */
/* -------------------------------------------------------------------------- */

export const candidateResumes = pgTable(
  'candidate_resumes',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    storageKey: text('storage_key').notNull(),
    contentType: text('content_type'),
    size: integer('size'),
    isDefault: boolean('is_default').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('candidate_resumes_user_idx').on(table.userId, table.createdAt),
    uniqueIndex('candidate_resumes_storage_key_unique').on(table.storageKey),
  ],
);

/* -------------------------------------------------------------------------- */
/* Employer contact inquiries                                                  */
/* -------------------------------------------------------------------------- */

export const jobInquiries = pgTable(
  'job_inquiries',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    candidateId: uuid('candidate_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    jobId: uuid('job_id')
      .notNull()
      .references(() => jobs.id, { onDelete: 'cascade' }),
    companyId: uuid('company_id')
      .notNull()
      .references(() => companies.id, { onDelete: 'cascade' }),
    channel: inquiryChannelEnum('channel').notNull(),
    note: text('note'),
    readAt: timestamp('read_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('job_inquiries_candidate_created_idx').on(table.candidateId, table.createdAt),
    index('job_inquiries_company_created_idx').on(table.companyId, table.createdAt),
    index('job_inquiries_job_created_idx').on(table.jobId, table.createdAt),
  ],
);

/* -------------------------------------------------------------------------- */
/* Saved jobs                                                                  */
/* -------------------------------------------------------------------------- */

export const savedJobs = pgTable(
  'saved_jobs',
  {
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    jobId: uuid('job_id')
      .notNull()
      .references(() => jobs.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.jobId] }),
    index('saved_jobs_user_created_idx').on(table.userId, table.createdAt),
    index('saved_jobs_job_idx').on(table.jobId),
  ],
);

/* -------------------------------------------------------------------------- */
/* Blog                                                                        */
/* -------------------------------------------------------------------------- */

export const blogPosts = pgTable(
  'blog_posts',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    slug: text('slug').notNull(),
    title: text('title').notNull(),
    content: text('content').notNull(),
    excerpt: text('excerpt'),
    image: text('image'),
    imageHint: text('image_hint'),
    authorId: uuid('author_id').references(() => users.id, {
      onDelete: 'set null',
    }),
    status: blogStatusEnum('status').notNull().default('Draft'),
    publishedAt: timestamp('published_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex('blog_posts_slug_unique').on(table.slug),
    index('blog_posts_author_idx').on(table.authorId),
    index('blog_posts_status_published_idx').on(table.status, table.publishedAt),
  ],
);

/* -------------------------------------------------------------------------- */
/* Reviews                                                                     */
/* -------------------------------------------------------------------------- */

export const reviews = pgTable(
  'reviews',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    companyId: uuid('company_id')
      .notNull()
      .references(() => companies.id, { onDelete: 'cascade' }),
    userId: uuid('user_id').references(() => users.id, { onDelete: 'set null' }),
    rating: integer('rating').notNull(),
    comment: text('comment'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('reviews_company_idx').on(table.companyId),
    index('reviews_user_idx').on(table.userId),
  ],
);

/* -------------------------------------------------------------------------- */
/* Messaging                                                                   */
/* -------------------------------------------------------------------------- */

export const messages = pgTable(
  'messages',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    senderId: uuid('sender_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    recipientId: uuid('recipient_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    applicationId: uuid('application_id').references(() => applications.id, {
      onDelete: 'set null',
    }),
    body: text('body').notNull(),
    readAt: timestamp('read_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('messages_recipient_created_idx').on(table.recipientId, table.createdAt),
    index('messages_sender_created_idx').on(table.senderId, table.createdAt),
    index('messages_application_idx').on(table.applicationId),
  ],
);

/* -------------------------------------------------------------------------- */
/* Notifications                                                               */
/* -------------------------------------------------------------------------- */

export const notifications = pgTable(
  'notifications',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    type: varchar('type', { length: 64 }).notNull(),
    title: text('title').notNull(),
    body: text('body'),
    href: text('href'),
    readAt: timestamp('read_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('notifications_user_read_idx').on(table.userId, table.readAt),
    index('notifications_user_created_idx').on(table.userId, table.createdAt),
  ],
);

/* -------------------------------------------------------------------------- */
/* Admin broadcasts                                                            */
/* -------------------------------------------------------------------------- */

/**
 * One row per admin-authored broadcast (compose → fan-out to `notifications`).
 * The per-user rows live in `notifications`; this table is the audit/history
 * record: who sent what, to which audience, and how many emails it queued.
 */
export const broadcasts = pgTable(
  'broadcasts',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
    title: text('title').notNull(),
    body: text('body').notNull(),
    /** 'all' or a single user_role value. */
    audience: varchar('audience', { length: 32 }).notNull().default('all'),
    recipientCount: integer('recipient_count').notNull().default(0),
    /** Email outbox rows this broadcast queued (0 when email is off/unconfigured). */
    emailQueued: integer('email_queued').notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('broadcasts_created_at_idx').on(table.createdAt),
  ],
);

/* -------------------------------------------------------------------------- */
/* Support tickets                                                             */
/* -------------------------------------------------------------------------- */

export const supportTickets = pgTable(
  'support_tickets',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id').references(() => users.id, { onDelete: 'set null' }),
    subject: text('subject').notNull(),
    message: text('message').notNull(),
    status: ticketStatusEnum('status').notNull().default('open'),
    priority: ticketPriorityEnum('priority').notNull().default('normal'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('support_tickets_status_created_idx').on(table.status, table.createdAt),
    index('support_tickets_user_idx').on(table.userId),
  ],
);

/* -------------------------------------------------------------------------- */
/* Analytics                                                                   */
/* -------------------------------------------------------------------------- */

export const jobViews = pgTable(
  'job_views',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    jobId: uuid('job_id')
      .notNull()
      .references(() => jobs.id, { onDelete: 'cascade' }),
    userId: uuid('user_id').references(() => users.id, { onDelete: 'set null' }),
    source: text('source'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('job_views_job_created_idx').on(table.jobId, table.createdAt),
    index('job_views_created_idx').on(table.createdAt),
    index('job_views_user_idx').on(table.userId),
  ],
);

/* -------------------------------------------------------------------------- */
/* Notification outbox (durable side effects)                                  */
/* -------------------------------------------------------------------------- */

/**
 * Transactional outbox for user-visible side effects (emails, Slack alerts).
 *
 * A write that promises to notify inserts its messages here in the same
 * transaction as the data it belongs to; a dispatcher delivers them with
 * retries. A failed Resend/Slack call must never silently drop a
 * notification the user was promised (see FAULT_TOLERANCE_PLAN.md §5.3).
 */
export const notificationOutbox = pgTable(
  'notification_outbox',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    /** Delivery channel: 'email' or 'slack'. */
    channel: varchar('channel', { length: 16 }).notNull(),
    /** Logical template name, e.g. 'application_received'. */
    template: varchar('template', { length: 64 }).notNull(),
    /** Template arguments as JSON; shape is defined by the dispatcher. */
    payload: jsonb('payload').$type<Record<string, unknown>>().notNull(),
    /** pending → sent, or pending → failed after max attempts. */
    status: varchar('status', { length: 16 }).notNull().default('pending'),
    attempts: integer('attempts').notNull().default(0),
    lastError: text('last_error'),
    sentAt: timestamp('sent_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('notification_outbox_status_created_idx').on(table.status, table.createdAt),
  ],
);

/* -------------------------------------------------------------------------- */
/* Relations (used by drizzle's relational query API where convenient)          */
/* -------------------------------------------------------------------------- */

export const usersRelations = relations(users, ({ one, many }) => ({
  company: one(companies, {
    fields: [users.companyId],
    references: [companies.id],
  }),
  applications: many(applications),
  resumes: many(candidateResumes),
  inquiries: many(jobInquiries),
  savedJobs: many(savedJobs),
}));

export const companiesRelations = relations(companies, ({ one, many }) => ({
  employer: one(users, {
    fields: [companies.employerId],
    references: [users.id],
  }),
  jobs: many(jobs),
  reviews: many(reviews),
  inquiries: many(jobInquiries),
}));

export const jobsRelations = relations(jobs, ({ one, many }) => ({
  company: one(companies, {
    fields: [jobs.companyId],
    references: [companies.id],
  }),
  applications: many(applications),
  inquiries: many(jobInquiries),
}));

export const applicationsRelations = relations(applications, ({ one }) => ({
  job: one(jobs, { fields: [applications.jobId], references: [jobs.id] }),
  applicant: one(users, {
    fields: [applications.applicantId],
    references: [users.id],
  }),
  company: one(companies, {
    fields: [applications.companyId],
    references: [companies.id],
  }),
}));

export const candidateResumesRelations = relations(candidateResumes, ({ one }) => ({
  user: one(users, {
    fields: [candidateResumes.userId],
    references: [users.id],
  }),
}));

export const jobInquiriesRelations = relations(jobInquiries, ({ one }) => ({
  candidate: one(users, {
    fields: [jobInquiries.candidateId],
    references: [users.id],
  }),
  job: one(jobs, { fields: [jobInquiries.jobId], references: [jobs.id] }),
  company: one(companies, {
    fields: [jobInquiries.companyId],
    references: [companies.id],
  }),
}));

export const blogPostsRelations = relations(blogPosts, ({ one }) => ({
  author: one(users, {
    fields: [blogPosts.authorId],
    references: [users.id],
  }),
}));

export const reviewsRelations = relations(reviews, ({ one }) => ({
  company: one(companies, {
    fields: [reviews.companyId],
    references: [companies.id],
  }),
  user: one(users, { fields: [reviews.userId], references: [users.id] }),
}));
