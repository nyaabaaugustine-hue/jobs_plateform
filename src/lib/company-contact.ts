/** Shared helpers for the premium contact buttons on company pages. */

export function whatsappDeepLink(
  number: string | undefined,
  message?: string,
): string | null {
  const digits = (number ?? '').replace(/\D/g, '');
  if (!digits) return null;

  const query = message ? `?text=${encodeURIComponent(message)}` : '';
  return `https://wa.me/${digits}${query}`;
}

export function displayWebsite(
  website: string | undefined,
  companyName: string,
): string {
  const fallback = `${companyName.toLowerCase().replace(/\s+/g, '')}.com`;
  if (!website) return fallback;

  try {
    const url = website.startsWith('http') ? website : `https://${website}`;
    const hostname = new URL(url).hostname.replace(/^www\./, '');
    // Demo seed domains use .com.gh; the public card shows the shorter brand
    // domain kept in the company copy.
    return hostname.replace(/\.com\.gh$/, '.com') || fallback;
  } catch {
    return fallback;
  }
}
