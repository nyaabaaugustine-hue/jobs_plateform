/**
 * Email Notification Service — Resend
 *
 * Free tier: 3,000 emails/month, 100 emails/day
 * Setup: https://resend.com → Create API key → Set RESEND_API_KEY
 *
 * All emails are sent server-side only. Never expose API key to client.
 */

import { Resend } from 'resend';
import { withRetry, withTimeout } from './resilience';
import { SITE_URL } from './site';

const RESEND_API_KEY = process.env.RESEND_API_KEY?.trim();
const EMAIL_FROM = process.env.EMAIL_FROM?.trim() || 'Chapel Hill Managers Ltd <onboarding@resend.dev>';

// Email is a promise the user was given (see FAULT_TOLERANCE_PLAN.md §3): the
// request gets a hard deadline and one transient retry; anything that still
// fails is re-delivered by the notification outbox drain.
const EMAIL_TIMEOUT_MS = 5_000;

const resend = RESEND_API_KEY ? new Resend(RESEND_API_KEY) : null;

export function isEmailConfigured(): boolean {
  return Boolean(RESEND_API_KEY && resend);
}

export interface EmailOptions {
  to: string;
  subject: string;
  html: string;
  text?: string;
  from?: string;
}

export async function sendEmail(options: EmailOptions): Promise<boolean> {
  if (!resend) {
    console.warn('[email] RESEND_API_KEY not configured — skipping email');
    return false;
  }

  try {
    const result = await withRetry(
      () =>
        withTimeout(
          () =>
            resend.emails.send({
              from: options.from || EMAIL_FROM,
              to: options.to,
              subject: options.subject,
              html: options.html,
              text: options.text,
            }),
          EMAIL_TIMEOUT_MS,
          'resend.emails.send',
        ),
      { attempts: 2, label: 'email-send' },
    );

    if (result.error) {
      console.error('[email] Failed to send:', result.error);
      return false;
    }

    return true;
  } catch (error) {
    console.error('[email] Error sending email:', error);
    return false;
  }
}

// ─── Email Templates ────────────────────────────────────────────────────────

const baseStyles = `
  body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; }
  .container { max-width: 600px; margin: 0 auto; padding: 20px; }
  .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 30px 20px; text-align: center; border-radius: 8px 8px 0 0; }
  .header h1 { margin: 0; font-size: 24px; font-weight: 600; }
  .content { background: #ffffff; padding: 30px 20px; border: 1px solid #e5e7eb; border-top: none; }
  .content h2 { color: #1f2937; font-size: 20px; margin-top: 0; }
  .content p { color: #4b5563; margin: 12px 0; }
  .button { display: inline-block; background: #667eea; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: 500; margin: 16px 0; }
  .button:hover { background: #5a67d8; }
  .footer { background: #f9fafb; padding: 20px; text-align: center; font-size: 12px; color: #6b7280; border-radius: 0 0 8px 8px; border: 1px solid #e5e7eb; border-top: none; }
  .badge { display: inline-block; background: #e0e7ff; color: #4338ca; padding: 4px 12px; border-radius: 9999px; font-size: 12px; font-weight: 500; }
  .divider { border-top: 1px solid #e5e7eb; margin: 20px 0; }
`;

function wrapTemplate(content: string): string {
  return `<!DOCTYPE html>
<html>
<head><style>${baseStyles}</style></head>
<body>
  <div class="container">
    <div class="header">
      <h1>Chapel Hill</h1>
    </div>
    <div class="content">
      ${content}
    </div>
    <div class="footer">
      <p>Chapel Hill Job Platform | <a href="https://chapel-hill-ltd.com">Visit our website</a></p>
      <p style="margin-top: 8px;">You received this email because you have an account on Chapel Hill.</p>
    </div>
  </div>
</body>
</html>`;
}

