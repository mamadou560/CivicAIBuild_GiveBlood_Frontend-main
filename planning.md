# GiveBlood — Backend Planning Guide

> **Read this file** to follow along with everything planned for the GiveBlood backend.
>
> **Stack (source of truth):** **Supabase (Postgres + Auth)** + **Next.js** — donor/staff apps talk to Supabase directly; Edge Functions for matching, waves, and SMS.
>
> **Legacy:** The `backend/` Express + MySQL server is archived for reference. Do not extend it unless explicitly requested.
>
> **Contract precedence:** Shared Domain Doc → OpenAPI → PRDs. When older docs say "Laravel", use the Node.js equivalent in the mapping table below.

---

## 1. Stack overview

| Layer | Technology | Notes |
|-------|------------|-------|
| Frontend | **Next.js 16** | Donor PWA, hospital portal, admin dashboard |
| Database | **Supabase Postgres** | Schema in `supabase/migrations/` |
| Auth | **Supabase Auth** | Phone OTP (donors), email/password (staff/admin) |
| Client API | **@supabase/supabase-js** | Browser + server clients in `src/lib/supabase/` |
| Complex logic | **Supabase Edge Functions** | Matching, alert waves, webhooks, SMS |
| Job queue | **Supabase cron + Edge Functions** or external worker | Wave delays, notification sends |
| SMS | Twilio via Edge Function | Primary alert channel |
| Row security | **RLS policies** | Donors see own profile; staff via service role |

**Legacy (archived):** Express + MySQL in `backend/` — replaced by Supabase.

**Frontend env:** `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`

### Laravel docs → Node.js mapping

Older PRDs and the PID mention Laravel. Implement with Node.js instead:

| Source doc says | Node.js implementation |
|-----------------|------------------------|
| Laravel API | Express.js app at `/api/v1` |
| Laravel Sanctum PAT | JWT signed with `jsonwebtoken` |
| Eloquent ORM | **mysql2** (pooled queries) or Prisma / Knex |
| Laravel Queue (delayed jobs) | **BullMQ** jobs with `delay` option |
| Laravel Events + Listeners | Service-layer hooks or Node `EventEmitter` |
| Laravel Cache | Redis with TTL |
| Laravel cron / scheduler | **node-cron** in a separate worker process |
| Laravel webhook routes | Express `POST` handlers |

### Suggested project layout

```
backend/
  src/
    app.ts                 # Express app, middleware, mount /api/v1
    routes/                # auth, donors, requests, admin, webhooks
    services/              # matching, notifications, otp, inventory
    jobs/                  # wave dispatch, eligibility reminders, expiry
    middleware/            # auth (donor|staff|admin), error envelope, rate limits
    db/                    # migrations, seed, query helpers
  worker.ts                # BullMQ consumer + node-cron
```

---

## 2. Product summary

GiveBlood is a blood donor matching platform for The Gambia. It:

- Maintains a registry of voluntary blood donors
- Lets hospitals post emergency **Blood Requests**
- Matches compatible donors by blood type and proximity
- Alerts donors via SMS / WhatsApp / Push in timed **waves**
- Gives hospitals response tracking, inventory management, and donor verification
- Provides a national admin dashboard for the Ministry of Health

**North-star metric:** A hospital posts an emergency request and a compatible donor 3 km away receives an SMS within 10 seconds.

---

## 3. Ubiquitous language

Use these exact terms in code, API responses, and UI copy:

| Term | Definition |
|------|------------|
| **Donor** | Registered blood donor (never "user" or "member") |
| **Blood Request** | Hospital request for blood (never "order" or "alert") |
| **Donor Response** | Reply to a request: `accepted`, `declined`, `no_response` |
| **Hospital** | Blood transfusion centre (public UI: "Donation Centre") |
| **Hospital Staff** | Posts requests, tracks responses, confirms donations |
| **Admin** | System administrator |
| **Wave** | Timed alert dispatch to donors within a radius |
| **Alert** | One notification to one donor for one Blood Request |
| **Eligibility** | Can donate if 90-day cooldown has passed |
| **Verification Status** | `verified` or `unverified` (set by hospital only) |

---

## 4. Auth & security

### Donor (phone + OTP)

