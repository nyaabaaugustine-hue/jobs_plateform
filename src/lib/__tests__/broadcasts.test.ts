/**
 * Pure-helper tests for the admin broadcast fan-out: schema validation and
 * the row builders that feed the transactional insert. No I/O here — the
 * route-level behaviour is covered in src/app/api/__tests__/broadcasts.test.ts.
 */
import { describe, expect, it } from 'vitest';
import {
  ADMIN_BROADCAST_TEMPLATE,
  AUDIENCE_LABELS,
  BROADCAST_HREF,
  BROADCAST_NOTIFICATION_TYPE,
  broadcastAudiences,
  broadcastSchema,
  buildNotificationRows,
  buildOutboxRows,
} from '@/lib/broadcasts';

const baseInput = {
  title: 'Scheduled maintenance',
  body: 'We will be offline this Saturday from 02:00 UTC.',
  audience: 'all' as const,
  email: true,
};

describe('broadcastSchema', () => {
  it('accepts a valid broadcast and applies defaults', () => {
    const parsed = broadcastSchema.parse({ title: 'Hi', body: 'There' });
    expect(parsed.audience).toBe('all');
    expect(parsed.email).toBe(true);
  });

  it('trims input and rejects empty fields', () => {
    expect(broadcastSchema.safeParse({ title: '   ', body: 'x' }).success).toBe(false);
    expect(broadcastSchema.safeParse({ title: 'x', body: '   ' }).success).toBe(false);
  });

  it('enforces the length caps', () => {
    expect(broadcastSchema.safeParse({ title: 'x'.repeat(121), body: 'y' }).success).toBe(false);
    expect(broadcastSchema.safeParse({ title: 'x', body: 'y'.repeat(5001) }).success).toBe(false);
  });

  it('rejects unknown audiences', () => {
    const parsed = broadcastSchema.safeParse({ title: 'x', body: 'y', audience: 'everyone' });
    expect(parsed.success).toBe(false);
  });

  it('exposes labels for every audience', () => {
    for (const audience of broadcastAudiences) {
      expect(AUDIENCE_LABELS[audience]).toBeTruthy();
    }
  });
});

describe('buildNotificationRows', () => {
  it('maps every recipient onto one in-app row pointing at the inbox', () => {
    const rows = buildNotificationRows(
      [
        { id: 'u1', email: 'a@example.com' },
        { id: 'u2', email: 'b@example.com' },
      ],
      baseInput,
    );
    expect(rows).toHaveLength(2);
    expect(rows[0]).toEqual({
      userId: 'u1',
      type: BROADCAST_NOTIFICATION_TYPE,
      title: baseInput.title,
      body: baseInput.body,
      href: BROADCAST_HREF,
    });
    expect(rows[1].userId).toBe('u2');
  });
});

describe('buildOutboxRows', () => {
  it('queues one email per recipient on the admin.broadcast template', () => {
    const rows = buildOutboxRows([{ id: 'u1', email: 'a@example.com' }], baseInput);
    expect(rows).toHaveLength(1);
    expect(rows[0].channel).toBe('email');
    expect(rows[0].template).toBe(ADMIN_BROADCAST_TEMPLATE);
    expect(rows[0].template).toBe('admin.broadcast');
    expect(rows[0].payload).toMatchObject({
      to: 'a@example.com',
      title: baseInput.title,
      body: baseInput.body,
      href: BROADCAST_HREF,
    });
  });
});
