/**
 * Create / link a Supabase Auth user for the demo hospital staff row.
 *
 * Usage (from repo root):
 *   node scripts/seed-staff-auth.mjs
 *
 * Requires in .env.local:
 *   NEXT_PUBLIC_SUPABASE_URL
 *   SUPABASE_SERVICE_ROLE_KEY
 *
 * Default credentials (override with STAFF_SEED_EMAIL / STAFF_SEED_PASSWORD):
 *   staff@efsth.gm / giveblood-staff
 */
import dotenv from "dotenv";
import { createClient } from "@supabase/supabase-js";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, "..", ".env.local") });

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const email = (process.env.STAFF_SEED_EMAIL ?? "staff@efsth.gm").toLowerCase();
const password = process.env.STAFF_SEED_PASSWORD ?? "giveblood-staff";

if (!url || !serviceKey) {
  console.error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY");
  process.exit(1);
}

const admin = createClient(url, serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

async function findUserIdByEmail(targetEmail) {
  let page = 1;
  const perPage = 200;
  for (;;) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage });
    if (error) throw error;
    const match = data.users.find(
      (u) => (u.email ?? "").toLowerCase() === targetEmail,
    );
    if (match) return match.id;
    if (data.users.length < perPage) return null;
    page += 1;
  }
}

async function main() {
  const { data: staffRow, error: staffError } = await admin
    .from("hospital_staff")
    .select("id, email, auth_user_id")
    .eq("email", email)
    .maybeSingle();

  if (staffError) throw staffError;
  if (!staffRow) {
    console.error(
      `No hospital_staff row for ${email}. Run npm run db:seed first.`,
    );
    process.exit(1);
  }

  let userId = await findUserIdByEmail(email);

  if (!userId) {
    const { data, error } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });
    if (error) throw error;
    userId = data.user.id;
    console.log(`Created Auth user ${email}`);
  } else {
    const { error } = await admin.auth.admin.updateUserById(userId, {
      password,
      email_confirm: true,
    });
    if (error) throw error;
    console.log(`Updated Auth user password for ${email}`);
  }

  if (staffRow.auth_user_id !== userId) {
    const { error } = await admin
      .from("hospital_staff")
      .update({ auth_user_id: userId })
      .eq("id", staffRow.id);
    if (error) throw error;
    console.log(`Linked hospital_staff.id=${staffRow.id} → auth_user_id`);
  } else {
    console.log("Staff row already linked to Auth user");
  }

  console.log(`\nStaff login ready:\n  email: ${email}\n  password: ${password}`);
}

main().catch((err) => {
  console.error(err.message ?? err);
  process.exit(1);
});
