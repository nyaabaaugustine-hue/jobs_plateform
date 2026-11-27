import { randomUUID } from 'node:crypto';
import { NextResponse } from 'next/server';
import { getStorage, safeObjectKey } from '@/lib/neon-storage';
import {
  authErrorResponse,
  ownsStorageKey,
  requireCapability,
  storagePrefixFor,
} from '@/lib/authz';
import { rateLimit, tooManyRequests } from '@/lib/rate-limit';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** 10 MB ceiling for direct uploads through this route. */
const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

/**
 * Upload a file to the branch's Neon Object Storage bucket.
 *
 * Auth rule: a verified Neon Auth user with `storage:write`. Objects are namespaced
 * per account (`u/<userId>/...`) so one user can never read or delete another's
 * files, even with a guessed key.
 */
export async function POST(request: Request) {
  let context;
  try {
    context = await requireCapability(request, 'storage:write');
  } catch (error) {
    const { status, body } = authErrorResponse(error);
    return NextResponse.json({ ok: false, ...body }, { status });
  }

  const limitResult = await rateLimit({
    key: `storage:upload:${context.user.id}`,
    limit: 20,
    windowMs: 60_000,
  });
  if (!limitResult.success) return tooManyRequests(limitResult);

  try {
    const form = await request.formData();
    const file = form.get('file');

    if (!(file instanceof File)) {
      return NextResponse.json(
        { ok: false, error: 'A `file` field is required.' },
        { status: 400 },
      );
    }

    if (file.size > MAX_UPLOAD_BYTES) {
      return NextResponse.json(
        { ok: false, error: 'Files must be 10 MB or smaller.' },
        { status: 413 },
      );
    }

    const requestedName = String(form.get('key') ?? file.name ?? 'file');
    const key = `${storagePrefixFor(context)}${randomUUID()}-${safeObjectKey(requestedName)}`;
    const bytes = new Uint8Array(await file.arrayBuffer());
    const files = getStorage();

    const stored = await files.upload(key, bytes, {
      contentType: file.type || 'application/octet-stream',
      cacheControl: 'private, max-age=3600',
    });
    const url = await files.url(key, { expiresIn: 3600 });

    return NextResponse.json({
      ok: true,
      key: stored.key,
      size: stored.size,
      contentType: stored.contentType,
      etag: stored.etag ?? null,
      url,
      ownerId: context.user.id,
    });
  } catch (error) {
    console.error('[api/neon/storage] upload failed:', error);
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : 'Upload failed' },
      { status: 500 },
    );
  }
}

/** Presigned download URL — only for objects the caller owns. */
export async function GET(request: Request) {
  let context;
  try {
    context = await requireCapability(request, 'storage:write');
  } catch (error) {
    const { status, body } = authErrorResponse(error);
    return NextResponse.json({ ok: false, ...body }, { status });
  }

  try {
    const key = new URL(request.url).searchParams.get('key')?.trim();
    if (!key) {
      return NextResponse.json(
        { ok: false, error: 'A `key` query parameter is required.' },
        { status: 400 },
      );
    }

    if (!ownsStorageKey(context, key)) {
      return NextResponse.json({ ok: false, error: 'Forbidden' }, { status: 403 });
    }

    const files = getStorage();
    if (!(await files.exists(key))) {
      return NextResponse.json({ ok: false, error: 'Object not found.' }, { status: 404 });
    }

    const url = await files.url(key, { expiresIn: 3600 });
    return NextResponse.json({ ok: true, key, url });
  } catch (error) {
    console.error('[api/neon/storage] lookup failed:', error);
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : 'Lookup failed' },
      { status: 500 },
    );
  }
}

/** Delete an owned object. */
export async function DELETE(request: Request) {
  let context;
  try {
    context = await requireCapability(request, 'storage:write');
  } catch (error) {
    const { status, body } = authErrorResponse(error);
    return NextResponse.json({ ok: false, ...body }, { status });
  }

  try {
    const key = new URL(request.url).searchParams.get('key')?.trim();
    if (!key) {
      return NextResponse.json(
        { ok: false, error: 'A `key` query parameter is required.' },
        { status: 400 },
      );
    }

    if (!ownsStorageKey(context, key)) {
      return NextResponse.json({ ok: false, error: 'Forbidden' }, { status: 403 });
    }

    await getStorage().delete(key);
    return NextResponse.json({ ok: true, key, deleted: true });
  } catch (error) {
    console.error('[api/neon/storage] delete failed:', error);
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : 'Delete failed' },
      { status: 500 },
    );
  }
}
