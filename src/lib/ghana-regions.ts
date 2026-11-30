/** Ghana's 16 administrative regions, used for the homepage location grid. */
export const GHANA_REGIONS = [
  'Ahafo',
  'Ashanti',
  'Bono',
  'Bono East',
  'Central',
  'Eastern',
  'Greater Accra',
  'North East',
  'Northern',
  'Oti',
  'Savannah',
  'Upper East',
  'Upper West',
  'Volta',
  'Western',
  'Western North',
] as const;

export type GhanaRegion = (typeof GHANA_REGIONS)[number];

/** Live job locations are city names; map them onto their region. */
const CITY_TO_REGION: Record<string, GhanaRegion> = {
  accra: 'Greater Accra',
  tema: 'Greater Accra',
  kumasi: 'Ashanti',
  takoradi: 'Western',
  'sekondi-takoradi': 'Western',
  sekondi: 'Western',
  'cape coast': 'Central',
  tamale: 'Northern',
  sunyani: 'Bono',
  techiman: 'Bono East',
  goaso: 'Ahafo',
  koforidua: 'Eastern',
  ho: 'Volta',
  wa: 'Upper West',
  bolgatanga: 'Upper East',
  navrongo: 'Upper East',
  dambai: 'Oti',
  damongo: 'Savannah',
  yendi: 'North East',
  bole: 'Savannah',
};

export function regionForLocation(location: string): GhanaRegion | null {
  const normalized = location.trim().toLowerCase();
  if (!normalized || normalized.includes('remote')) return null;
  if (CITY_TO_REGION[normalized]) return CITY_TO_REGION[normalized];
  return (
    GHANA_REGIONS.find(
      (region) =>
        normalized === region.toLowerCase() || normalized.includes(region.toLowerCase()),
    ) ?? null
  );
}

/** Search term that finds jobs in each region from the city-based job data. */
export const REGION_SEARCH_TERMS: Record<GhanaRegion, string> = {
  Ahafo: 'Goaso',
  Ashanti: 'Kumasi',
  Bono: 'Sunyani',
  'Bono East': 'Techiman',
  Central: 'Cape Coast',
  Eastern: 'Koforidua',
  'Greater Accra': 'Accra',
  'North East': 'Yendi',
  Northern: 'Tamale',
  Oti: 'Dambai',
  Savannah: 'Damongo',
  'Upper East': 'Bolgatanga',
  'Upper West': 'Wa',
  Volta: 'Ho',
  Western: 'Takoradi',
  'Western North': 'Sekondi',
};

/** Reuse the existing artwork set so every region has a stable image. */
export const REGION_IMAGE_IDS: Record<GhanaRegion, string> = {
  Ahafo: 'location-kumasi',
  Ashanti: 'location-kumasi',
  Bono: 'location-kumasi',
  'Bono East': 'location-kumasi',
  Central: 'location-cape-coast',
  Eastern: 'location-accra',
  'Greater Accra': 'location-accra',
  'North East': 'location-tamale',
  Northern: 'location-tamale',
  Oti: 'location-tema',
  Savannah: 'location-tamale',
  'Upper East': 'location-upper-east',
  'Upper West': 'location-upper-west',
  Volta: 'location-volta',
  Western: 'location-takoradi',
  'Western North': 'location-takoradi',
};
