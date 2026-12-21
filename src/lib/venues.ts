export const VENUE_COORDS: Record<string, { lat: number; lon: number; indoor?: boolean }> = {
  "arrowhead stadium": { lat: 39.0489, lon: -94.4839 },
  "geha field at arrowhead stadium": { lat: 39.0489, lon: -94.4839 },
  "highmark stadium": { lat: 42.7738, lon: -78.787 },
  "gillette stadium": { lat: 42.0909, lon: -71.2643 },
  "lambeau field": { lat: 44.5013, lon: -88.0622 },
  "soldier field": { lat: 41.8623, lon: -87.6167 },
  "metlife stadium": { lat: 40.8135, lon: -74.0745 },
  "at&t stadium": { lat: 32.7473, lon: -97.0945, indoor: true },
  "sofi stadium": { lat: 33.9535, lon: -118.339, indoor: true },
  "allegiant stadium": { lat: 36.0909, lon: -115.183, indoor: true },
  "mercedes-benz stadium": { lat: 33.7554, lon: -84.4008, indoor: true },
  "caesars superdome": { lat: 29.9511, lon: -90.0812, indoor: true },
  "u.s. bank stadium": { lat: 44.9738, lon: -93.2575, indoor: true },
  "ford field": { lat: 42.34, lon: -83.0456, indoor: true },
  "lucas oil stadium": { lat: 39.7601, lon: -86.1639, indoor: true },
  "nrg stadium": { lat: 29.6847, lon: -95.4107, indoor: true },
  "state farm stadium": { lat: 33.5276, lon: -112.2626, indoor: true },
};

export function lookupVenue(name: string | null): { lat: number; lon: number; indoor?: boolean } | null {
  if (!name) return null;
  return VENUE_COORDS[name.trim().toLowerCase()] ?? null;
}
