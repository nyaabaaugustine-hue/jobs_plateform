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

const ALLOWED_UPLOAD_MIME_TYPES = new Set([
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'text/plain',
  'image/png',
  'image/jpeg',
  'image/webp',
  'image/gif',
]);

function matchesMagicBytes(mime: string, bytes: Uint8Array): boolean {
  if (bytes.length < 4) return false;
  if (mime === 'application/pdf') {
    return bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46; // %PDF
  }
  if (mime === 'image/png') {
    return bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
  }
  if (mime === 'image/jpeg') {
    return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  }
  if (mime === 'image/gif') {
    return bytes[0] === 0x47 && bytes[1] === 0x49 && bytes[2] === 0x46;
  }
  if (mime === 'image/webp') {
    return (
      bytes.length >= 12 &&
      bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 &&
      bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50
    );
  }
  return true;
}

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

  const declaredLength = Number(request.headers.get('content-length') ?? 0);
  if (Number.isFinite(declaredLength) && declaredLength > MAX_UPLOAD_BYTES + 1024 * 64) {
    return NextResponse.json(
      { ok: false, error: 'Files must be 10 MB or smaller.' },
      { status: 413 },
    );
  }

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

    const contentType = (file.type || '').toLowerCase();
    if (!ALLOWED_UPLOAD_MIME_TYPES.has(contentType)) {
      return NextResponse.json(
        {
          ok: false,
          error: 'Unsupported file type. Allowed formats: PDF, Word, plain text, PNG, JPEG, WEBP, or GIF.',
        },
        { status: 415 },
      );
    }

    const requestedName = String(form.get('key') ?? file.name ?? 'file');
    const key = `${storagePrefixFor(context)}${randomUUID()}-${safeObjectKey(requestedName)}`;
    const bytes = new Uint8Array(await file.arrayBuffer());
    if (!matchesMagicBytes(contentType, bytes)) {
      return NextResponse.json(
        { ok: false, error: 'File contents do not match the declared file type.' },
        { status: 415 },
      );
    }

    const files = getStorage();

    const stored = await files.upload(key, bytes, {
      contentType,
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
