# GiveBlood, Shared Domain Doc

**Audience:** Both teams (Frontend + Backend).
**Purpose:** Single source of truth for language, domain model, contexts, and contracts. Everything else (PRDs, OpenAPI, Design System) references this document.
**Status:** v1.0, live during build, amendments via PR only.
**Owner:** Jasseh (Chief Software Architect).

> **Rule:** If a term, field, or flow in code disagrees with this doc, this doc wins. Propose changes here first, then code.

---

## 1. Product Summary

GiveBlood is a blood donor matching platform for The Gambia. It maintains a registry of voluntary blood donors, enables hospitals to post emergency blood requests, matches compatible donors by blood type and proximity, alerts them via SMS/WhatsApp/Push in timed waves, and provides hospitals with response tracking, inventory management, and donor verification. It also provides a national admin dashboard for the Ministry of Health.

**North-star metric for the weekend:** A hospital posts an emergency request and a compatible donor 3km away receives an SMS within 10 seconds.

---

## 2. Ubiquitous Language (Glossary)

Both teams MUST use these exact terms in code, UI copy, PR titles, and conversation. No synonyms.

| Term | Definition |
|------|-----------|
| **Donor** | A registered blood donor. The primary public user. Never call it "user", "member", "volunteer", or "person" in code. |
| **Blood Request** | A hospital's formal request for blood of a specific type and urgency. The root entity for the matching flow. Never "order", "demand", or "alert". |
| **Donor Response** | A donor's reply to a Blood Request: `accepted`, `declined`, or `no_response`. Never "answer" or "RSVP". |
| **Hospital** | A blood transfusion centre. Has staff accounts, inventory, and posts Blood Requests. |
| **Hospital Staff** | User persona who posts requests, tracks responses, confirms donations. Tied to a Hospital. |
| **Admin** | System administrator. Manages hospitals, staff, donors, and views national analytics. |
| **Blood Type** | One of: `A+`, `A-`, `B+`, `B-`, `AB+`, `AB-`, `O+`, `O-`, `unknown`. |
| **Urgency** | Priority level of a Blood Request: `critical` (<1hr), `urgent` (<4hr), `routine` (<24hr). |
| **Wave** | A timed alert dispatch to donors within a specific radius. Waves expand over time. |
| **Alert** | A single notification sent to a single donor for a single Blood Request. |
| **Donation** | A confirmed, completed blood donation. Updates the donor's eligibility. |
| **Eligibility** | Whether a donor can donate. Based on 90-day cooldown from last donation. |
| **Verification Status** | Whether a donor's blood type has been confirmed by a hospital: `verified` or `unverified`. |
| **Notification Dispatch** | A single outbound message (SMS, WhatsApp, or Push) tied to one Alert or system event. |
| **Donation Centre** | Synonym for Hospital in public-facing UI. Code uses `Hospital`. |
| **Inventory** | Current blood stock levels at a hospital, by blood type. |

---

## 3. Personas

| Persona | Goals | Primary Context |
|---------|-------|----------------|
| **Donor** | Register, receive alerts, respond, track donations | Donor Management, Matching |
| **Hospital Staff** | Post requests, track responses, confirm donations, manage inventory | Request Management, Inventory |
| **Admin** | National analytics, manage hospitals/staff/donors, system config | Administration |

---

## 4. Bounded Contexts

Each context is a self-contained module with its own vocabulary, tables, and endpoints.

| # | Context | Responsibility | Aggregate Root(s) |
|---|---------|---------------|-------------------|
| C1 | **Donor Management** | Register donors, manage profiles, track eligibility | `Donor` |
| C2 | **Request Management** | Create Blood Requests, track status, manage responses | `BloodRequest` |
| C3 | **Matching & Dispatch** | Find compatible donors, send wave-based alerts | `AlertWave` |
| C4 | **Notification** | Dispatch SMS/WhatsApp/Push, handle inbound SMS replies | `NotificationLog` |
| C5 | **Inventory** | Track blood stock levels per hospital | `BloodInventory` |
| C6 | **Administration** | Dashboards, user management, settings | Read models across C1-C5 |
| C7 | **Identity & Access** | Auth (OTP for donors, email/password for staff/admin) | `Donor`, `HospitalStaff`, `Admin` |

**Frontend module boundary mirrors these contexts.** Next.js route groups map 1:1.

---

## 5. Context Map (Interactions)