| Route | Purpose |
|-------|---------|
| `POST /auth/donor/otp/send` | Send 6-digit OTP to `+220XXXXXXX` |
| `POST /auth/donor/otp/verify` | Verify OTP → return `{ token, donor }` |
| `POST /auth/donor/logout` | Revoke token |

- OTP valid **5 minutes**, max **3 attempts**
- Rate limit: **1 OTP per 60 seconds** per phone; **3/min** on OTP endpoints
- No passwords for donors

### Hospital staff (email + password)

| Route | Purpose |
|-------|---------|
| `POST /auth/staff/login` | Returns `{ token, staff }` |
| `POST /auth/staff/logout` | Revoke token |

- Pre-seeded accounts per hospital for demo

### Admin (email + password)

| Route | Purpose |
|-------|---------|
| `POST /auth/admin/login` | Returns `{ token, admin }` |
| `POST /auth/admin/logout` | Revoke token |

- Roles: `super_admin` (full CRUD) | `moh_viewer` (read-only stats)

### Middleware

- Verify JWT on all protected routes
- Attach actor type (`donor` | `staff` | `admin`) and enforce scope
- Rate limits: public 60/min/IP; authenticated 120/min/user
- Twilio webhooks: validate signature

### Standard response envelope

**Success:**
```json
{ "data": { }, "meta": { "page": 1, "per_page": 20, "total": 134 } }
```

**Error:**
```json
{
  "error": {
    "code": "VALIDATION_FAILED",
    "message": "Human-readable summary",
    "details": { "field_name": ["reason"] }
  }
}
```

**Error codes (fixed set):**  
`VALIDATION_FAILED`, `UNAUTHENTICATED`, `FORBIDDEN`, `NOT_FOUND`, `CONFLICT`, `RATE_LIMITED`, `SERVER_ERROR`, `OTP_EXPIRED`, `OTP_INVALID`

---

## 5. API surface (MVP — OpenAPI authoritative)

Full spec: [`docs/giveblood_openapi.yaml`](docs/giveblood_openapi.yaml)

> **Note:** PRDs use prefixes like `/api/hospital/*`. The **flat OpenAPI paths below are authoritative**. Scope is enforced server-side by token type.

### Auth
```
POST   /auth/donor/otp/send
POST   /auth/donor/otp/verify
POST   /auth/donor/logout
POST   /auth/staff/login
POST   /auth/staff/logout
POST   /auth/admin/login
POST   /auth/admin/logout
```

### Donors
```
POST   /donors                          # Register (before OTP verify)
GET    /donors/me
PUT    /donors/me
PUT    /donors/me/availability
GET    /donors/me/donations
```

### Blood requests (staff)
```
POST   /requests
GET    /requests
GET    /requests/{id}
PUT    /requests/{id}/status
POST   /requests/{id}/expand            # Manual next-wave trigger
```

### Donor-facing requests
```
GET    /donor/requests/active
GET    /donor/requests/{id}
POST   /donor/requests/{id}/respond
```

### Responses (staff)
```
GET    /requests/{id}/responses
PUT    /responses/{id}/arrived
PUT    /responses/{id}/donated
```

### Verification & inventory
```
PUT    /donors/{id}/verify
GET    /hospitals/{id}/inventory
PUT    /hospitals/{id}/inventory
```

### Public
```
GET    /centres                         # Donation centre list
```

### Admin
```
GET    /admin/stats/overview
GET    /admin/stats/inventory
GET    /admin/donors
PUT    /admin/donors/{id}/status
GET    /admin/hospitals
GET    /admin/hospitals/{id}/staff
POST   /admin/hospitals/{id}/staff
GET    /admin/requests
PUT    /admin/requests/{id}/cancel
```

### Webhooks
```
POST   /webhooks/twilio/inbound         # Inbound SMS (YES/NO/STOP/STATUS)
```

---

## 6. Data models (MySQL tables)

Source: [`docs/GiveBlood_Shared_Domain_Doc.md`](docs/GiveBlood_Shared_Domain_Doc.md) §6

