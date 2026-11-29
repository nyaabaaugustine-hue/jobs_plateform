import type { ImagePlaceholder } from '@/lib/placeholder-images';

/** Curated sponsored copy. Company identity is resolved from Postgres at runtime. */
const FEATURED_AD_COPY = [
  {
    companyName: 'mPharma',
    headline: 'Innovate with mPharma',
    description:
      "Join a team that's revolutionizing healthcare access across Africa. We are hiring top tech talent now!",
    imageId: 'ad-mpharma',
  },
  {
    companyName: 'Hubtel',
    headline: 'Powering Payments at Hubtel',
    description:
      'Be at the forefront of fintech innovation in Ghana. Explore exciting roles in software engineering and product.',
    imageId: 'ad-hubtel',
  },
  {
    companyName: 'MTN Ghana',
    headline: 'Connect Ghana with MTN',
    description:
      'Work with the leading telecommunications company in Ghana and shape the future of connectivity.',
    imageId: 'ad-mtn',
  },
  {
    companyName: 'Ashesi University',
    headline: 'Educate Future Leaders',
    description:
      'Join Ashesi University and dedicated staff committed to ethical leadership and innovation in Africa.',
    imageId: 'ad-ashesi',
  },
] as const;

export const FEATURED_COMPANY_NAMES = FEATURED_AD_COPY.map((ad) => ad.companyName);

export type FeaturedCompany = { id: string; name: string };

export type SponsoredAd = {
  companyId: string;
  headline: string;
  description: string;
  imageId: string;
  company: FeaturedCompany | undefined;
  image: ImagePlaceholder | undefined;
};

/**
 * Pair curated copy with companies returned by /api/featured-companies so the
 * "Explore company" link always targets a real UUID.
 */
export function buildSponsoredAds(
  companies: FeaturedCompany[],
  findImage: (id: string) => ImagePlaceholder | undefined,
): SponsoredAd[] {
  const byName = new Map(companies.map((company) => [company.name.toLowerCase(), company]));

  return FEATURED_AD_COPY.map((copy) => {
    const company = byName.get(copy.companyName.toLowerCase());
    return {
      companyId: company?.id ?? '',
      headline: copy.headline,
      description: copy.description,
      imageId: copy.imageId,
      company,
      image: findImage(copy.imageId),
    };
  }).filter((ad) => ad.company && ad.image);
}
