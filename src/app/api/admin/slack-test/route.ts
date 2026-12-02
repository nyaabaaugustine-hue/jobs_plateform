import { NextResponse } from 'next/server';
import { sendSlackAlert, isSlackConfigured } from '@/lib/slack';
import { requireAdmin } from '@/lib/authz';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: Request) {
  try {
    await requireAdmin(request);

    if (!isSlackConfigured()) {
      return NextResponse.json(
        { error: 'Slack is not configured. Set SLACK_WEBHOOK_URL in .env.local' },
        { status: 400 },
      );
    }

    const success = await sendSlackAlert({
      severity: 'INFO',
      title: 'Test Alert',
      description: 'This is a test alert from Chapel Hill Job Platform. If you see this, Slack integration is working!',
      details: {
        'Test Time': new Date().toISOString(),
        'Environment': process.env.NODE_ENV || 'development',
      },
    });

    if (!success) {
      return NextResponse.json({ error: 'Failed to send Slack message' }, { status: 500 });
    }

    return NextResponse.json({ ok: true, message: 'Test alert sent successfully' });
  } catch (error) {
    console.error('[slack-test] Error:', error);
    return NextResponse.json({ error: 'Failed to send test alert' }, { status: 500 });
  }
}