```
    +------------------+
    | C7 Identity &    |<-----------+ (gates all contexts)
    | Access           |            |
    +------------------+            |
                                    |
    +------------------+  request   +--------------------+
    | C2 Request       |----------->| C3 Matching &      |
    |    Management    |            |    Dispatch         |
    +------------------+            +--------------------+
           ^                               |
           | response                      | sends alerts
           |                               v
    +------------------+            +--------------------+
    | C1 Donor         |<-----------| C4 Notification    |
    |    Management    |  alerts    +--------------------+
    +------------------+
           |
           | donation confirmed
           v
    +------------------+
    | C5 Inventory     |
    +------------------+

    +------------------+     reads from C1-C5
    | C6 Administration|<----+
    +------------------+
```

**Key rule:** Contexts talk via domain events or explicit APIs, not shared DB tables.

---

## 6. Aggregate Roots & Invariants

### 6.1 `Donor` (C1 Donor Management)

**Fields (MVP):**
- `id` (bigint, PK)
- `name` (string)
- `phone` (string, unique, E.164 format: +220XXXXXXX)
- `blood_type` (enum: A+, A-, B+, B-, AB+, AB-, O+, O-, unknown)
- `age` (integer)
- `gender` (enum: male, female)
- `city` (string)
- `latitude` (decimal, nullable)
- `longitude` (decimal, nullable)
- `is_verified` (boolean, default false)
- `is_available` (boolean, default true)
- `notification_pref` (enum: sms, whatsapp, both; default both)
- `last_donation_date` (date, nullable)
- `next_eligible_date` (date, nullable, auto: last_donation + 90 days)
- `total_donations` (integer, default 0)
- `otp_code` (string, nullable)
- `otp_expires_at` (timestamp, nullable)
- `created_at`, `updated_at`

**Invariants:**
1. `phone` is unique and must be a valid Gambian number (+220 + 7 digits).
2. `age` must be 18-65 at registration.
3. `next_eligible_date` is auto-calculated: `last_donation_date + 90 days`.
4. A donor is eligible if `next_eligible_date` is null OR <= today.
5. `is_verified` can only be set to true by a hospital staff action, never by the donor.
6. OTP valid for 5 minutes, max 3 verification attempts.

### 6.2 `BloodRequest` (C2 Request Management)

**Fields:**
- `id` (bigint, PK)
- `hospital_id` (fk)
- `staff_id` (fk)
- `blood_type` (enum, includes `any` for critical emergencies)
- `units_needed` (integer, 1-10)
- `units_fulfilled` (integer, default 0)
- `urgency` (enum: critical, urgent, routine)
- `status` (enum: open, partially_fulfilled, fulfilled, cancelled, expired)
- `patient_notes` (text, nullable, internal only)
- `contact_name` (string)
- `contact_phone` (string)
- `current_wave` (integer, default 1)
- `wave_1_sent_at`, `wave_2_sent_at`, `wave_3_sent_at` (timestamps, nullable)
- `expires_at` (timestamp, auto-set by urgency)
- `created_at`, `updated_at`

**Invariants:**
1. `units_fulfilled` cannot exceed `units_needed`.
2. When `units_fulfilled == units_needed`, status auto-transitions to `fulfilled`.
3. `expires_at` is auto-set: critical = +2hr, urgent = +8hr, routine = +48hr.
4. `patient_notes` is NEVER exposed to donors or public. Internal hospital use only.
5. `cancelled` and `fulfilled` are terminal states. No further transitions.
6. `expired` is set by a cron job when `expires_at` passes and status is still `open` or `partially_fulfilled`.

### 6.3 `DonorResponse` (C2 Request Management)

**Fields:**
- `id` (bigint, PK)
- `blood_request_id` (fk)
- `donor_id` (fk)
- `status` (enum: accepted, declined, no_response)
- `responded_at` (timestamp, nullable)
- `arrived_at` (timestamp, nullable, set by hospital staff)
- `donated_at` (timestamp, nullable, set by hospital staff)
- `created_at`

**Invariants:**
1. One response per donor per request. Unique constraint on `(blood_request_id, donor_id)`.
2. `arrived_at` can only be set if status is `accepted`.
3. `donated_at` can only be set if `arrived_at` is set.
4. When `donated_at` is set, donor's `last_donation_date`, `next_eligible_date`, and `total_donations` update.

### 6.4 `Hospital` (C2/C5)

**Fields:**
- `id` (bigint, PK)
- `name` (string)
- `city` (string)
- `region` (string)
- `latitude` (decimal)
- `longitude` (decimal)
- `phone` (string)
- `operating_hours` (string)
- `is_active` (boolean)
- `created_at`, `updated_at`

### 6.5 `HospitalStaff` (C7 Identity & Access)

