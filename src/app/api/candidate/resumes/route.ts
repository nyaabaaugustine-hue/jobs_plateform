import { and, eq, sql } from 'drizzle-orm';
import { NextResponse } from 'next/server';
import { z } from 'zod';

import { applications, candidateResumes, db, ensureDb } from '@/db';
import {
  authErrorResponse,
  ownsStorageKey,
  requireCapability,
} from '@/lib/authz';
import { isUuid } from '@/lib/ids';
import { getStorage } from '@/lib/neon-storage';
import { clientIp, rateLimit, tooManyRequests } from '@/lib/rate-limit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const createSchema = z.object({
  key: z.string().min(1),
  name: z.string().trim().min(1).max(180),
  contentType: z.string().max(120).optional(),
  size: z.number().int().nonnegative().optional(),
  isDefault: z.boolean().optional(),
});

const patchSchema = z.object({
  id: z.string().uuid(),
  name: z.string().trim().min(1).max(180).optional(),
  isDefault: z.boolean().optional(),
  key: z.string().min(1).optional(),
  contentType: z.string().max(120).optional(),
  size: z.number().int().nonnegative().optional(),
});

const deleteSchema = z.object({ id: z.string().uuid() });

function bad(error: unknown) {
  const { status, body } = authErrorResponse(error);
  if (status !== 500) return NextResponse.json(body, { status });
  console.error('[api/candidate/resumes] failed:', error);
  return NextResponse.json({ error: 'Could not update your CV library.' }, { status: 500 });
}

async function shapeResume(row: typeof candidateResumes.$inferSelect) {
  const url = await getStorage().url(row.storageKey, { expiresIn: 3600 });
  return {
    id: row.id,
    name: row.name,
    key: row.storageKey,
    contentType: row.contentType ?? '',
    size: row.size ?? 0,
    isDefault: row.isDefault,
    uploadedAt: row.createdAt.toISOString(),
    url,
  };
}

export async function GET(request: Request) {
  try {
    const context = await requireCapability(request, 'storage:write');
    await ensureDb();
    const rows = await db
      .select()
      .from(candidateResumes)
      .where(eq(candidateResumes.userId, context.user.id))
      .orderBy(candidateResumes.createdAt);
    const resumes = await Promise.all(rows.map(shapeResume));
    return NextResponse.json({ resumes });
  } catch (error) {
    return bad(error);
  }
}

export async function POST(request: Request) {
  const limit = await rateLimit({
    key: `storage:resume:${clientIp(request)}`,
    limit: 60,
    windowMs: 60_000,
  });
  if (!limit.success) return tooManyRequests(limit);

  try {
    const context = await requireCapability(request, 'storage:write');
    const body = await request.json().catch(() => null);
    const parsed = createSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Check the CV details and try again.' }, { status: 400 });
    }
    if (!ownsStorageKey(context, parsed.data.key)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }
    await ensureDb();
    if (!(await getStorage().exists(parsed.data.key))) {
      return NextResponse.json({ error: 'Uploaded file was not found.' }, { status: 404 });
    }

    const created = await db.transaction(async (tx) => {
      const [{ count }] = await tx
        .select({ count: sqlCount() })
        .from(candidateResumes)
        .where(eq(candidateResumes.userId, context.user.id));
      const makeDefault = parsed.data.isDefault || Number(count) === 0;
      if (makeDefault) {
        await tx
          .update(candidateResumes)
          .set({ isDefault: false, updatedAt: new Date() })
          .where(eq(candidateResumes.userId, context.user.id));
      }
      const [row] = await tx
        .insert(candidateResumes)
        .values({
          userId: context.user.id,
          name: parsed.data.name,
          storageKey: parsed.data.key,
          contentType: parsed.data.contentType,
          size: parsed.data.size,
          isDefault: makeDefault,
        })
        .returning();
      return row;
    });

    return NextResponse.json({ resume: await shapeResume(created) }, { status: 201 });
  } catch (error) {
    return bad(error);
  }
}

