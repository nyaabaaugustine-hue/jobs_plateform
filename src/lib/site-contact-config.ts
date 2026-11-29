/** Client-safe constants for admin-managed public contact sections. */

export const SALARY_CONTACT_KEY = 'salary_transparency';

export type SiteContact = {
  email: string;
  whatsappNumber: string;
};

/**
 * Safe public defaults. An admin can replace (or clear) either value in
 * Admin > Settings; an empty string deliberately hides that button.
 */
export const DEFAULT_SITE_CONTACTS: Record<string, SiteContact> = {
  [SALARY_CONTACT_KEY]: {
    email: 'careers@chapelhill.com.gh',
    whatsappNumber: '+233 24 000 0000',
  },
};