**Fields:**
- `id` (bigint, PK)
- `hospital_id` (fk)
- `name` (string)
- `email` (string, unique)
- `password` (string, hashed)
- `phone` (string)
- `role` (enum: admin, staff)
- `is_active` (boolean)
- `created_at`, `updated_at`

### 6.6 `BloodInventory` (C5)

**Fields:**
- `id` (bigint, PK)
- `hospital_id` (fk)
- `blood_type` (enum)
- `units_available` (integer)
- `threshold_low` (integer, default 3)
- `threshold_critical` (integer, default 1)
- `updated_by` (fk -> hospital_staff)
- `updated_at`

**Invariants:**
1. Status auto-computed: 0 = `empty`, <= critical = `critical`, <= low = `low`, else `ok`.
2. One row per hospital per blood type. Unique constraint on `(hospital_id, blood_type)`.

### 6.7 `NotificationLog` (C4)

**Fields:**
- `id` (bigint, PK)
- `donor_id` (fk, nullable)
- `blood_request_id` (fk, nullable)
- `channel` (enum: sms, whatsapp, push)
- `type` (enum: emergency_alert, response_confirm, request_update, donation_confirm, eligibility_reminder, welcome, otp)
- `recipient_phone` (string)
- `message_body` (text)
- `status` (enum: queued, sent, delivered, failed)
- `provider_message_id` (string, nullable)
- `error_message` (text, nullable)
- `sent_at`, `delivered_at` (timestamps, nullable)
- `created_at`

### 6.8 `AlertWave` (C3)

**Fields:**
- `id` (bigint, PK)
- `blood_request_id` (fk)
- `wave_number` (integer: 1, 2, 3)
- `radius_km` (integer)
- `donors_alerted` (integer, default 0)
- `status` (enum: pending, dispatched, cancelled)
- `scheduled_at` (timestamp)
- `dispatched_at` (timestamp, nullable)
- `created_at`

### 6.9 `Admin` (C7)

**Fields:**
- `id` (bigint, PK)
- `name`, `email`, `password` (hashed)
- `role` (enum: super_admin, moh_viewer)
- `is_active` (boolean)
- `created_at`, `updated_at`

---

## 7. Blood Type Compatibility Matrix

This is a CRITICAL reference. The matching engine uses this to determine which donors can help which patients.

```
Patient needs -> Compatible donor blood types:

A+  -> [A+, A-, O+, O-]
A-  -> [A-, O-]
B+  -> [B+, B-, O+, O-]
B-  -> [B-, O-]
AB+ -> [A+, A-, B+, B-, AB+, AB-, O+, O-]  (universal recipient)
AB- -> [A-, B-, AB-, O-]
O+  -> [O+, O-]
O-  -> [O-]                                  (universal donor)
any -> [A+, A-, B+, B-, AB+, AB-, O+, O-]   (critical emergency, all types)
```

Both teams implement this identically. Backend uses it for matching queries. Frontend uses it for display (showing which types can help).

---

## 8. Wave Dispatch Configuration

| Wave | Radius | Delay (Critical) | Delay (Urgent) | Delay (Routine) |
|------|--------|-------------------|----------------|-----------------|
| 1 | 5 km | Immediate | Immediate | Immediate |
| 2 | 15 km | +15 min | +30 min | +1 hour |
| 3 | National | +30 min | +1 hour | +2 hours |

Backend implements via Laravel delayed queue jobs. Frontend displays wave status on the request tracking screen.

---

## 9. User Journeys (MVP)

These are the flows the hackathon demo must show. Each has an ID for cross-referencing.

### G1. Donor registers via phone + OTP
1. Donor opens `giveblood.gm`, taps "Register".
2. Fills: name, phone, blood type, age, gender, city.
3. Receives SMS OTP. Enters code.
4. Profile created. Dashboard shown.

### G2. Hospital posts emergency blood request
1. Hospital staff logs in (email/password).
2. Taps "New Blood Request".
3. Fills: blood type, units, urgency, contact name/phone.
4. Submits. Matching engine fires. Wave 1 alerts sent.

### G3. Donor receives alert and responds
1. Donor receives SMS: "URGENT: O+ blood needed at EFSTH. Reply YES or NO."
2. Donor replies YES.
3. Donor receives confirmation SMS with hospital address and contact.
4. Hospital's tracking screen shows donor as "Available".

### G4. Hospital confirms arrival and donation
1. Donor arrives at hospital.
2. Staff taps "Confirm Arrival" on the donor's response row.
3. After donation, staff taps "Confirm Donation".
4. Donor's record updates: last_donation_date, next_eligible_date, total_donations.
5. Donor receives "Thank you" SMS.

