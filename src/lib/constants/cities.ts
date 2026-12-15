/**
 * Seeded cities for The Gambia (Shared Domain Doc §12).
 * Coordinates fall back values if the donor skips GPS; backend uses
 * the same seed. If the backend updates a coordinate, mirror it here.
 */
export interface CitySeed {
  name: string;
  latitude: number;
  longitude: number;
}

export const CITIES: readonly CitySeed[] = [
  { name: "Banjul", latitude: 13.4549, longitude: -16.579 },
  { name: "Serrekunda", latitude: 13.4383, longitude: -16.6781 },
  { name: "Bakau", latitude: 13.4781, longitude: -16.6819 },
  { name: "Brikama", latitude: 13.2714, longitude: -16.6492 },
  { name: "Farafenni", latitude: 13.5676, longitude: -15.6006 },
  { name: "Basse", latitude: 13.3083, longitude: -14.2153 },
  { name: "Soma", latitude: 13.4333, longitude: -15.5333 },
  { name: "Bansang", latitude: 13.4333, longitude: -14.65 },
  { name: "Janjanbureh", latitude: 13.5367, longitude: -14.7667 },
  { name: "Georgetown", latitude: 13.5333, longitude: -14.7667 },
  { name: "Kerewan", latitude: 13.4922, longitude: -16.0878 },
  { name: "Mansakonko", latitude: 13.4667, longitude: -15.55 },
  { name: "Bwiam", latitude: 13.2353, longitude: -16.0864 },
] as const;

export const CITY_NAMES = CITIES.map((c) => c.name);

export function findCity(name: string | null | undefined): CitySeed | undefined {
  if (!name) return undefined;
  return CITIES.find((c) => c.name.toLowerCase() === name.toLowerCase());
}