### `donors`
- `id`, `name`, `phone` (unique, `+220` + 7 digits), `blood_type`, `age` (18–65), `gender`, `city`
- `latitude`, `longitude` (nullable — fallback to city center)
- `is_verified`, `is_available`, `notification_pref` (`sms` | `whatsapp` | `both`)
- `last_donation_date`, `next_eligible_date` (auto: last + 90 days), `total_donations`
- `otp_code`, `otp_expires_at`, `created_at`, `updated_at`

### `blood_requests`
- `id`, `hospital_id`, `staff_id`, `blood_type` (includes `any`), `units_needed`, `units_fulfilled`
- `urgency` (`critical` | `urgent` | `routine`), `status` (`open` | `partially_fulfilled` | `fulfilled` | `cancelled` | `expired`)
- `patient_notes` (**internal only — never expose to donors**)
- `contact_name`, `contact_phone`
- `current_wave`, `wave_1_sent_at`, `wave_2_sent_at`, `wave_3_sent_at`
- `expires_at` (critical +2hr, urgent +8hr, routine +48hr), `created_at`, `updated_at`

### `donor_responses`
- `id`, `blood_request_id`, `donor_id` (unique pair)
- `status` (`accepted` | `declined` | `no_response`)
- `responded_at`, `arrived_at`, `donated_at`, `created_at`

### `hospitals`
- `id`, `name`, `city`, `region`, `latitude`, `longitude`, `phone`, `operating_hours`, `is_active`

### `hospital_staff`
- `id`, `hospital_id`, `name`, `email` (unique), `password` (bcrypt), `phone`, `role` (`admin` | `staff`), `is_active`

### `blood_inventory`
- `id`, `hospital_id`, `blood_type`, `units_available`, `threshold_low` (default 3), `threshold_critical` (default 1)
- `updated_by`, `updated_at`
- Unique on `(hospital_id, blood_type)`
- Computed status: 0 = `empty`, ≤ critical = `critical`, ≤ low = `low`, else `ok`

### `notification_logs`
- `id`, `donor_id`, `blood_request_id`, `channel` (`sms` | `whatsapp` | `push`)
- `type` (`emergency_alert`, `response_confirm`, `request_update`, `donation_confirm`, `eligibility_reminder`, `welcome`, `otp`)
- `recipient_phone`, `message_body`, `status` (`queued` | `sent` | `delivered` | `failed`)
- `provider_message_id`, `sent_at`, `delivered_at`, `created_at`

### `alert_waves`
- `id`, `blood_request_id`, `wave_number` (1–3), `radius_km`, `donors_alerted`
- `status` (`pending` | `dispatched` | `cancelled`)
- `scheduled_at`, `dispatched_at`, `created_at`

### `admins`
- `id`, `name`, `email`, `password` (bcrypt), `role` (`super_admin` | `moh_viewer`), `is_active`

### `system_settings` (future — not in OpenAPI MVP)
- Key/value pairs for wave radii, delays, thresholds, SMS provider, etc.

---

## 7. Blood type compatibility matrix

Both backend matching queries and frontend display use this identically:

```
Patient needs → Compatible donor types:

A+  → [A+, A-, O+, O-]
A-  → [A-, O-]
B+  → [B+, B-, O+, O-]
B-  → [B-, O-]
AB+ → [A+, A-, B+, B-, AB+, AB-, O+, O-]   (universal recipient)
AB- → [A-, B-, AB-, O-]
O+  → [O+, O-]
O-  → [O-]                                  (universal donor)
any → [A+, A-, B+, B-, AB+, AB-, O+, O-]   (critical emergency)
```

---

## 8. Matching algorithm & wave dispatch

When a hospital creates a Blood Request:

1. **Determine compatible blood types** from the matrix above
2. **Query donors** WHERE:
   - `blood_type IN (compatible_types)`
   - `is_available = true`
   - Eligible: `next_eligible_date IS NULL OR next_eligible_date <= today`
   - No decline in last **2 hours** (alert fatigue)
3. **Sort:** verified donors first, then **haversine distance** from hospital
4. **Send alerts in waves** (BullMQ delayed jobs):

| Wave | Radius | Delay (Critical) | Delay (Urgent) | Delay (Routine) |
|------|--------|------------------|----------------|-----------------|
| 1 | 5 km | Immediate | Immediate | Immediate |
| 2 | 15 km | +15 min | +30 min | +1 hour |
| 3 | National | +30 min | +1 hour | +2 hours |