### G5. Hospital manages blood inventory
1. Staff opens Inventory screen.
2. Updates units for each blood type.
3. Color-coded status auto-updates (green/amber/red).

### G6. Admin views national dashboard
1. Admin logs in.
2. Sees: total donors, active requests, national blood stock heatmap, fulfillment rates.
3. Can drill into hospitals, donors, requests.

### G7. Donor receives eligibility reminder
1. 90 days after last donation, cron fires.
2. Donor receives SMS: "You're eligible to donate again!"

---

## 10. Domain Events

| Event | Trigger | Subscribers |
|-------|---------|-------------|
| `BloodRequestCreated` | Staff submits request | Matching (dispatch Wave 1), Admin (stat refresh) |
| `WaveDispatched` | Wave timer fires | Notification (send alerts), schedule next wave |
| `DonorAccepted` | Donor replies YES | Request Management (update response), Notification (send confirmation to donor), Hospital (real-time update) |
| `DonorDeclined` | Donor replies NO | Request Management (update response) |
| `DonationConfirmed` | Staff confirms donation | Donor Management (update eligibility), Inventory (prompt stock update), Notification (send thank you) |
| `BloodRequestFulfilled` | All units received | Matching (cancel pending waves), Notification (notify remaining accepted donors) |
| `BloodRequestExpired` | Cron, expires_at passed | Request Management (update status) |
| `DonorRegistered` | OTP verified | Notification (send welcome SMS) |

Implementation: Laravel Events + Listeners. Not exposed in API.

---

## 11. API Contract Outline

Full spec lives in `openapi.yaml` (separate doc). This is the high-level shape both teams agree to **before writing code**.

### Base URL
- Dev: `http://localhost:8000/api/v1`
- Staging: `https://giveblood-api.{deploy-host}/api/v1`

### Auth
- **Donors:** `POST /auth/donor/otp/send` + `POST /auth/donor/otp/verify` -> `{ token, donor }`
- **Hospital Staff:** `POST /auth/staff/login` (email/password) -> `{ token, staff }`
- **Admin:** `POST /auth/admin/login` (email/password) -> `{ token, admin }`
- All non-public endpoints: `Authorization: Bearer {token}`

### Endpoint groups

| Group | Endpoints | Auth |
|-------|-----------|------|
| Auth (Donor) | `POST /auth/donor/otp/send`, `POST /auth/donor/otp/verify`, `POST /auth/donor/logout` | Public / Bearer |
| Auth (Staff) | `POST /auth/staff/login`, `POST /auth/staff/logout` | Public / Bearer |
| Auth (Admin) | `POST /auth/admin/login`, `POST /auth/admin/logout` | Public / Bearer |
| Donors | `POST /donors`, `GET /donors/me`, `PUT /donors/me`, `PUT /donors/me/availability` | Donor |
| Blood Requests | `POST /requests`, `GET /requests`, `GET /requests/{id}`, `PUT /requests/{id}/status`, `POST /requests/{id}/expand` | Staff |
| Donor Requests | `GET /donor/requests/active`, `GET /donor/requests/{id}`, `POST /donor/requests/{id}/respond` | Donor |
| Responses | `GET /requests/{id}/responses`, `PUT /responses/{id}/arrived`, `PUT /responses/{id}/donated` | Staff |
| Donor Verification | `PUT /donors/{id}/verify` | Staff |
| Inventory | `GET /hospitals/{id}/inventory`, `PUT /hospitals/{id}/inventory` | Staff |
| Centres | `GET /centres` | Public |
| Admin Stats | `GET /admin/stats/overview`, `GET /admin/stats/inventory`, `GET /admin/stats/fulfillment` | Admin |
| Admin Donors | `GET /admin/donors`, `PUT /admin/donors/{id}/status` | Admin |
| Admin Hospitals | `GET /admin/hospitals`, `POST /admin/hospitals`, `PUT /admin/hospitals/{id}` | Admin |
| Admin Staff | `GET /admin/hospitals/{id}/staff`, `POST /admin/hospitals/{id}/staff` | Admin |
| Admin Requests | `GET /admin/requests`, `PUT /admin/requests/{id}/cancel` | Admin |
| Webhooks | `POST /webhooks/twilio/inbound` | Twilio signature |

### Standard response envelope

