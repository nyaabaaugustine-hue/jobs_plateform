/**
 * Slack Notification Service — Free Tier
 *
 * Uses Slack Incoming Webhooks for sending messages.
 * No app installation required. Free for reasonable use.
 *
 * Setup:
 * 1. Create app at https://api.slack.com/apps
 * 2. Enable Incoming Webhooks
 * 3. Add webhook to workspace → copy URL
 * 4. Set SLACK_WEBHOOK_URL in .env.local
 */

import { fetchWithTimeout } from './resilience';

const SLACK_WEBHOOK_URL = process.env.SLACK_WEBHOOK_URL?.trim();
const SLACK_CHANNEL_ALERTS = process.env.SLACK_CHANNEL_ALERTS?.trim() || '#alerts';

// Slack is a nice-to-have signal (fail-open per §3 of FAULT_TOLERANCE_PLAN.md):
// one bounded attempt plus a single retry, never a hung request.
const SLACK_TIMEOUT_MS = 3_000;
const SLACK_RETRIES = 1;

export type SlackSeverity = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW' | 'INFO';

const SEVERITY_EMOJI: Record<SlackSeverity, string> = {
  CRITICAL: '🔴',
  HIGH: '🟠',
  MEDIUM: '🟡',
  LOW: '🟢',
  INFO: 'ℹ️',
};

const SEVERITY_COLOR: Record<SlackSeverity, string> = {
  CRITICAL: '#e01e5a',
  HIGH: '#ecb22e',
  MEDIUM: '#f2c744',
  LOW: '#2eb67d',
  INFO: '#36c5f0',
};

export interface SlackMessage {
  text: string;
  blocks?: SlackBlock[];
  channel?: string;
  username?: string;
  icon_emoji?: string;
}

export interface SlackBlock {
  type: 'section' | 'divider' | 'context' | 'header' | 'actions';
  text?: { type: 'mrkdwn' | 'plain_text'; text: string };
  fields?: { type: 'mrkdwn' | 'plain_text'; text: string }[];
  elements?: { type: string; text: string; url?: string; action_id?: string }[];
  accessory?: { type: string; text: string; url?: string; action_id?: string };
}

/**
 * Check if Slack is configured.
 */
export function isSlackConfigured(): boolean {
  return Boolean(SLACK_WEBHOOK_URL);
}

/**
 * Send a message to Slack via Incoming Webhook.
 * Returns true if successful, false otherwise.
 */
export async function sendSlackMessage(message: SlackMessage): Promise<boolean> {
  if (!SLACK_WEBHOOK_URL) {
    console.warn('[slack] SLACK_WEBHOOK_URL not configured — skipping message');
    return false;
  }

  try {
    const payload = {
      text: message.text,
      blocks: message.blocks,
      channel: message.channel || SLACK_CHANNEL_ALERTS,
      username: message.username || 'Chapel Hill Alerts',
      icon_emoji: message.icon_emoji || ':bell:',
    };

    const response = await fetchWithTimeout(
      SLACK_WEBHOOK_URL,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      },
      { timeoutMs: SLACK_TIMEOUT_MS, retries: SLACK_RETRIES, label: 'slack-webhook' },
    );

    if (!response.ok) {
      console.error('[slack] Failed to send message:', response.status, response.statusText);
      return false;
    }

    return true;
  } catch (error) {
    console.error('[slack] Error sending message:', error);
    return false;
  }
}

/**
 * Send a formatted alert to Slack.
 */
