import { eq } from 'drizzle-orm';
import { db, siteContacts } from '@/db';
import {
  DEFAULT_SITE_CONTACTS,
  type SiteContact,
} from '@/lib/site-contact-config';

export { SALARY_CONTACT_KEY, type SiteContact } from '@/lib/site-contact-config';

/** Fail-open read so a contact setting can never take down the homepage. */
export async function getSiteContact(key: string): Promise<SiteContact> {
  const fallback = DEFAULT_SITE_CONTACTS[key] ?? { email: '', whatsappNumber: '' };

  try {
    const [row] = await db
      .select({ email: siteContacts.email, whatsappNumber: siteContacts.whatsappNumber })
      .from(siteContacts)
      .where(eq(siteContacts.key, key))
      .limit(1);

    if (!row) return fallback;

    return {
      email: row.email ?? fallback.email,
      whatsappNumber: row.whatsappNumber ?? fallback.whatsappNumber,
    };
  } catch (error) {
    console.error(`[site-contact] could not load ${key}:`, error);
    return fallback;
  }
}