**Success:**
```json
{
  "data": { ... } | [ ... ],
  "meta": { "page": 1, "per_page": 20, "total": 134 }
}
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

### Error codes (fixed set)
`VALIDATION_FAILED`, `UNAUTHENTICATED`, `FORBIDDEN`, `NOT_FOUND`, `CONFLICT`, `RATE_LIMITED`, `SERVER_ERROR`, `OTP_EXPIRED`, `OTP_INVALID`

### Pagination
Offset-based: `?page=1&per_page=20`. Default `per_page=20`, max `100`.

### Timestamps
ISO 8601 UTC, always. e.g., `2026-04-18T14:32:00Z`.

### IDs
Bigint auto-increment. No UUIDs for MVP (simpler, faster).

---

## 12. Cross-Cutting Concerns

### Security
- Donor auth: OTP via SMS (Twilio/Brevo). No passwords.
- Staff/Admin auth: email + password via Sanctum.
- Rate limits: OTP endpoints 3/min per phone, public endpoints 60/min per IP, authenticated 120/min per user.
- Twilio webhooks validated via signature.
- No PII in logs. Scrub phone numbers.

### Privacy
- `patient_notes` on Blood Requests is NEVER exposed to donors.
- Donor phone numbers are NEVER shown to other donors.
- Hospital staff see donor names and blood types, but not full phone numbers (last 4 digits only in UI, full number in direct contact flow).

### Geolocation
- Haversine formula for distance calculations.
- Donor GPS optional at registration. Falls back to city-center coordinates.
- City-center coordinates seeded for: Banjul, Serrekunda, Bakau, Brikama, Farafenni, Basse, Soma, Bansang, Janjanbureh, Georgetown, Kerewan, Mansakonko.

### Localization
- MVP: English only.
- All user-facing strings centralized in the frontend (`messages.ts`) for future i18n.

### Accessibility
- Color contrast AA minimum.
- All form fields labeled. Error messages tied to fields via aria-describedby.
- Minimum 44x44px touch targets on mobile.

---

## 13. Non-Functional Requirements

| Concern | Target |
|---------|--------|
| Mobile viewport | Works on 360px width, tested |
| Alert delivery time | < 10 seconds from request creation to SMS received |
| Request tracking latency | < 15 seconds for response to appear (polling) |
| OTP delivery | < 5 seconds |
| Initial PWA load | < 3 seconds on 3G |
| Wave dispatch accuracy | Wave 2 fires within 30s of scheduled time |

---

## 14. Demo Data (Seeded)

Backend seeds on boot. Both teams rely on this. **Do not hardcode other test data.**

**Donors (50 seeded):**
- Spread across cities and blood types
- 30 verified, 20 unverified
- 10 with past donations (various eligibility states)
- Phone numbers: +220 7XX XXXX format

**Hospital Staff:**
- `staff@efsth.gm` / `password` (Staff, EFSTH)
- `staff@brikama.gm` / `password` (Staff, Brikama District)
- `admin@efsth.gm` / `password` (Hospital Admin, EFSTH)

**Admin:**
- `admin@giveblood.gm` / `password` (Super Admin)

**Hospitals:** 11 seeded (all Blood Transfusion centres), with real coordinates.

**Sample Blood Requests:** 5 pre-existing with varied statuses and responses.

**Inventory:** All 11 hospitals seeded with random stock levels.

---

## 15. Out of Scope (Say No To These)

- Blood delivery logistics (drones, couriers)
- Lab testing integration
- Cross-border donor matching (Senegal/ECOWAS)
- Paid blood donation (voluntary only, per WHO)
- Full WhatsApp chatbot (MVP is one-way notifications + inbound YES/NO via SMS)
- USSD gateway
- Email notifications
- Gamification (badges, leaderboard) - Phase 2
- Appointment scheduling for routine donations - Phase 2
- Donor health screening questionnaire - Phase 2
- PDF donation certificates - Phase 2

---

## 16. Open Questions

Track any ambiguity here. Resolve by end of Day 1 morning.

- [ ] SMS provider: Twilio or Brevo? (Default: Twilio, better webhooks for inbound SMS)
- [ ] WhatsApp Business Account: registered and templates approved? (Default: stub the dispatch for demo, log the intended message)
- [ ] Alphanumeric sender ID ("GiveBlood") registered with PURA? (Default: use Twilio default number for demo)
- [ ] Hospital real coordinates: verified? (Default: use Google Maps coordinates for the 11 centres)

---

## 17. Change Log

| Date | Version | Author | Change |
|------|---------|--------|--------|
| Day 1 AM | 1.0 | Jasseh | Initial version |

---

*This doc is the contract between teams. When you find a gap, open a PR against this file before you write code.*