5. **On fulfill/cancel:** remove pending BullMQ jobs; set wave status `cancelled`
6. **Timestamps:** populate `wave_{n}_sent_at` at **dispatch time**, not scheduled time
7. **Manual expand:** `POST /requests/{id}/expand` triggers next wave early

### Node.js implementation flow

```
BloodRequestCreated (service hook)
        │
        ▼
  Enqueue Wave 1 job (immediate)
        │
        ├── Query matching donors in radius
        ├── Create DonorResponse rows (no_response)
        ├── Enqueue SendDonorAlert jobs (SMS / WhatsApp / Push per pref)
        └── Schedule Wave 2 job with BullMQ delay
                │
                └── Repeat for Wave 3 unless fulfilled/cancelled
```

---

## 9. Notifications engine

Source: [`docs/PRDs/GiveBlood_PRD_04_Notifications_Engine.md`](docs/PRDs/GiveBlood_PRD_04_Notifications_Engine.md)

### Channels (priority order)

1. **SMS** (Twilio / Africell) — works on every phone, no internet required
2. **WhatsApp** (Cloud API) — one-way templates for MVP
3. **Web Push** — PWA only, best-effort (no retry per PRD)

### Outbound SMS templates

**Registration welcome:**
```
Welcome to GiveBlood! You're registered as [blood_type]. We'll alert you when someone needs your blood. Reply STOP to unsubscribe.
```

**Emergency alert:**
```
URGENT: [blood_type] blood needed at [hospital], [city]. Reply YES to donate or NO. Info: giveblood.gm/r/[id]
```

**Response confirmation (YES):**
```
Thank you! Please head to [hospital], [city]. Contact [staff_name] at [phone]. Show this SMS at the blood bank.
```

**Eligibility reminder:**
```
You're eligible to donate blood again! Visit your nearest centre: giveblood.gm/centres
```

**Donation thank-you:**
```
Thank you for donating blood at [hospital]! You've helped save a life. You'll be eligible again after [next_eligible_date]. - GiveBlood
```

### Inbound SMS webhook

`POST /webhooks/twilio/inbound`

```
1. Lookup donor by phone (From)
2. Find active pending alerts for this donor
3. Parse body:
   YES / Y / 1 / AVAILABLE  → status = accepted
   NO  / N / 0 / CANT       → status = declined
   STOP / UNSUBSCRIBE       → deactivate donor
   STATUS                   → reply with eligibility info
   else                     → "Reply YES to donate or NO to decline. Text STOP to unsubscribe."
4. Emit DonorAccepted / DonorDeclined event
5. Send confirmation SMS on YES
```

Validate Twilio request signature before processing.

### Web Push (not yet in OpenAPI — build when frontend Phase 1 merges)

**Subscription endpoints (planned):**
- `POST /donor/push/subscriptions` — body `{ endpoint, keys: { p256dh, auth }, user_agent }` → `{ id, endpoint_hash }`
- `DELETE /donor/push/subscriptions` — clear all subscriptions for donor

**VAPID:** private key on backend (`web-push`); public key in frontend env `NEXT_PUBLIC_VAPID_PUBLIC_KEY`

**Push payload JSON (backend must send exactly this shape):**
```json
{
  "type": "emergency_alert",
  "title": "URGENT: O- needed nearby",
  "body": "Edward Francis Small Hospital — 3 km away",
  "url": "/requests/42",
  "request_id": 42,
  "urgency": "critical",
  "tag": "request-42"
}
```

Types: `emergency_alert` | `response_confirm` | `request_update` | `donation_confirm` | `eligibility_reminder` | `welcome`

### Architecture diagram

```
Blood Request Created
        │
        ▼
┌─────────────────┐
│  BullMQ Queue   │
│  (Redis)        │
└────────┬────────┘
         │
         ├── Wave 1 Job (immediate)
         │      ├── SendDonorAlert → Twilio SMS
         │      ├── SendDonorAlert → WhatsApp Cloud API
         │      └── SendDonorAlert → web-push
         │
         ├── Wave 2 Job (delayed)
         └── Wave 3 Job (delayed)

Inbound SMS (Twilio Webhook → Express)
         │
         ▼
   Parse & Route → Update DonorResponse → Notify hospital
```

