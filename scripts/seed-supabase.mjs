/**
 * Seed demo data via Supabase REST API (service role).
 * No DATABASE_URL required — uses SUPABASE_SERVICE_ROLE_KEY from .env.local
 *
 * Run: node scripts/seed-supabase.mjs
 */
import dotenv from "dotenv";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createClient } from "@supabase/supabase-js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, "..", ".env.local") });

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !serviceKey) {
  console.error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local");
  process.exit(1);
}

const supabase = createClient(url, serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const BLOOD_TYPES = [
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
];

const HOSPITALS = [
  { name: "Edward Francis Small Teaching Hospital", city: "Banjul", region: "Banjul", latitude: 13.4575, longitude: -16.5772, phone: "+2204227711", operating_hours: "24/7" },
  { name: "Kanifing General Hospital", city: "Kanifing", region: "Kanifing", latitude: 13.4594, longitude: -16.6746, phone: "+2204395013", operating_hours: "24/7" },
  { name: "Ndemban Healthcare Centre", city: "Bakau", region: "Kanifing", latitude: 13.4781, longitude: -16.6819, phone: "+2204495200", operating_hours: "Mon–Sat 8:00–18:00" },
  { name: "Brikama District Hospital", city: "Brikama", region: "West Coast", latitude: 13.2745, longitude: -16.6471, phone: "+2204483006", operating_hours: "24/7" },
  { name: "Farafenni General Hospital", city: "Farafenni", region: "North Bank", latitude: 13.5746, longitude: -15.6068, phone: "+2207350123", operating_hours: "24/7" },
  { name: "Basse Major Health Centre", city: "Basse", region: "Upper River", latitude: 13.3078, longitude: -14.2104, phone: "+2205668110", operating_hours: "Mon–Sun 8:00–20:00" },
  { name: "Soma Health Centre", city: "Soma", region: "Lower River", latitude: 13.4333, longitude: -15.5333, phone: "+2205311045", operating_hours: "Mon–Sat 8:00–18:00" },
  { name: "Bansang Hospital", city: "Bansang", region: "Central River", latitude: 13.4449, longitude: -14.666, phone: "+2205674112", operating_hours: "24/7" },
  { name: "Janjanbureh Health Centre", city: "Janjanbureh", region: "Central River", latitude: 13.5367, longitude: -14.7667, phone: "+2205676090", operating_hours: "Mon–Sun 8:00–20:00" },
  { name: "Georgetown Health Centre", city: "Georgetown", region: "Central River", latitude: 13.5333, longitude: -14.7667, phone: "+2205677120", operating_hours: "Mon–Sat 8:00–18:00" },
  { name: "Kerewan Health Centre", city: "Kerewan", region: "North Bank", latitude: 13.4922, longitude: -16.0878, phone: "+2207352234", operating_hours: "Mon–Sat 8:00–18:00" },
  { name: "Sulayman Junkung General Hospital (Bwiam General Hospital)", city: "Bwiam", region: "West Coast", latitude: 13.2319, longitude: -16.0767, phone: "+2204489085", operating_hours: "24/7" },
];

async function ensureBloodTypes() {
  const { count, error: countError } = await supabase
    .from("blood_types")
    .select("*", { count: "exact", head: true });

  if (countError) throw countError;
  if ((count ?? 0) > 0) {
    console.log(`blood_types: ${count} rows already present — skip`);
    return;
  }

  const { error } = await supabase.from("blood_types").insert(BLOOD_TYPES);
  if (error) throw error;
  console.log(`blood_types: inserted ${BLOOD_TYPES.length} rows`);
}

async function seedHospitals() {
  let inserted = 0;
  let skipped = 0;

  for (const h of HOSPITALS) {
    const { data: existing } = await supabase
      .from("hospitals")
      .select("id")
      .eq("name", h.name)
      .maybeSingle();

    if (existing) {
      skipped++;
      continue;
    }

    const { error } = await supabase.from("hospitals").insert(h);
    if (error) throw error;
    inserted++;
  }

  console.log(`hospitals: inserted ${inserted}, skipped ${skipped} (already exist)`);
}

async function seedDemoDonor() {
  const { data: bloodType, error: btError } = await supabase
    .from("blood_types")
    .select("id")
    .eq("code", "O+")
    .single();

  if (btError) throw btError;

  const { data: existing } = await supabase
    .from("donors")
    .select("id")
    .eq("phone", "+2207654321")
    .maybeSingle();

  const donorRow = {
    name: "Fatou Jallow",
    email: "dev+2207654321@giveblood.local",
    phone: "+2207654321",
    blood_type_id: bloodType.id,
    age: 27,
    gender: "female",
    city: "Banjul",
    latitude: 13.4549,
    longitude: -16.579,
    is_verified: true,
    is_available: true,
    notification_pref: "email",
    last_donation_date: "2026-01-10",
    next_eligible_date: "2026-04-10",
    total_donations: 25,
  };

  if (existing) {
    const { error } = await supabase
      .from("donors")
      .update({
        name: donorRow.name,
        email: donorRow.email,
        blood_type_id: donorRow.blood_type_id,
        is_available: donorRow.is_available,
        last_donation_date: donorRow.last_donation_date,
        next_eligible_date: donorRow.next_eligible_date,
      })
      .eq("id", existing.id);
    if (error) throw error;
    console.log("donors: updated demo donor +2207654321 (Fatou Jallow)");
    return;
  }

  const { error } = await supabase.from("donors").insert(donorRow);
  if (error) throw error;
  console.log("donors: inserted demo donor +2207654321 (Fatou Jallow)");
}

async function seedDemoStaff() {
  const { data: hospital, error: hError } = await supabase
    .from("hospitals")
    .select("id")
    .eq("name", "Edward Francis Small Teaching Hospital")
    .maybeSingle();

  if (hError) throw hError;
  if (!hospital) throw new Error("EFSTH hospital not found — run seedHospitals first");

  const { data: existing } = await supabase
    .from("hospital_staff")
    .select("id")
    .eq("email", "staff@efsth.gm")
    .maybeSingle();

  if (existing) {
    console.log("hospital_staff: demo staff already exists — skip");
    return existing.id;
  }

  const { data, error } = await supabase
    .from("hospital_staff")
    .insert({
      hospital_id: hospital.id,
      name: "EFSTH Staff",
      email: "staff@efsth.gm",
      phone: "+2207721100",
      role: "staff",
    })
    .select("id")
    .single();

  if (error) throw error;
  console.log("hospital_staff: inserted demo staff staff@efsth.gm");
  return data.id;
}

async function seedDemoAdmin() {
  const { data: existing, error: existingError } = await supabase
    .from("admins")
    .select("id")
    .eq("email", "admin@giveblood.gm")
    .maybeSingle();

  if (existingError) throw existingError;
  if (existing) {
    console.log("admins: demo admin already exists — skip");
    return;
  }

  const { error } = await supabase.from("admins").insert({
    name: "GiveBlood Admin",
    email: "admin@giveblood.gm",
    role: "super_admin",
    is_active: true,
  });
  if (error) throw error;
  console.log("admins: inserted demo admin admin@giveblood.gm");
}

async function seedSampleBloodRequests(staffId) {
  const expiresCritical = new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString();
  const expiresUrgent = new Date(Date.now() + 8 * 60 * 60 * 1000).toISOString();
  const waveSentAt = new Date().toISOString();

  const { data: oPlus, error: oPlusError } = await supabase
    .from("blood_types")
    .select("id")
    .eq("code", "O+")
    .single();
  if (oPlusError) throw oPlusError;

  const { data: anyType, error: anyError } = await supabase
    .from("blood_types")
    .select("id")
    .eq("code", "any")
    .single();
  if (anyError) throw anyError;

  const { data: efsth, error: efsthError } = await supabase
    .from("hospitals")
    .select("id")
    .eq("name", "Edward Francis Small Teaching Hospital")
    .single();
  if (efsthError) throw efsthError;

  const { data: serrekunda, error: serrekundaError } = await supabase
    .from("hospitals")
    .select("id")
    .eq("name", "Kanifing General Hospital")
    .single();
  if (serrekundaError) throw serrekundaError;

  const samples = [
    {
      contact_name: "Sowe",
      hospital_id: efsth.id,
      blood_type_id: oPlus.id,
      units_needed: 2,
      urgency: "critical",
      contact_phone: "+2207721100",
      expires_at: expiresCritical,
    },
    {
      contact_name: "Lamin",
      hospital_id: serrekunda.id,
      blood_type_id: anyType.id,
      units_needed: 1,
      urgency: "urgent",
      contact_phone: "+2204395013",
      expires_at: expiresUrgent,
    },
  ];

  for (const sample of samples) {
    const { data: existing } = await supabase
      .from("blood_requests")
      .select("id")
      .eq("contact_name", sample.contact_name)
      .eq("hospital_id", sample.hospital_id)
      .maybeSingle();

    if (existing) {
      const { error } = await supabase
        .from("blood_requests")
        .update({
          status: "open",
          expires_at: sample.expires_at,
          // Refresh so hospital "today" stats include the demo request.
          created_at: new Date().toISOString(),
          current_wave: 1,
          wave_1_sent_at: waveSentAt,
        })
        .eq("id", existing.id);
      if (error) throw error;
      console.log(`blood_requests: updated demo request (${sample.contact_name})`);
      continue;
    }

    const { error } = await supabase.from("blood_requests").insert({
      ...sample,
      staff_id: staffId,
      status: "open",
      current_wave: 1,
      wave_1_sent_at: waveSentAt,
    });
    if (error) throw error;
    console.log(`blood_requests: inserted demo request (${sample.contact_name})`);
  }
}

/** Realistic EFSTH stock so the dashboard Blood stock card isn't all empty. */
async function seedEfsthInventory(staffId) {
  const { data: hospital, error: hError } = await supabase
    .from("hospitals")
    .select("id")
    .eq("name", "Edward Francis Small Teaching Hospital")
    .single();
  if (hError) throw hError;

  const { data: types, error: typesError } = await supabase
    .from("blood_types")
    .select("id, code")
    .neq("code", "any")
    .neq("code", "unknown");
  if (typesError) throw typesError;

  const unitsByCode = {
    "A+": 8,
    "A-": 2,
    "B+": 5,
    "B-": 0,
    "AB+": 1,
    "AB-": 4,
    "O+": 12,
    "O-": 0,
  };

  const rows = (types ?? [])
    .filter((t) => unitsByCode[t.code] !== undefined)
    .map((t) => ({
      hospital_id: hospital.id,
      blood_type_id: t.id,
      units_available: unitsByCode[t.code],
      threshold_low: 3,
      threshold_critical: 1,
      updated_by: staffId,
      updated_at: new Date().toISOString(),
    }));

  const { error } = await supabase
    .from("blood_inventory")
    .upsert(rows, { onConflict: "hospital_id,blood_type_id" });
  if (error) throw error;
  console.log(`blood_inventory: upserted ${rows.length} EFSTH stock rows`);
}

/** Demo donor accepted today's EFSTH request + one donation today. */
async function seedTodayActivity() {
  const { data: donor, error: donorError } = await supabase
    .from("donors")
    .select("id")
    .eq("phone", "+2207654321")
    .maybeSingle();
  if (donorError) throw donorError;
  if (!donor) {
    console.log("today activity: demo donor missing — skip");
    return;
  }

  const { data: efsth, error: efsthError } = await supabase
    .from("hospitals")
    .select("id")
    .eq("name", "Edward Francis Small Teaching Hospital")
    .single();
  if (efsthError) throw efsthError;

  const { data: request, error: reqError } = await supabase
    .from("blood_requests")
    .select("id, blood_type_id")
    .eq("hospital_id", efsth.id)
    .eq("contact_name", "Sowe")
    .maybeSingle();
  if (reqError) throw reqError;
  if (!request) {
    console.log("today activity: EFSTH demo request missing — skip");
    return;
  }

  const respondedAt = new Date().toISOString();
  const { data: existingResponse } = await supabase
    .from("donor_responses")
    .select("id")
    .eq("blood_request_id", request.id)
    .eq("donor_id", donor.id)
    .maybeSingle();

  if (existingResponse) {
    const { error } = await supabase
      .from("donor_responses")
      .update({
        status: "accepted",
        responded_at: respondedAt,
        arrived_at: respondedAt,
      })
      .eq("id", existingResponse.id);
    if (error) throw error;
    console.log("donor_responses: refreshed demo accepted response for today");
  } else {
    const { error } = await supabase.from("donor_responses").insert({
      blood_request_id: request.id,
      donor_id: donor.id,
      status: "accepted",
      responded_at: respondedAt,
      arrived_at: respondedAt,
    });
    if (error) throw error;
    console.log("donor_responses: inserted demo accepted response for today");
  }

  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);
  const { count, error: countError } = await supabase
    .from("donations")
    .select("*", { count: "exact", head: true })
    .eq("hospital_id", efsth.id)
    .gte("donated_at", startOfDay.toISOString());
  if (countError) throw countError;

  if ((count ?? 0) > 0) {
    console.log("donations: today's EFSTH donation already present — skip");
    return;
  }

  const { error: donationError } = await supabase.from("donations").insert({
    donor_id: donor.id,
    hospital_id: efsth.id,
    blood_type_id: request.blood_type_id,
    blood_request_id: request.id,
    donated_at: respondedAt,
  });
  if (donationError) throw donationError;
  console.log("donations: inserted today's EFSTH demo donation");
}

