# GiveBlood — Supabase backend

Supabase replaces the self-hosted **Express + MySQL** stack for new work. The `backend/` folder is kept for reference but is **not** the active path.

## What Supabase provides

| Concern | Supabase feature |
|---------|------------------|
| Database | **Postgres** — schema in `supabase/migrations/` |
| Donor auth | **Email + password** via Supabase Auth (verification email) |
| Staff / admin auth | **Email + password** via Supabase Auth |
| API | **Supabase client** from Next.js + **Edge Functions** for complex logic (matching, waves, email alerts) |
| Security | **Row Level Security** — donors see only their own data |

## Prerequisites

1. [Supabase account](https://supabase.com)
2. [Supabase CLI](https://supabase.com/docs/guides/cli) (optional, for local dev)

```powershell
# Windows (scoop)
scoop bucket add supabase https://github.com/supabase/scoop-bucket.git
scoop install supabase

# Or npm
npm install -g supabase
```

## 1. Create a project

1. Go to [supabase.com/dashboard](https://supabase.com/dashboard) → **New project**
2. Copy **Project URL** and **anon key** from Settings → API
3. Copy **service_role** key (server-only — never expose to the browser)

## 2. Configure the frontend

Create `.env.local` in the repo root:

```env
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key

# Server-only (Route Handlers, Server Actions)
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key

# Emergency Blood Request alerts (server-only — not login verification)
RESEND_API_KEY=re_xxxxxxxxx
EMAIL_FROM=GiveBlood <alerts@yourdomain.com>
# EMAIL_PROVIDER=resend

# Keep MSW off when using Supabase
NEXT_PUBLIC_USE_MOCKS=false
```

Emergency alerts are sent from `/api/alerts/schedule` and `/api/jobs/alert-waves`. They send email via [Resend](https://resend.com) (`RESEND_API_KEY` + `EMAIL_FROM`) and write `notification_logs`. Never prefix these with `NEXT_PUBLIC_`. Without Resend keys, email is recorded as `console` in development.

## 3. Apply schema

**Option A — Supabase Dashboard (no CLI, no DATABASE_URL)**

1. Open your project → **SQL Editor** → New query
2. Paste the entire contents of [`apply-schema.sql`](apply-schema.sql) → **Run**
3. Back in your terminal: `npm run db:seed`

**Option A2 — Node script (requires Postgres URI)**

Add `DATABASE_URL` to `.env.local` (Dashboard → Settings → Database → Connection string → URI), then:

```bash
node scripts/apply-supabase-migrations.mjs --seed
```

**Option B — Supabase CLI (linked project)**

```bash
supabase login
supabase link --project-ref YOUR_PROJECT_REF
supabase db push
supabase db seed   # runs seed.sql
```

**Option C — Local Supabase**

```bash
supabase start
supabase db reset   # migrate + seed
```

Local URLs are printed by `supabase start` (typically `http://127.0.0.1:54321`).

## 4. Enable phone auth (donors)

Dashboard → **Authentication** → **Providers** → **Phone**:

1. Enable Phone provider
2. Configure **Twilio** (or Supabase test OTP in dev)
3. Allowed country: **Gambia (+220)**

After a donor verifies OTP, create/link their `donors` row with `auth_user_id = auth.uid()`.

### Skip OTP (dev only)

To test without SMS/Twilio, add to `.env.local`:

```env
SKIP_OTP=true
NEXT_PUBLIC_SKIP_OTP=true
```

Then **login** is phone-only (no code step), and **register** skips OTP after the GPS step. Uses server API routes with your service role key — **turn off before production**.

## Schema highlights

```
blood_types (lookup)
    ↑
donors.blood_type_id     — donor belongsTo blood_types
donors.auth_user_id      — links to auth.users (Supabase Auth)

blood_requests.blood_type_id
blood_inventory.blood_type_id
donations.blood_type_id
```

The API still exposes string codes like `"O+"` in the frontend — join `blood_types.code` in queries or views.

## Next implementation steps

1. Wire donor register/login to **Supabase phone OTP** (replace `/auth/donor/otp/*` calls) — done
2. Replace `useDonorMe` with Supabase queries (`donors` + join `blood_types`) — mostly done via auth context
3. Add **Edge Functions** for staff blood requests, wave matching, and SMS
4. Generate TypeScript types: `supabase gen types typescript --local > src/lib/supabase/database.types.ts`
5. Hospital portal: apply `20260727130000_hospital_staff_rls.sql`, then `npm run db:seed:staff` (default `staff@efsth.gm` / `giveblood-staff`)
6. Donor dashboard blood-group card: apply `20260727120000_donor_blood_group_stats.sql`
7. Alert RLS + matching: apply `20260908150000_lock_donor_request_rls.sql` (donor-safe request RPCs, staff matching INSERT/UPDATE, column guards)
8. Lock donor-phone link: apply `20260908160000_lock_link_donor_by_phone.sql` (session phone only; no arbitrary p_phone takeover)
9. Scope staff donors: apply `20260908170000_scope_staff_donors.sql` (hospital catchment directory/verify; matching RPC; lock staff role/hospital)

## Scripts (frontend root)

After installing deps (`npm install`):

| Command | Description |
|---------|-------------|
| `npm run dev` | Next.js with Supabase client |
| `supabase start` | Local Supabase stack |
| `supabase db reset` | Reapply migrations + seed locally |
