/**
 * Create / link a Supabase Auth user for the demo platform admin row.
 *
 * Usage (from repo root):
 *   node scripts/seed-admin-auth.mjs
 *
 * Requires in .env.local:
 *   NEXT_PUBLIC_SUPABASE_URL
 *   SUPABASE_SERVICE_ROLE_KEY
 *
 * Default credentials (override with ADMIN_SEED_EMAIL / ADMIN_SEED_PASSWORD):
 *   admin@giveblood.gm / giveblood-admin
 */
import dotenv from "dotenv";
import { createClient } from "@supabase/supabase-js";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(__dirname, "..", ".env.local") });

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const email = (process.env.ADMIN_SEED_EMAIL ?? "admin@giveblood.gm").toLowerCase();
const password = process.env.ADMIN_SEED_PASSWORD ?? "giveblood-admin";
const name = process.env.ADMIN_SEED_NAME ?? "GiveBlood Admin";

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
  const { data: existing, error: existingError } = await admin
    .from("admins")
    .select("id, email, auth_user_id")
    .eq("email", email)
    .maybeSingle();

  if (existingError) throw existingError;

  let adminRow = existing;

  if (!adminRow) {
    const { data, error } = await admin
      .from("admins")
      .insert({
        name,
        email,
        role: "super_admin",
        is_active: true,
      })
      .select("id, email, auth_user_id")
      .single();
    if (error) throw error;
    adminRow = data;
    console.log(`Created admins row for ${email}`);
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

  if (adminRow.auth_user_id !== userId) {
    const { error } = await admin
      .from("admins")
      .update({ auth_user_id: userId })
      .eq("id", adminRow.id);
    if (error) throw error;
    console.log(`Linked admins.id=${adminRow.id} → auth_user_id`);
  } else {
    console.log("Admin row already linked to Auth user");
  }

  console.log(`\nAdmin login ready:\n  email: ${email}\n  password: ${password}`);
}

main().catch((err) => {
  console.error(err.message ?? err);
  process.exit(1);
});