export async function sendApplicationReceivedEmail(options: {
  to: string;
  applicantName: string;
  jobTitle: string;
  companyName: string;
}): Promise<boolean> {
  const { to, applicantName, jobTitle, companyName } = options;

  const html = wrapTemplate(`
    <h2>Application Received! 🎉</h2>
    <p>Hi ${applicantName},</p>
    <p>Your application for <strong>${jobTitle}</strong> at <strong>${companyName}</strong> has been successfully submitted.</p>
    <p>Here's what happens next:</p>
    <ul>
      <li>The employer will review your application</li>
      <li>You'll receive updates as your application moves through the pipeline</li>
      <li>You can track your application status in your dashboard</li>
    </ul>
    <div class="divider"></div>
    <p style="font-size: 14px; color: #6b7280;">
      <strong>Tip:</strong> Make sure your profile is complete and your CV is up to date to improve your chances.
    </p>
    <a href="https://chapel-hill-ltd.com/dashboard/applications" class="button">View My Applications</a>
  `);

  return sendEmail({
    to,
    subject: `Application Received: ${jobTitle} at ${companyName}`,
    html,
    text: `Hi ${applicantName}, your application for ${jobTitle} at ${companyName} has been received. Track your status at https://chapel-hill-ltd.com/dashboard/applications`,
  });
}

export async function sendApplicationStatusEmail(options: {
  to: string;
  applicantName: string;
  jobTitle: string;
  companyName: string;
  newStatus: string;
  note?: string;
}): Promise<boolean> {
  const { to, applicantName, jobTitle, companyName, newStatus, note } = options;

  const statusMessages: Record<string, { emoji: string; message: string; color: string }> = {
    SCREENING: { emoji: '🔍', message: 'Your application is being reviewed', color: '#f59e0b' },
    SHORTLISTED: { emoji: '⭐', message: 'You have been shortlisted!', color: '#8b5cf6' },
    INTERVIEW: { emoji: '💬', message: 'Interview scheduled', color: '#8b5cf6' },
    OFFER: { emoji: '🎉', message: 'Congratulations! You have an offer', color: '#10b981' },
    HIRED: { emoji: '🏆', message: 'You have been hired!', color: '#10b981' },
    REJECTED: { emoji: '📋', message: 'Application update', color: '#6b7280' },
  };

  const status = statusMessages[newStatus] || { emoji: '📋', message: 'Application updated', color: '#6b7280' };

  const html = wrapTemplate(`
    <h2>${status.emoji} Application Update</h2>
    <p>Hi ${applicantName},</p>
    <p>Your application for <strong>${jobTitle}</strong> at <strong>${companyName}</strong> has been updated.</p>
    <div class="divider"></div>
    <p style="text-align: center;">
      <span class="badge" style="background: ${status.color}20; color: ${status.color};">${newStatus}</span>
    </p>
    <p style="text-align: center; font-size: 18px; font-weight: 600; color: ${status.color};">${status.message}</p>
    ${note ? `<div class="divider"></div><p><strong>Note from employer:</strong> ${note}</p>` : ''}
    <div class="divider"></div>
    <a href="https://chapel-hill-ltd.com/dashboard/applications" class="button">View Application Details</a>
  `);

  return sendEmail({
    to,
    subject: `Application Update: ${jobTitle} at ${companyName} — ${newStatus}`,
    html,
    text: `Hi ${applicantName}, your application for ${jobTitle} at ${companyName} has been updated to ${newStatus}. ${note ? `Note: ${note}` : ''} View details at https://chapel-hill-ltd.com/dashboard/applications`,
  });
}

export async function sendNewApplicationEmailToEmployer(options: {
  to: string;
  employerName: string;
  applicantName: string;
  applicantEmail: string;
  jobTitle: string;
  companyName: string;
  resumeName?: string;
  applicationId: string;
}): Promise<boolean> {
  const { to, employerName, applicantName, applicantEmail, jobTitle, companyName, resumeName, applicationId } = options;

  const html = wrapTemplate(`
    <h2>📥 New Application Received</h2>
    <p>Hi ${employerName},</p>
    <p>A new application has been submitted for <strong>${jobTitle}</strong> at <strong>${companyName}</strong>.</p>
    <div class="divider"></div>
    <h3>Applicant Details</h3>
    <p><strong>Name:</strong> ${applicantName}</p>
    <p><strong>Email:</strong> ${applicantEmail}</p>
    ${resumeName ? `<p><strong>CV:</strong> ${resumeName}</p>` : ''}
    <div class="divider"></div>
    <a href="https://chapel-hill-ltd.com/employer/applicants" class="button">Review Application</a>
    <p style="font-size: 12px; color: #6b7280; margin-top: 16px;">
      Application ID: ${applicationId}
    </p>
  `);

  return sendEmail({
    to,
    subject: `New Application: ${applicantName} for ${jobTitle}`,
    html,
    text: `New application from ${applicantName} (${applicantEmail}) for ${jobTitle} at ${companyName}. Review at https://chapel-hill-ltd.com/employer/applicants`,
  });
}

