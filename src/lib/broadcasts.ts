/**
 * Admin broadcast fan-out — pure helpers (no I/O) so the row shapes are
 * unit-testable. The API route owns the transaction; these build what goes in it.
 *
 * A broadcast is one admin message delivered two ways in the same transaction:
 *  - in-app: one `notifications` row per recipient (always), and
 *  - email: one `notification_outbox` row per recipient (when enabled and
 *    Resend is configured), drained by the existing cron + inline dispatch.
 */
import { z } from 'zod';

/** Routing key shared with OUTBOX_TEMPLATES in notifications.ts. */
export const ADMIN_BROADCAST_TEMPLATE = 'admin.broadcast';

/** `notifications.type` value for fan-out rows. */
export const BROADCAST_NOTIFICATION_TYPE = 'admin_broadcast';

/** Where in-app broadcast notifications point (the user inbox). */
export const BROADCAST_HREF = '/dashboard/notifications';

export const broadcastAudiences = [
  'all',
  'jobSeeker',
  'employer',
  'recruiter',
  'hiringManager',
  'admin',
] as const;

export type BroadcastAudience = (typeof broadcastAudiences)[number];

export const AUDIENCE_LABELS: Record<BroadcastAudience, string> = {
  all: 'All users',
  jobSeeker: 'Job seekers',
  employer: 'Employers',
  recruiter: 'Recruiters',
  hiringManager: 'Hiring managers',
  admin: 'Admins',
};

export const broadcastSchema = z.object({
  title: z.string().trim().min(1, 'Title is required.').max(120),
  body: z.string().trim().min(1, 'Message is required.').max(5000),
  audience: z.enum(broadcastAudiences).default('all'),
  email: z.boolean().default(true),
});

export type BroadcastInput = z.infer<typeof broadcastSchema>;

export type BroadcastRecipient = { id: string; email: string };

/** One in-app notification row per recipient. */
export function buildNotificationRows(
  recipients: BroadcastRecipient[],
  input: BroadcastInput,
) {
  return recipients.map((recipient) => ({
    userId: recipient.id,
    type: BROADCAST_NOTIFICATION_TYPE,
    title: input.title,
    body: input.body,
    href: BROADCAST_HREF,
  }));
}

/** One email outbox row per recipient (only called when email is enabled). */
export function buildOutboxRows(
  recipients: BroadcastRecipient[],
  input: BroadcastInput,
) {
  return recipients.map((recipient) => ({
    channel: 'email',
    template: ADMIN_BROADCAST_TEMPLATE,
    payload: {
      to: recipient.email,
      title: input.title,
      body: input.body,
      href: BROADCAST_HREF,
    },
  }));
}