export async function sendSlackAlert(options: {
  severity: SlackSeverity;
  title: string;
  description: string;
  environment?: string;
  service?: string;
  incidentId?: string;
  details?: Record<string, string>;
  dashboardUrl?: string;
}): Promise<boolean> {
  const {
    severity,
    title,
    description,
    environment = process.env.NODE_ENV || 'development',
    service = 'Chapel Hill',
    incidentId = `INC-${Date.now()}`,
    details,
    dashboardUrl,
  } = options;

  const emoji = SEVERITY_EMOJI[severity];
  const color = SEVERITY_COLOR[severity];

  const blocks: SlackBlock[] = [
    {
      type: 'header',
      text: {
        type: 'plain_text',
        text: `${emoji} ${severity}: ${title}`,
      },
    },
    {
      type: 'section',
      text: {
        type: 'mrkdwn',
        text: description,
      },
    },
    {
      type: 'section',
      fields: [
        { type: 'mrkdwn', text: `*Environment:*\n${environment}` },
        { type: 'mrkdwn', text: `*Service:*\n${service}` },
        { type: 'mrkdwn', text: `*Incident ID:*\n${incidentId}` },
        { type: 'mrkdwn', text: `*Detected:*\n${new Date().toISOString()}` },
      ],
    },
  ];

  if (details) {
    const detailFields = Object.entries(details).map(([key, value]) => ({
      type: 'mrkdwn' as const,
      text: `*${key}:*\n${value}`,
    }));
    blocks.push({
      type: 'section',
      fields: detailFields,
    });
  }

  if (dashboardUrl) {
    blocks.push({
      type: 'section',
      text: {
        type: 'mrkdwn',
        text: `*Dashboard:* <${dashboardUrl}|Open Dashboard>`,
      },
    });
  }

  blocks.push({
    type: 'context',
    elements: [
      { type: 'mrkdwn', text: `Chapel Hill Job Platform | ${new Date().toLocaleString()}` },
    ],
  });

  return sendSlackMessage({
    text: `${emoji} ${severity}: ${title}`,
    blocks,
    channel: SLACK_CHANNEL_ALERTS,
  });
}

/**
 * Send an application lifecycle event to Slack.
 */
export async function sendSlackApplicationEvent(options: {
  event: 'submitted' | 'status_change' | 'hired' | 'rejected' | 'offer';
  applicantName: string;
  jobTitle: string;
  companyName: string;
  applicationId?: string;
  status?: string;
  resumeName?: string;
  recruiterName?: string;
}): Promise<boolean> {
  const {
    event,
    applicantName,
    jobTitle,
    companyName,
    applicationId,
    status,
    resumeName,
    recruiterName,
  } = options;

  const eventEmoji: Record<string, string> = {
    submitted: '📝',
    status_change: '🔄',
    hired: '🏆',
    rejected: '❌',
    offer: '🎉',
  };

  const eventTitle: Record<string, string> = {
    submitted: 'New Application',
    status_change: 'Status Changed',
    hired: 'Candidate Hired',
    rejected: 'Application Rejected',
    offer: 'Offer Extended',
  };

  const emoji = eventEmoji[event] || '📋';
  const title = eventTitle[event] || 'Application Event';

  const blocks: SlackBlock[] = [
    {
      type: 'header',
      text: {
        type: 'plain_text',
        text: `${emoji} ${title}`,
      },
    },
    {
      type: 'section',
      fields: [
        { type: 'mrkdwn', text: `*Applicant:*\n${applicantName}` },
        { type: 'mrkdwn', text: `*Job:*\n${jobTitle}` },
        { type: 'mrkdwn', text: `*Company:*\n${companyName}` },
      ],
    },
  ];

  if (resumeName) {
    blocks.push({
      type: 'section',
      text: {
        type: 'mrkdwn',
        text: `*CV:* ${resumeName}`,
      },
    });
  }

  if (status) {
    blocks.push({
      type: 'section',
      text: {
        type: 'mrkdwn',
        text: `*Status:* ${status}`,
      },
    });
  }

  if (recruiterName) {
    blocks.push({
      type: 'context',
      elements: [
        { type: 'mrkdwn', text: `Updated by ${recruiterName}` },
      ],
    });
  }

  if (applicationId) {
    blocks.push({
      type: 'context',
      elements: [
        { type: 'mrkdwn', text: `Application ID: ${applicationId}` },
      ],
    });
  }

  return sendSlackMessage({
    text: `${emoji} ${title}: ${applicantName} → ${jobTitle} at ${companyName}`,
    blocks,
    channel: process.env.SLACK_CHANNEL_APPLICATIONS || '#applications',
  });
}

/**
 * Send an inquiry notification to Slack.
 */
export async function sendSlackInquiry(options: {
  channel: 'email' | 'whatsapp';
  candidateName: string;
  jobTitle: string;
  companyName: string;
  note?: string;
}): Promise<boolean> {
  const { channel, candidateName, jobTitle, companyName, note } = options;

  const channelEmoji = channel === 'email' ? '📧' : '💬';
  const channelName = channel === 'email' ? 'Email' : 'WhatsApp';

  const blocks: SlackBlock[] = [
    {
      type: 'header',
      text: {
        type: 'plain_text',
        text: `${channelEmoji} New ${channelName} Inquiry`,
      },
    },
    {
      type: 'section',
      fields: [
        { type: 'mrkdwn', text: `*Candidate:*\n${candidateName}` },
        { type: 'mrkdwn', text: `*Job:*\n${jobTitle}` },
        { type: 'mrkdwn', text: `*Company:*\n${companyName}` },
        { type: 'mrkdwn', text: `*Channel:*\n${channelName}` },
      ],
    },
  ];

  if (note) {
    blocks.push({
      type: 'section',
      text: {
        type: 'mrkdwn',
        text: `*Note:*\n${note}`,
      },
    });
  }

  blocks.push({
    type: 'context',
    elements: [
      { type: 'mrkdwn', text: `Chapel Hill Job Platform | ${new Date().toLocaleString()}` },
    ],
  });

  return sendSlackMessage({
    text: `${channelEmoji} New ${channelName} inquiry from ${candidateName} for ${jobTitle} at ${companyName}`,
    blocks,
    channel: process.env.SLACK_CHANNEL_INQUIRIES || '#inquiries',
  });
}