export async function sendMessageNotificationEmail(options: {
  to: string;
  senderName: string;
  senderRole: 'job seeker' | 'employer' | 'admin';
  messageBody: string;
  jobTitle?: string;
}): Promise<boolean> {
  const { to, senderName, senderRole, messageBody, jobTitle } = options;

  const roleLabel: Record<'job seeker' | 'employer' | 'admin', string> = {
    'job seeker': 'an employer',
    employer: 'an admin',
    admin: 'an admin',
  };

  const html = wrapTemplate(`
    <h2>New Message 💬</h2>
    <p>You have received a new message from ${senderName} ${roleLabel[senderRole]}."</p>
    <p>${messageBody}</p>
    ${jobTitle ? `<p><strong>Job:</strong> ${jobTitle}</p>` : ''}
    <div class="divider"></div>
    <p style="font-size: 14px; color: #6b7280;">
      View your <a href="https://chapel-hill-ltd.com/dashboard/messages" style="color: #667eea; text-decoration: underline;">messages</a> in your dashboard
    </p>
  `);

  return sendEmail({
    to,
    subject: `New message received${jobTitle ? ` about ${jobTitle}` : ''}`,
    html,
    text: `You have received a new message from ${senderName} ${roleLabel[senderRole]}. ${messageBody} ${jobTitle ? `Job: ${jobTitle}` : ''}`,
  });
}

export async function sendInquiryConfirmationEmail(options: {
  to: string;
  candidateName: string;
  jobTitle: string;
  companyName: string;
  channel: 'email' | 'whatsapp';
}): Promise<boolean> {
  const { to, candidateName, jobTitle, companyName, channel } = options;

  const channelName = channel === 'email' ? 'Email' : 'WhatsApp';

  const html = wrapTemplate(`
    <h2>Inquiry Sent! 📧</h2>
    <p>Hi ${candidateName},</p>
    <p>Your ${channelName.toLowerCase()} inquiry about <strong>${jobTitle}</strong> at <strong>${companyName}</strong> has been sent.</p>
    <p>The employer has received your message and will respond shortly.</p>
    <div class="divider"></div>
    <p style="font-size: 14px; color: #6b7280;">
      <strong>Tip:</strong> You can also apply directly for this role on Chapel Hill.
    </p>
    <a href="https://chapel-hill-ltd.com/jobs" class="button">Browse More Jobs</a>
  `);

  return sendEmail({
    to,
    subject: `Inquiry Sent: ${jobTitle} at ${companyName}`,
    html,
    text: `Hi ${candidateName}, your ${channelName} inquiry about ${jobTitle} at ${companyName} has been sent. Browse more jobs at https://chapel-hill-ltd.com/jobs`,
  });
}

/** Minimal HTML escape — broadcast copy is admin-authored but still interpolated. */
function escapeHtml(value: string): string {
  return String(value ?? '').replace(/[&<>"']/g, (char) => {
    switch (char) {
      case '&':
        return '&amp;';
      case '<':
        return '&lt;';
      case '>':
        return '&gt;';
      case '"':
        return '&quot;';
      default:
        return '&#39;';
    }
  });
}

/**
 * Admin broadcast email — the fan-out copy of an in-app notification.
 * One call per recipient (queued through the notification outbox like every
 * other template, so failures retry instead of silently dropping).
 */
export async function sendAdminBroadcastEmail(options: {
  to: string;
  title: string;
  body: string;
  /** App path the CTA points at (e.g. /dashboard/notifications). */
  href: string;
}): Promise<boolean> {
  const { to, title, body, href } = options;
  const url = `${SITE_URL}${href.startsWith('/') ? '' : '/'}${href}`;

  const html = wrapTemplate(`
    <h2>${escapeHtml(title)}</h2>
    <p style="white-space: pre-line;">${escapeHtml(body)}</p>
    <div class="divider"></div>
    <a href="${escapeHtml(url)}" class="button">Open Notifications</a>
  `);

  return sendEmail({
    to,
    subject: title.slice(0, 200),
    html,
    text: `${title}\n\n${body}\n\nOpen your notifications: ${url}`,
  });
}