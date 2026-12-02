import { NextResponse } from 'next/server';
import { z } from 'zod';
import { db, ensureDb, siteContacts } from '@/db';
import { authErrorResponse, requireAdmin } from '@/lib/authz';
import { getSiteContact } from '@/lib/site-contact';
import {
  DEFAULT_SITE_CONTACTS,
  SALARY_CONTACT_KEY,
} from '@/lib/site-contact-config';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const contactSchema = z.object({
  email: z.string().trim().max(160).optional(),
  whatsappNumber: z.string().trim().max(40).optional(),
});

function isSupportedKey(key: string): key is typeof SALARY_CONTACT_KEY {
  return Object.prototype.hasOwnProperty.call(DEFAULT_SITE_CONTACTS, key);
}

export async function GET(
  request: Request,
  { params: __p }: { params: Promise<{ key: string }> },
) {
    const params = await __p;
  try {
    await requireAdmin(request);
    if (!isSupportedKey(params.key)) {
      return NextResponse.json({ error: 'Unknown contact section.' }, { status: 404 });
    }

    return NextResponse.json({ item: await getSiteContact(params.key) });
  } catch (error) {
    const { status, body } = authErrorResponse(error);
    if (status === 500) console.error('[api/admin/site-contacts] GET failed:', error);
    return NextResponse.json(body, { status });
  }
}

export async function PATCH(
  request: Request,
  { params: __p }: { params: Promise<{ key: string }> },
) {
    const params = await __p;
  try {
    await requireAdmin(request);
    if (!isSupportedKey(params.key)) {
      return NextResponse.json({ error: 'Unknown contact section.' }, { status: 404 });
    }
    await ensureDb();

    const body = await request.json().catch(() => null);
    const parsed = contactSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: 'Check the contact details and try again.', issues: parsed.error.issues },
        { status: 400 },
      );
    }

    const fallback = DEFAULT_SITE_CONTACTS[params.key];
    const email = parsed.data.email ?? fallback.email;
    const whatsappNumber = parsed.data.whatsappNumber ?? fallback.whatsappNumber;

    await db
      .insert(siteContacts)
      .values({
        key: params.key,
        email: email || null,
        whatsappNumber: whatsappNumber || null,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: siteContacts.key,
        set: {
          email: email || null,
          whatsappNumber: whatsappNumber || null,
          updatedAt: new Date(),
        },
      });

    return NextResponse.json({ item: { email, whatsappNumber } });
  } catch (error) {
    const { status, body } = authErrorResponse(error);
    if (status === 500) console.error('[api/admin/site-contacts] PATCH failed:', error);
    return NextResponse.json(body, { status });
  }
}