---

## 10. Domain events & scheduled jobs

Implement as service-layer hooks (same names as Shared Doc §10):

| Event | Trigger | Actions |
|-------|---------|---------|
| `BloodRequestCreated` | Staff submits request | Dispatch Wave 1; refresh admin stats |
| `WaveDispatched` | Wave job runs | Send alerts; schedule next wave |
| `DonorAccepted` | Inbound YES or app respond | Update response; send confirmation SMS |
| `DonorDeclined` | Inbound NO or app respond | Update response |
| `DonationConfirmed` | Staff marks donated | Update donor eligibility; send thank-you SMS |
| `BloodRequestFulfilled` | Units met | Cancel pending waves; notify remaining accepted donors |
| `BloodRequestExpired` | Cron past `expires_at` | Set status `expired` |
| `DonorRegistered` | OTP verified | Send welcome SMS |

### Cron jobs (node-cron worker)

- **Eligibility reminders:** daily check — donors where `next_eligible_date = today` → send SMS
- **Request expiry:** every minute — open requests past `expires_at` → status `expired`

---

## 11. Demo seed data

Backend seeds on boot. Both teams rely on this — do not hardcode other test data.

Source: Shared Doc §14

### Accounts

| Email / Phone | Password | Role |
|---------------|----------|------|
| `admin@giveblood.gm` | `password` | Super Admin |
| `staff@efsth.gm` | `password` | Staff, EFSTH |
| `staff@brikama.gm` | `password` | Staff, Brikama District |
| `admin@efsth.gm` | `password` | Hospital Admin, EFSTH |

### Data volumes

- **50 donors** — spread across cities and blood types; 30 verified, 20 unverified; 10 with past donations
- **11 hospitals** — real Gambian transfusion centres with coordinates
- **5 sample Blood Requests** — varied statuses and responses
- **Full inventory** — random stock at all hospitals
- Donor phones: `+220 7XX XXXX` format

### City-center coordinates (geolocation fallback)

Seed coordinates for: Banjul, Serrekunda, Bakau, Brikama, Farafenni, Basse, Soma, Bansang, Janjanbureh, Georgetown, Kerewan, Mansakonko.  
**Must match** frontend geolocation fallback values.

### System settings (when built)

```
eligibility_period_days     = 90
wave_1_radius_km            = 5
wave_2_radius_km            = 15
wave_2_delay_critical_min   = 15
wave_2_delay_urgent_min     = 30
wave_2_delay_routine_min    = 60
wave_3_delay_critical_min   = 30
wave_3_delay_urgent_min     = 60
wave_3_delay_routine_min    = 120
stock_threshold_low         = 3
stock_threshold_critical    = 1
```

---

## 12. Open backend dependencies

These are **not yet in OpenAPI** but flagged by the frontend plans. Build when the consuming UI needs them.

### Donor app
- [ ] `GET /donor/requests/history` — past responses for profile page
- [ ] City-center coordinates in seed (coordination with frontend)

### Hospital portal
- [ ] `GET /hospital/donors` or staff-scoped donor search (PRD §3.5 Donor Directory)
- [ ] `POST /hospital/donors/{id}/sms` — fair-use gated direct SMS
- [ ] Optional: hospital-scoped "today's stats" endpoint
- [ ] Inventory items must include `threshold_low`, `threshold_critical`, computed `status`

### Admin dashboard
- [ ] `GET /admin/stats/registrations` — signups over time
- [ ] `GET /admin/stats/blood-types`, `GET /admin/stats/fulfillment`
- [ ] `GET /admin/donors/{id}`, `PUT /admin/donors/{id}`, `GET /admin/donors/export`
- [ ] `POST /admin/hospitals`, `PUT /admin/hospitals/{id}`
- [ ] `PUT /admin/staff/{id}` — edit / deactivate staff
- [ ] `GET /admin/hospitals/{id}/requests`, `GET /admin/requests/{id}`
- [ ] Date-range + urgency filters on `GET /admin/requests`
- [ ] Full settings: `GET|PUT /admin/settings`, admin CRUD
- [ ] `donors_by_region` on overview stats (currently by city only)