export async function PATCH(request: Request) {
  try {
    const context = await requireCapability(request, 'storage:write');
    const body = await request.json().catch(() => null);
    const parsed = patchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Check the CV details and try again.' }, { status: 400 });
    }
    await ensureDb();
    const [existing] = await db
      .select()
      .from(candidateResumes)
      .where(and(
        eq(candidateResumes.id, parsed.data.id),
        eq(candidateResumes.userId, context.user.id),
      ))
      .limit(1);
    if (!existing) return NextResponse.json({ error: 'CV not found.' }, { status: 404 });

    if (parsed.data.key && parsed.data.key !== existing.storageKey) {
      if (!ownsStorageKey(context, parsed.data.key)) {
        return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
      }
      if (!(await getStorage().exists(parsed.data.key))) {
        return NextResponse.json({ error: 'Uploaded file was not found.' }, { status: 404 });
      }
    }

    const updated = await db.transaction(async (tx) => {
      if (parsed.data.isDefault) {
        await tx
          .update(candidateResumes)
          .set({ isDefault: false, updatedAt: new Date() })
          .where(eq(candidateResumes.userId, context.user.id));
      }
      const [row] = await tx
        .update(candidateResumes)
        .set({
          ...(parsed.data.name ? { name: parsed.data.name } : {}),
          ...(parsed.data.isDefault !== undefined ? { isDefault: parsed.data.isDefault } : {}),
          ...(parsed.data.key ? { storageKey: parsed.data.key } : {}),
          ...(parsed.data.contentType ? { contentType: parsed.data.contentType } : {}),
          ...(parsed.data.size !== undefined ? { size: parsed.data.size } : {}),
          updatedAt: new Date(),
        })
        .where(and(
          eq(candidateResumes.id, existing.id),
          eq(candidateResumes.userId, context.user.id),
        ))
        .returning();
      return row;
    });

    if (parsed.data.key && parsed.data.key !== existing.storageKey) {
      // An application keeps its own point-in-time resumeKey. If this CV was
      // submitted before, keep the old object so that historical application
      // remains openable; otherwise remove the replaced file.
      const [reference] = await db
        .select({ id: applications.id })
        .from(applications)
        .where(eq(applications.resumeKey, existing.storageKey))
        .limit(1);
      if (!reference) {
        await getStorage().delete(existing.storageKey).catch(() => undefined);
      }
    }

    return NextResponse.json({ resume: await shapeResume(updated) });
  } catch (error) {
    return bad(error);
  }
}

export async function DELETE(request: Request) {
  try {
    const context = await requireCapability(request, 'storage:write');
    const raw = await request.json().catch(() => null);
    const parsed = deleteSchema.safeParse(raw ?? { id: new URL(request.url).searchParams.get('id') });
    if (!parsed.success) {
      return NextResponse.json({ error: 'A valid CV id is required.' }, { status: 400 });
    }
    if (!isUuid(parsed.data.id)) {
      return NextResponse.json({ error: 'A valid CV id is required.' }, { status: 400 });
    }
    await ensureDb();
    const [existing] = await db
      .select()
      .from(candidateResumes)
      .where(and(
        eq(candidateResumes.id, parsed.data.id),
        eq(candidateResumes.userId, context.user.id),
      ))
      .limit(1);
    if (!existing) return NextResponse.json({ error: 'CV not found.' }, { status: 404 });

    const [reference] = await db
      .select({ id: applications.id })
      .from(applications)
      .where(eq(applications.resumeKey, existing.storageKey))
      .limit(1);
    if (reference) {
      return NextResponse.json(
        { error: 'This CV is attached to an application and cannot be deleted.' },
        { status: 409 },
      );
    }

    await db.transaction(async (tx) => {
      await tx.delete(candidateResumes).where(eq(candidateResumes.id, existing.id));
      if (existing.isDefault) {
        const [next] = await tx
          .select()
          .from(candidateResumes)
          .where(eq(candidateResumes.userId, context.user.id))
          .orderBy(candidateResumes.createdAt)
          .limit(1);
        if (next) {
          await tx
            .update(candidateResumes)
            .set({ isDefault: true, updatedAt: new Date() })
            .where(eq(candidateResumes.id, next.id));
        }
      }
    });

    await getStorage().delete(existing.storageKey).catch(() => undefined);
    return NextResponse.json({ ok: true });
  } catch (error) {
    return bad(error);
  }
}

function sqlCount() {
  return sql<number>`count(*)::int`;
}
