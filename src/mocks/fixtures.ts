import type { components } from "@/lib/api/types";
import { CITIES } from "@/lib/constants/cities";

type Donor = components["schemas"]["Donor"];
type Hospital = components["schemas"]["Hospital"];
type DonorRequestView = components["schemas"]["DonorRequestView"];
type DonationRecord = components["schemas"]["DonationRecord"];

const ISO_NOW = new Date().toISOString();

/** Shared Doc §14 seed shape: 11 hospitals, all Blood Transfusion centres. */
export const HOSPITAL_FIXTURES: Hospital[] = [
  {
    id: 1,
    name: "Edward Francis Small Teaching Hospital",
    city: "Banjul",
    region: "Banjul",
    latitude: CITIES[0].latitude,
    longitude: CITIES[0].longitude,
    phone: "+2204227711",
    operating_hours: "24/7",
    is_active: true,
  },
  {
    id: 2,
    name: "Serrekunda General Hospital",
    city: "Serrekunda",
    region: "Kanifing",
    latitude: CITIES[1].latitude,
    longitude: CITIES[1].longitude,
    phone: "+2204395013",
    operating_hours: "24/7",
    is_active: true,
  },
  {
    id: 3,
    name: "Ndemban Healthcare Centre",
    city: "Bakau",
    region: "Kanifing",
    latitude: CITIES[2].latitude,
    longitude: CITIES[2].longitude,
    phone: "+2204495200",
    operating_hours: "Mon–Sat 8:00–18:00",
    is_active: true,
  },
  {
    id: 4,
    name: "Brikama District Hospital",
    city: "Brikama",
    region: "West Coast",
    latitude: CITIES[3].latitude,
    longitude: CITIES[3].longitude,
    phone: "+2204483006",
    operating_hours: "24/7",
    is_active: true,
  },
  {
    id: 5,
    name: "Farafenni General Hospital",
    city: "Farafenni",
    region: "North Bank",
    latitude: CITIES[4].latitude,
    longitude: CITIES[4].longitude,
    phone: "+2207350123",
    operating_hours: "24/7",
    is_active: true,
  },
  {
    id: 6,
    name: "Basse Major Health Centre",
    city: "Basse",
    region: "Upper River",
    latitude: CITIES[5].latitude,
    longitude: CITIES[5].longitude,
    phone: "+2205668110",
    operating_hours: "Mon–Sun 8:00–20:00",
    is_active: true,
  },
  {
    id: 7,
    name: "Soma Health Centre",
    city: "Soma",
    region: "Lower River",
    latitude: CITIES[6].latitude,
    longitude: CITIES[6].longitude,
    phone: "+2205311045",
    operating_hours: "Mon–Sat 8:00–18:00",
    is_active: true,
  },
  {
    id: 8,
    name: "Bansang Hospital",
    city: "Bansang",
    region: "Central River",
    latitude: CITIES[7].latitude,
    longitude: CITIES[7].longitude,
    phone: "+2205674112",
    operating_hours: "24/7",
    is_active: true,
  },
  {
    id: 9,
    name: "Janjanbureh Health Centre",
    city: "Janjanbureh",
    region: "Central River",
    latitude: CITIES[8].latitude,
    longitude: CITIES[8].longitude,
    phone: "+2205676090",
    operating_hours: "Mon–Sun 8:00–20:00",
    is_active: true,
  },
  {
    id: 10,
    name: "Kerewan Minor Health Centre",
    city: "Kerewan",
    region: "North Bank",
    latitude: CITIES[10].latitude,
    longitude: CITIES[10].longitude,
    phone: "+2207726050",
    operating_hours: "Mon–Sat 8:00–17:00",
    is_active: true,
  },
  {
    id: 11,
    name: "Mansakonko Regional Health Centre",
    city: "Mansakonko",
    region: "Lower River",
    latitude: CITIES[11].latitude,
    longitude: CITIES[11].longitude,
    phone: "+2207401070",
    operating_hours: "24/7",
    is_active: true,
  },
];

export const DONOR_ME_FIXTURE: Donor = {
  id: 42,
  name: "Fatou Jallow",
  phone: "+2207654321",
  blood_type: "O+",
  age: 27,
  gender: "female",
  city: "Banjul",
  latitude: 13.4549,
  longitude: -16.579,
  is_verified: true,
  is_available: true,
  notification_pref: "both",
  last_donation_date: "2026-12-11",
  next_eligible_date: "2027-03-11",
  is_eligible: true,
  total_donations: 25,
  created_at: "2025-08-12T10:04:00Z",
};