### Web push
- [ ] `POST /donor/push/subscriptions`, `DELETE /donor/push/subscriptions`
- [ ] VAPID key pair; public key to frontend build env
- [ ] Push payload contract (§9 above)

---

## 13. MVP cuts & Phase 2

**In MVP (Node.js backend):**
- REST API per OpenAPI
- OTP auth, staff/admin login
- Matching + 3-wave dispatch via BullMQ
- SMS outbound + inbound webhook
- WhatsApp one-way templates
- Inventory CRUD
- Admin stats (partial — see §12 gaps)

**Deferred to Phase 2:**
- WebSockets / Socket.io (frontend polls every 15s for MVP)
- Real-time Laravel Reverb equivalent
- Campaign management, PDF/Excel exports
- MoH custom dashboards, audit logs viewer
- Notification template editor UI
- USSD channel
- SMS shortcode registration (`JOIN A+`) — MVP uses app registration
- Delivery receipt / read-state tracking
- Multi-tenant

---

## 14. Non-functional targets

| Concern | Target |
|---------|--------|
| Alert delivery | < 10 seconds from request creation to SMS received |
| OTP delivery | < 5 seconds |
| Request tracking | < 15 seconds for response to appear (polling) |
| Wave dispatch accuracy | Wave 2 fires within 30s of scheduled time |
| Dashboard stats cache | 5 minutes (Redis) |
| Donor list pagination | 25 per page, max 100 |

---

## 15. Privacy & security rules

- `patient_notes` on Blood Requests — **never** expose to donors or public API
- Donor phone numbers — never shown to other donors
- Hospital staff see names + blood types; full phone only in direct-contact flow
- No PII in application logs — scrub phone numbers
- Haversine formula for distance; donor GPS optional (city-center fallback)

---

## 16. Reference documents

| Document | Path | Purpose |
|----------|------|---------|
| OpenAPI contract | [`docs/giveblood_openapi.yaml`](docs/giveblood_openapi.yaml) | Authoritative routes + schemas |
| Shared Domain Doc | [`docs/GiveBlood_Shared_Domain_Doc.md`](docs/GiveBlood_Shared_Domain_Doc.md) | Entities, rules, seed data |
| Donor PRD | [`docs/PRDs/GiveBlood_PRD_01_Donor_App.md`](docs/PRDs/GiveBlood_PRD_01_Donor_App.md) | Donor flows + SMS copy |
| Hospital PRD | [`docs/PRDs/GiveBlood_PRD_02_Hospital_Portal.md`](docs/PRDs/GiveBlood_PRD_02_Hospital_Portal.md) | Matching algorithm detail |
| Admin PRD | [`docs/PRDs/GiveBlood_PRD_03_Admin_Dashboard.md`](docs/PRDs/GiveBlood_PRD_03_Admin_Dashboard.md) | Admin endpoints + settings |
| Notifications PRD | [`docs/PRDs/GiveBlood_PRD_04_Notifications_Engine.md`](docs/PRDs/GiveBlood_PRD_04_Notifications_Engine.md) | Queue + webhook architecture |
| Frontend plans | [`docs/plans/`](docs/plans/) | What the Next.js apps consume |
| Design system | [`docs/GiveBlood_Design_System_Lite.md`](docs/GiveBlood_Design_System_Lite.md) | UI tokens (frontend) |

---

## 17. Demo user journeys (read along)

These are the flows the hackathon demo must support:

**G1 — Donor registers:** Open app → register (name, phone, blood type, age, gender, city) → SMS OTP → dashboard.

**G2 — Hospital posts request:** Staff login → New Blood Request → matching fires → Wave 1 alerts sent.

**G3 — Donor responds:** SMS "Reply YES or NO" → donor replies YES → confirmation SMS with hospital address → hospital tracking shows "Available".

**G4 — Hospital confirms donation:** Staff confirms arrival → confirms donation → donor eligibility updates → thank-you SMS.

**G5 — Inventory:** Staff updates blood stock → status colors update (empty/critical/low/ok).

**G6 — Admin dashboard:** Admin login → national stats, donor list, hospital list, request list.

**G7 — Eligibility reminder:** 90 days after donation → cron sends "You're eligible again!" SMS.
