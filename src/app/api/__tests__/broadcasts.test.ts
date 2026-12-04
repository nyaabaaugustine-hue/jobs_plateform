/**
 * Route-level integration test for the admin broadcast workflow.
 *
 * Exercises the REAL handlers (zod validation, audience resolution, the
 * transactional fan-out, the per-user inbox read/mark-read API) against the
 * configured database. Only the JWT layer (`@/lib/authz`) is mocked — that
 * part is Neon Auth's job, verified once per request elsewhere.
 *
 * Skipped automatically when DATABASE_URL is absent (secret-less CI).
 * Emails are forced off (`email: false`) so a machine with RESEND_API_KEY
 * set can never mail real users from a test run.
 */
import 'dotenv/config';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

const hasDb = Boolean(process.env.DATABASE_URL);

const mocks = vi.hoisted(() => ({
  adminId: '',
  userId: '',
}));

vi.mock('@/lib/authz', () => {
  const makeContext = (id: string) => ({
    identity: { uid: id },
    user: { id, email: 'test@example.com', name: 'Test', role: 'admin' },
    role: 'admin' as const,
    isAdmin: true,
    capabilities: new Set<string>(),
  });
  return {
    requireAdmin: vi.fn(async () => makeContext(mocks.adminId)),
    requireAuth: vi.fn(async () => makeContext(mocks.userId)),
    authErrorResponse: (error: unknown) => ({
      status: (error as { status?: number })?.status ?? 500,
      body: { error: error instanceof Error ? error.message : 'Unexpected error' },
    }),
  };
});

type AdminRoute = typeof import('@/app/api/admin/broadcasts/route');
type NotificationsRoute = typeof import('@/app/api/notifications/route');
type Db = typeof import('@/db');

const MARKER = `broadcast-it-${Date.now()}`;
const TITLE = `Integration test: ${MARKER}`;