/**
 * Send a job posted notification to Slack.
 */
export async function sendSlackJobPosted(options: {
  title: string;
  companyName: string;
  location?: string;
  type?: string;
  experienceLevel?: string;
  salaryRange?: string;
  Urgent?: boolean;
  environment?: string;
  service?: string;
}): Promise<boolean> {
  const {
    title,
    companyName,
    location,
    type,
    experienceLevel,
    salaryRange,
    Urgent,
    environment = process.env.NODE_ENV || 'development',
    service = 'Chapel Hill',
  } = options;

  const emoji = '📌';
  const titleText = 'New Job Posted';

  const blocks: SlackBlock[] = [
    {
      type: 'header',
      text: {
        type: 'plain_text',
        text: `${emoji} ${titleText}`,
      },
    },
    {
      type: 'section',
      fields: [
        { type: 'mrkdwn', text: `*Title:*\n${title}` },
        { type: 'mrkdwn', text: `*Company:*\n${companyName}` },
      ],
    },
  ];

  if (location) {
    blocks.push({
      type: 'section',
      text: {
        type: 'mrkdwn',
        text: `*Location:* ${location}`,
      },
    });
  }

  if (type) {
    blocks.push({
      type: 'section',
      text: {
        type: 'mrkdwn',
        text: `*Type:* ${type}`,
      },
    });
  }

  if (experienceLevel) {
    blocks.push({
      type: 'section',
      text: {
        type: 'mrkdwn',
        text: `*Level:* ${experienceLevel}`,
      },
    });
  }

  if (salaryRange) {
    blocks.push({
      type: 'section',
      text: {
        type: 'mrkdwn',
        text: `*Salary:* ${salaryRange}`,
      },
    });
  }

  if (Urgent) {
    blocks.push({
      type: 'section',
      text: {
        type: 'mrkdwn',
        text: `*🚨 Urgent*`,
      },
    });
  }

  blocks.push({
    type: 'context',
    elements: [
      { type: 'mrkdwn', text: `Chapel Hill Job Platform | ${new Date().toLocaleString()}` },
    ],
  });

  return sendSlackMessage({
    text: `${emoji} ${titleText}: ${title} at ${companyName}`,
    blocks,
    channel: process.env.SLACK_CHANNEL_ALERTS || '#alerts',
  });
}

/**
 * Send a deployment notification to Slack.
 */
export async function sendSlackDeployment(options: {
  status: 'success' | 'failure';
  version?: string;
  environment?: string;
  error?: string;
}): Promise<boolean> {
  const { status, version, environment = 'production', error } = options;

  const emoji = status === 'success' ? '🚀' : '💥';
  const title = status === 'success' ? 'Deployment Successful' : 'Deployment Failed';

  const blocks: SlackBlock[] = [
    {
      type: 'header',
      text: {
        type: 'plain_text',
        text: `${emoji} ${title}`,
      },
    },
    {
      type: 'section',
      fields: [
        { type: 'mrkdwn', text: `*Environment:*\n${environment}` },
        { type: 'mrkdwn', text: `*Version:*\n${version || 'latest'}` },
        { type: 'mrkdwn', text: `*Status:*\n${status}` },
        { type: 'mrkdwn', text: `*Time:*\n${new Date().toISOString()}` },
      ],
    },
  ];

  if (error) {
    blocks.push({
      type: 'section',
      text: {
        type: 'mrkdwn',
        text: `*Error:*\n\`\`\`${error.slice(0, 500)}\`\`\``,
      },
    });
  }

  return sendSlackMessage({
    text: `${emoji} ${title} — ${environment}`,
    blocks,
    channel: process.env.SLACK_CHANNEL_DEPLOYMENTS || '#deployments',
  });
}