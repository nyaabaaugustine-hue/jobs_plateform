/**
 * Artwork mapping for location tiles. Counts on the homepage come from live
 * Postgres queries; this only supplies the placeholder image for each city.
 */
export const LOCATION_IMAGE_PRESETS = [
  { name: 'Accra', imageId: 'location-accra' },
  { name: 'Kumasi', imageId: 'location-kumasi' },
  { name: 'Takoradi', imageId: 'location-takoradi' },
  { name: 'Cape Coast', imageId: 'location-cape-coast' },
  { name: 'Tamale', imageId: 'location-tamale' },
  { name: 'Tema', imageId: 'location-tema' },
] as const;