describe.runIf(hasDb)('broadcast routes (integration)', () => {
  let adminRoute: AdminRoute;
  let notifRoute: NotificationsRoute;
  let dbMod: Db;
  let adminId = '';
  let recipientId = '';
  let otherRecipientId = '';
  let broadcastId = '';
  let notificationId = '';
  let expectedRecipients = 0;

  const post = (route: { POST: (r: Request) => Promise<Response> }, body: unknown) =>
    route.POST(
      new Request('http://localhost:9002/api/test', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      }),
    );

  const get = (route: { GET: (r: Request) => Promise<Response> }, url: string) =>
    route.GET(new Request(url));

  beforeAll(async () => {
    dbMod = await import('@/db');
    adminRoute = await import('@/app/api/admin/broadcasts/route');
    notifRoute = await import('@/app/api/notifications/route');

    const { users, db } = dbMod;

    const [admin] = await db
      .insert(users)
      .values({
        email: `${MARKER}-admin@example.com`,
        name: 'Broadcast IT Admin',
        role: 'admin',
      })
      .returning();
    adminId = admin.id;
    mocks.adminId = adminId;

    const [recipient] = await db
      .insert(users)
      .values({
        email: `${MARKER}-recipient@example.com`,
        name: 'Broadcast IT Recipient',
        role: 'hiringManager',
      })
      .returning();
    recipientId = recipient.id;
    mocks.userId = recipientId;

    // A second pre-existing hiringManager proves multi-recipient fan-out
    // without ever touching the 'all' audience (which would notify everyone).
    const [other] = await db
      .insert(users)
      .values({
        email: `${MARKER}-other@example.com`,
        name: 'Broadcast IT Other',
        role: 'hiringManager',
      })
      .returning();
    otherRecipientId = other.id;

    const { count, eq } = await import('drizzle-orm');
    const [row] = await db
      .select({ n: count() })
      .from(users)
      .where(eq(users.role, 'hiringManager'));
    expectedRecipients = row.n;
  }, 60_000);

  afterAll(async () => {
    if (!dbMod) return;
    const { broadcasts, notifications, users } = dbMod;
    const { eq, and } = await import('drizzle-orm');
    // Remove exactly what this run created — including the row the broadcast
    // fan-out wrote for the pre-existing hiringManager user.
    await dbMod.db
      .delete(notifications)
      .where(and(eq(notifications.type, 'admin_broadcast'), eq(notifications.title, TITLE)));
    await dbMod.db.delete(broadcasts).where(eq(broadcasts.title, TITLE));
    for (const id of [adminId, recipientId, otherRecipientId]) {
      if (id) await dbMod.db.delete(users).where(eq(users.id, id));
    }
  }, 60_000);

  it(
    'POST fans out one in-app notification per recipient inside the history row',
    async () => {
      const response = await post(adminRoute, {
        title: TITLE,
        body: 'This message exists only to verify the fan-out.',
        audience: 'hiringManager',
        email: false,
      });
      expect(response.status).toBe(201);
      const payload = await response.json();

      expect(payload.recipients).toBe(expectedRecipients);
      expect(payload.recipients).toBeGreaterThanOrEqual(3); // both test users + pre-existing
      expect(payload.emailQueued).toBe(0); // email: false → no outbox rows at all
      expect(payload.item.audience).toBe('hiringManager');
      expect(payload.item.recipientCount).toBe(expectedRecipients);
      broadcastId = payload.item.id;

      const { notifications } = dbMod;
      const { eq, and } = await import('drizzle-orm');
      const rows = await dbMod.db
        .select()
        .from(notifications)
        .where(and(eq(notifications.type, 'admin_broadcast'), eq(notifications.title, TITLE)));
      expect(rows).toHaveLength(expectedRecipients);
      expect(rows.every((row) => row.href === '/dashboard/notifications')).toBe(true);
      expect(rows.some((row) => row.userId === recipientId)).toBe(true);
      expect(rows.some((row) => row.userId === otherRecipientId)).toBe(true);
    },
    60_000,
  );

  it(
    'GET returns the broadcast history newest-first',
    async () => {
      const response = await get(
        adminRoute,
        'http://localhost:9002/api/admin/broadcasts?limit=50',
      );
      expect(response.status).toBe(200);
      const payload = await response.json();
      const found = payload.items.find((item: { id: string }) => item.id === broadcastId);
      expect(found).toBeTruthy();
      expect(found.title).toBe(TITLE);
      expect(payload.total).toBeGreaterThanOrEqual(1);
    },
    60_000,
  );

  it(
    'POST validates the payload and rejects empty broadcasts',
    async () => {
      const response = await post(adminRoute, { title: '   ', body: '', audience: 'all' });
      expect(response.status).toBe(400);
      const payload = await response.json();
      expect(payload.error).toBeTruthy();
    },
    60_000,
  );

  it(
    'inbox GET lists the recipient rows with an unread count',
    async () => {
      const response = await get(
        notifRoute,
        'http://localhost:9002/api/notifications?limit=50',
      );
      expect(response.status).toBe(200);
      const payload = await response.json();
      expect(payload.unread).toBeGreaterThanOrEqual(1);
      const row = payload.items.find((item: { title: string }) => item.title === TITLE);
      expect(row).toBeTruthy();
      expect(row.href).toBe('/dashboard/notifications');
      expect(row.readAt).toBeNull();
      notificationId = row.id;
    },
    60_000,
  );

  it(
    'PATCH marks rows read for the caller only',
    async () => {
      const mark = await notifRoute.PATCH(
        new Request('http://localhost:9002/api/notifications', {
          method: 'PATCH',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ ids: [notificationId] }),
        }),
      );
      expect(mark.status).toBe(200);
      expect((await mark.json()).updated).toBe(1);

      const after = await get(
        notifRoute,
        'http://localhost:9002/api/notifications?limit=50',
      );
      const payload = await after.json();
      const row = payload.items.find((item: { id: string }) => item.id === notificationId);
      expect(row.readAt).toBeTruthy();
      expect(payload.unread).toBe(0);
    },
    60_000,
  );

  it(
    'PATCH rejects a body with no ids and no all flag',
    async () => {
      const response = await notifRoute.PATCH(
        new Request('http://localhost:9002/api/notifications', {
          method: 'PATCH',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({}),
        }),
      );
      expect(response.status).toBe(400);
    },
    60_000,
  );
});
