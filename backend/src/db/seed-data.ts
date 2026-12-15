/** Shared Doc §12 / frontend CITIES — keep in sync with src/lib/constants/cities.ts */
export const CITY_SEEDS = [
  { name: "Banjul", latitude: 13.4549, longitude: -16.579 },
  { name: "Serrekunda", latitude: 13.4383, longitude: -16.6781 },
  { name: "Bakau", latitude: 13.4781, longitude: -16.6819 },
  { name: "Kanifing", latitude: 13.4594, longitude: -16.6746 },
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

export function findCity(name: string) {
  return CITY_SEEDS.find((c) => c.name.toLowerCase() === name.toLowerCase());
}

/** Lookup table — donors belongTo one; requests/inventory reference by FK */
export const BLOOD_TYPE_SEEDS = [
  { code: "A+", label: "A positive", sort_order: 1 },
  { code: "A-", label: "A negative", sort_order: 2 },
  { code: "B+", label: "B positive", sort_order: 3 },
  { code: "B-", label: "B negative", sort_order: 4 },
  { code: "AB+", label: "AB positive", sort_order: 5 },
  { code: "AB-", label: "AB negative", sort_order: 6 },
  { code: "O+", label: "O positive", sort_order: 7 },
  { code: "O-", label: "O negative", sort_order: 8 },
  { code: "unknown", label: "Unknown", sort_order: 9 },
  { code: "any", label: "Any type", sort_order: 10 },
] as const;

/** Shared Doc §14 — 11 hospitals matching frontend MSW fixtures */
export const HOSPITAL_SEEDS = [
  {
    name: "Edward Francis Small Teaching Hospital",
    city: "Banjul",
    region: "Banjul",
    phone: "+2204227711",
    operating_hours: "24/7",
  },
  {
    name: "Kanifing General Hospital",
    city: "Kanifing",
    region: "Kanifing",
    phone: "+2204395013",
    operating_hours: "24/7",
  },
  {
    name: "Ndemban Healthcare Centre",
    city: "Bakau",
    region: "Kanifing",
    phone: "+2204495200",
    operating_hours: "Mon–Sat 8:00–18:00",
  },
  {
    name: "Brikama District Hospital",
    city: "Brikama",
    region: "West Coast",
    phone: "+2204483006",
    operating_hours: "24/7",
  },
  {
    name: "Farafenni General Hospital",
    city: "Farafenni",
    region: "North Bank",
    phone: "+2207350123",
    operating_hours: "24/7",
  },
  {
    name: "Basse Major Health Centre",
    city: "Basse",
    region: "Upper River",
    phone: "+2205668110",
    operating_hours: "Mon–Sun 8:00–20:00",
  },
  {
    name: "Soma Health Centre",
    city: "Soma",
    region: "Lower River",
    phone: "+2205311045",
    operating_hours: "Mon–Sat 8:00–18:00",
  },
  {
    name: "Bansang Hospital",
    city: "Bansang",
    region: "Central River",
    phone: "+2205674112",
    operating_hours: "24/7",
  },
  {
    name: "Janjanbureh Health Centre",
    city: "Janjanbureh",
    region: "Central River",
    phone: "+2205676090",
    operating_hours: "Mon–Sun 8:00–20:00",
  },
  {
    name: "Kerewan Minor Health Centre",
    city: "Kerewan",
    region: "North Bank",
    phone: "+2207726050",
    operating_hours: "Mon–Sat 8:00–17:00",
  },
  {
    name: "Mansakonko Regional Health Centre",
    city: "Mansakonko",
    region: "Lower River",
    phone: "+2207401070",
    operating_hours: "24/7",
  },
] as const;