/**
 * Uneven counts per month (Jan–Dec 2026) so Donations Trend bars vary:
 * 2, 1, 3, 1, 2, 4, 1, 3, 2, 1, 3, 2
 */
export const DONATION_HISTORY_FIXTURE: DonationRecord[] = (() => {
  const counts = [2, 1, 3, 1, 2, 4, 1, 3, 2, 1, 3, 2] as const;
  const rows: DonationRecord[] = [];
  let id = 1;
  for (let month = 0; month < 12; month++) {
    for (let n = 0; n < counts[month]; n++) {
      const day = String(8 + n * 3).padStart(2, "0");
      const mm = String(month + 1).padStart(2, "0");
      rows.push({
        id: id++,
        hospital_name: HOSPITAL_FIXTURES[n % 2 === 0 ? 0 : 3].name,
        blood_type: "O+",
        donated_at: `2026-${mm}-${day}T10:00:00Z`,
      });
    }
  }
  return rows.reverse();
})();

export const ACTIVE_REQUESTS_FIXTURE: DonorRequestView[] = [
  {
    id: 101,
    blood_type: "O+",
    units_needed: 2,
    urgency: "critical",
    status: "open",
    hospital_name: HOSPITAL_FIXTURES[0].name,
    hospital_city: HOSPITAL_FIXTURES[0].city,
    hospital_latitude: HOSPITAL_FIXTURES[0].latitude,
    hospital_longitude: HOSPITAL_FIXTURES[0].longitude,
    distance_km: 2.1,
    contact_name: null,
    contact_phone: null,
    my_response: null,
    created_at: ISO_NOW,
  },
  {
    id: 102,
    blood_type: "any",
    units_needed: 1,
    urgency: "urgent",
    status: "open",
    hospital_name: HOSPITAL_FIXTURES[1].name,
    hospital_city: HOSPITAL_FIXTURES[1].city,
    hospital_latitude: HOSPITAL_FIXTURES[1].latitude,
    hospital_longitude: HOSPITAL_FIXTURES[1].longitude,
    distance_km: 4.3,
    contact_name: null,
    contact_phone: null,
    my_response: null,
    created_at: ISO_NOW,
  },
];

type Admin = components["schemas"]["Admin"];
type AdminStatsOverview = components["schemas"]["AdminStatsOverview"];
type HospitalInventorySummary = components["schemas"]["HospitalInventorySummary"];
type HospitalStaff = components["schemas"]["HospitalStaff"];
type BloodRequest = components["schemas"]["BloodRequest"];
type BloodType = components["schemas"]["BloodType"];

export const ADMIN_FIXTURE: Admin = {
  id: 1,
  name: "Awa Ceesay",
  email: "admin@giveblood.gm",
  role: "super_admin",
};

export const MOCK_ADMIN_TOKEN = "mock.admin.token.awa";
export const MOCK_ADMIN_PASSWORD = "password";

const BLOOD_TYPES: BloodType[] = [
  "A+",
  "A-",
  "B+",
  "B-",
  "AB+",
  "AB-",
  "O+",
  "O-",
];

function inventoryStatus(
  units: number,
): components["schemas"]["BloodInventoryItem"]["status"] {
  if (units <= 0) return "empty";
  if (units === 1) return "critical";
  if (units < 3) return "low";
  return "ok";
}

/** Varied stock so the national heatmap shows green / amber / red / empty. */
export const ADMIN_INVENTORY_FIXTURE: HospitalInventorySummary[] =
  HOSPITAL_FIXTURES.map((hospital, hospitalIndex) => ({
    hospital_id: hospital.id,
    hospital_name: hospital.name,
    city: hospital.city,
    inventory: BLOOD_TYPES.map((blood_type, typeIndex) => {
      const units_available = (hospitalIndex * 3 + typeIndex * 2) % 7;
      return {
        blood_type,
        units_available,
        status: inventoryStatus(units_available),
        updated_at: ISO_NOW,
      };
    }),
  }));

export const ADMIN_STATS_OVERVIEW_FIXTURE: AdminStatsOverview = {
  total_donors: 50,
  verified_donors: 32,
  active_requests: 5,
  donations_this_month: 47,
  avg_response_time_minutes: 38,
  donors_by_blood_type: BLOOD_TYPES.map((blood_type, i) => ({
    blood_type,
    count: 10 - i,
  })),
  donors_by_city: [
    { city: "Banjul", count: 12 },
    { city: "Serrekunda", count: 9 },
    { city: "Brikama", count: 7 },
    { city: "Bakau", count: 5 },
    { city: "Farafenni", count: 4 },
    { city: "Basse", count: 3 },
  ],
  fulfillment_rate: {
    fulfilled: 28,
    expired: 4,
    cancelled: 2,
    total: 34,
  },
};