async function seedDemoDonations() {
  const { data: donor, error: donorError } = await supabase
    .from("donors")
    .select("id")
    .eq("phone", "+2207654321")
    .maybeSingle();

  if (donorError) throw donorError;
  if (!donor) {
    console.log("donations: demo donor not found — skip");
    return;
  }

  const { data: bloodType, error: btError } = await supabase
    .from("blood_types")
    .select("id")
    .eq("code", "O+")
    .single();
  if (btError) throw btError;

  const { data: efsth, error: efsthError } = await supabase
    .from("hospitals")
    .select("id")
    .eq("name", "Edward Francis Small Teaching Hospital")
    .single();
  if (efsthError) throw efsthError;

  const { data: brikama, error: brikamaError } = await supabase
    .from("hospitals")
    .select("id")
    .eq("name", "Brikama District Hospital")
    .single();
  if (brikamaError) throw brikamaError;

  // Uneven counts per month (Jan–Dec): 2,1,3,1,2,4,1,3,2,1,3,2
  const monthCounts = [2, 1, 3, 1, 2, 4, 1, 3, 2, 1, 3, 2];
  const hospitals = [efsth.id, brikama.id];
  const desired = [];
  for (let month = 0; month < 12; month++) {
    for (let n = 0; n < monthCounts[month]; n++) {
      const day = String(8 + n * 3).padStart(2, "0");
      const mm = String(month + 1).padStart(2, "0");
      desired.push({
        hospital_id: hospitals[n % 2],
        donated_at: `2026-${mm}-${day}T10:00:00Z`,
      });
    }
  }

  const { data: existingRows, error: existingError } = await supabase
    .from("donations")
    .select("donated_at")
    .eq("donor_id", donor.id);
  if (existingError) throw existingError;

  const existingAt = new Set(
    (existingRows ?? []).map((row) => new Date(row.donated_at).toISOString()),
  );

  const rows = desired
    .filter((row) => !existingAt.has(new Date(row.donated_at).toISOString()))
    .map((row) => ({
      donor_id: donor.id,
      hospital_id: row.hospital_id,
      blood_type_id: bloodType.id,
      donated_at: row.donated_at,
    }));

  if (rows.length === 0) {
    console.log("donations: demo history already complete — skip");
  } else {
    const { error } = await supabase.from("donations").insert(rows);
    if (error) throw error;
    console.log(`donations: inserted ${rows.length} demo records for +2207654321`);
  }

  const { count, error: countError } = await supabase
    .from("donations")
    .select("*", { count: "exact", head: true })
    .eq("donor_id", donor.id);
  if (countError) throw countError;

  const { data: latest, error: latestError } = await supabase
    .from("donations")
    .select("donated_at")
    .eq("donor_id", donor.id)
    .order("donated_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (latestError) throw latestError;

  if (latest?.donated_at) {
    const last = new Date(latest.donated_at);
    const next = new Date(last);
    next.setUTCDate(next.getUTCDate() + 90);
    const { error: updateError } = await supabase
      .from("donors")
      .update({
        total_donations: count ?? 0,
        last_donation_date: last.toISOString().slice(0, 10),
        next_eligible_date: next.toISOString().slice(0, 10),
      })
      .eq("id", donor.id);
    if (updateError) throw updateError;
  }
}

async function main() {
  console.log("Seeding Supabase project…");

  const { error: probeError } = await supabase.from("blood_types").select("id").limit(1);
  if (probeError?.code === "PGRST205") {
    console.error(
      "\nTables are not created yet. Run this ONCE in Supabase Dashboard → SQL Editor:\n" +
        "  supabase/apply-schema.sql  (paste entire file → Run)\n" +
        "\nThen re-run: npm run db:seed\n",
    );
    process.exitCode = 1;
    return;
  }
  if (probeError) throw probeError;

  await ensureBloodTypes();
  await seedHospitals();
  await seedDemoDonor();
  const staffId = await seedDemoStaff();
  await seedDemoAdmin();
  await seedSampleBloodRequests(staffId);
  await seedEfsthInventory(staffId);
  await seedDemoDonations();
  await seedTodayActivity();

  console.log("\nSeed complete.");
  console.log("  Demo login phone: +2207654321");
  console.log("  Staff login: staff@efsth.gm / giveblood-staff");
  console.log("  Admin login: admin@giveblood.gm / giveblood-admin (run npm run db:seed:admin)");
}

main().catch((err) => {
  console.error("Seed failed:", err.message ?? err);
  process.exitCode = 1;
});