const DONOR_NAMES = [
  "Fatou Jallow",
  "Lamin Touray",
  "Mariama Ceesay",
  "Omar Sowe",
  "Awa Njie",
  "Samba Bah",
  "Isatou Cham",
  "Ebrima Jobe",
  "Kaddy Manneh",
  "Modou Jarju",
];

/** Shared Doc §14 seed shape: 50 donors for admin list pagination. */
export type AdminDonorFixture = Donor & { is_active?: boolean };

export const ADMIN_DONORS_FIXTURE: AdminDonorFixture[] = Array.from(
  { length: 50 },
  (_, i) => {
    const base = DONOR_NAMES[i % DONOR_NAMES.length];
    const suffix = i >= DONOR_NAMES.length ? ` ${Math.floor(i / DONOR_NAMES.length) + 1}` : "";
    return {
      id: i + 1,
      name: `${base}${suffix}`,
      phone: `+2207${String(650000 + i).padStart(6, "0")}`,
      blood_type: BLOOD_TYPES[i % BLOOD_TYPES.length],
      age: 22 + (i % 30),
      gender: i % 2 === 0 ? "female" : "male",
      city: CITIES[i % CITIES.length].name,
      latitude: CITIES[i % CITIES.length].latitude,
      longitude: CITIES[i % CITIES.length].longitude,
      is_verified: i % 3 !== 0,
      is_available: i % 4 !== 0,
      notification_pref: i % 2 === 0 ? "both" : "sms",
      last_donation_date: i % 5 === 0 ? null : "2026-01-15",
      next_eligible_date: i % 5 === 0 ? null : "2026-04-15",
      is_eligible: i % 5 !== 0,
      total_donations: i % 6,
      created_at: `2025-${String((i % 12) + 1).padStart(2, "0")}-10T09:00:00Z`,
      is_active: true,
    };
  },
);

export const ADMIN_STAFF_FIXTURE: HospitalStaff[] = [
  {
    id: 1,
    hospital_id: 1,
    name: "Dr. Sowe",
    email: "admin@efsth.gm",
    phone: "+2207721100",
    role: "admin",
    is_active: true,
  },
  {
    id: 2,
    hospital_id: 1,
    name: "Nurse Jatta",
    email: "staff@efsth.gm",
    phone: "+2207721101",
    role: "staff",
    is_active: true,
  },
  {
    id: 3,
    hospital_id: 2,
    name: "Dr. Colley",
    email: "admin@sgh.gm",
    phone: "+2204395013",
    role: "admin",
    is_active: true,
  },
];

export const ADMIN_REQUESTS_FIXTURE: BloodRequest[] = [
  {
    id: 142,
    hospital_id: 1,
    hospital: HOSPITAL_FIXTURES[0],
    staff_id: 1,
    blood_type: "O+",
    units_needed: 2,
    units_fulfilled: 0,
    urgency: "critical",
    status: "open",
    contact_name: "Dr. Sowe",
    contact_phone: "+2207721100",
    current_wave: 1,
    expires_at: new Date(Date.now() + 60 * 60 * 1000).toISOString(),
    created_at: ISO_NOW,
  },
  {
    id: 141,
    hospital_id: 4,
    hospital: HOSPITAL_FIXTURES[3],
    staff_id: 1,
    blood_type: "A-",
    units_needed: 1,
    units_fulfilled: 1,
    urgency: "urgent",
    status: "fulfilled",
    contact_name: "Nurse Jatta",
    contact_phone: "+2204483006",
    current_wave: 2,
    expires_at: new Date(Date.now() - 60 * 60 * 1000).toISOString(),
    created_at: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
  },
  {
    id: 140,
    hospital_id: 2,
    hospital: HOSPITAL_FIXTURES[1],
    staff_id: 3,
    blood_type: "B+",
    units_needed: 3,
    units_fulfilled: 1,
    urgency: "routine",
    status: "partially_fulfilled",
    contact_name: "Dr. Colley",
    contact_phone: "+2204395013",
    current_wave: 1,
    expires_at: new Date(Date.now() + 20 * 60 * 60 * 1000).toISOString(),
    created_at: new Date(Date.now() - 30 * 60 * 1000).toISOString(),
  },
];
