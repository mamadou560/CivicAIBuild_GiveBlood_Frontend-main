# Plan: GiveBlood Hospital Portal (Desktop-first Frontend)

> Source PRD: `docs/PRDs/GiveBlood_PRD_02_Hospital_Portal.md` (v1.0, MVP)
> Authoritative contract: `docs/GiveBlood_Shared_Domain_Doc.md` (wins over PRD and OpenAPI in conflicts)
> API contract: `docs/giveblood_openapi.yaml` (OpenAPI 3.1)
> Design system: `docs/GiveBlood_Design_System_Lite.md`
> Companion plan: `docs/plans/donor-app.md` (same repo, shares shell + API client)

This plan covers the Next.js hospital portal only. The Laravel backend is a separate workstream; this frontend consumes the API contract at `/api/v1`.

**Contract reconciliation.** The PRD §4 lists hospital-scoped routes like `/api/hospital/requests`. The OpenAPI contract is flatter: `/auth/staff/login`, `/requests`, `/requests/{id}/responses`, `/responses/{id}/arrived|donated`, `/donors/{id}/verify`, `/hospitals/{id}/inventory`. Per the Shared Doc rule, **the OpenAPI paths are authoritative**; scope is enforced server-side by the staff bearer token.

---

## Architectural decisions

Durable decisions that apply across all phases. Anything that contradicts these is a bug.

### Contract & terminology
- **Ubiquitous Language** (Shared Doc §2) is mandatory: `Hospital Staff`, `Blood Request`, `Donor Response` (`accepted` / `declined` / `no_response`), `Alert`, `Wave`, `Donation`, `Inventory`, `Verification Status`. Public-facing label for `Hospital` is "Donation Centre" in the donor app, but the hospital portal uses the staff-facing term "Hospital" directly.
- **API base URL**: `http://localhost:8000/api/v1` (dev) via `NEXT_PUBLIC_API_BASE_URL` — shared with donor app.
- **Response envelope**: success = `{ data, meta? }`, error = `{ error: { code, message, details } }`. Same fixed error codes as donor app.
- **Timestamps**: ISO 8601 UTC. **IDs**: bigint.

### Routes (App Router with hospital group)
```
src/app/
├── (donor)/              # existing, see donor-app.md
├── (hospital)/
│   ├── layout.tsx        # desktop shell: top bar + left nav
│   ├── login/            # /hospital/login (public, no guard)
│   ├── dashboard/        # /hospital/dashboard
│   ├── requests/
│   │   ├── page.tsx      # /hospital/requests (list)
│   │   ├── new/          # /hospital/requests/new
│   │   └── [id]/         # /hospital/requests/{id} (tracking)
│   └── inventory/        # /hospital/inventory
└── layout.tsx            # root: Inter font, toast provider, QueryClient
```

### Stack decisions
- **Types**: reuse `src/lib/api/types.ts` generated from `giveblood_openapi.yaml`. Already wired via postinstall.
- **HTTP client**: reuse the existing `openapi-fetch` wrapper (`src/lib/api/client.ts`). The same client talks to donor and staff endpoints; it attaches whichever bearer token is currently stored.
- **Token store**: two separate keys in `sessionStorage` — `giveblood.donor.token` and `giveblood.staff.token`. The client resolves which to send based on the active auth context. This lets a developer log in as both personas in the same browser (useful for the hackathon demo).
- **Server state**: TanStack Query v5. Polling cadence:
  - `/hospital/requests/{id}` detail + responses: **15s** (matches PRD §7 real-time budget)
  - `/hospital/dashboard` active requests + inventory summary: **15s**
  - `/hospital/requests` list and `/hospital/inventory`: on-demand, no polling
- **Forms**: React Hook Form + Zod. Same `mapApiErrorToForm` helper as donor app.
- **Auth**: Email + password via `POST /auth/staff/login`. Returns `{ token, staff, hospital }`. Token stored in React context + mirrored to `sessionStorage` under `giveblood.staff.token`. 401 from any staff-scoped call triggers a redirect to `/hospital/login` with a `returnTo` query param.
- **Hospital scope**: `hospital_id` is read from the logged-in staff's `hospital` object (returned on login). Every staff-scoped screen uses this; no hospital selector.
- **Error mapping**: same `ApiError` class + `mapApiErrorToForm` helper as donor app.
- **Mocks / dev**: extend existing MSW handlers to cover all staff endpoints behind `NEXT_PUBLIC_USE_MOCKS=true`. Fixtures match Shared Doc §14 seed.

### Design System (desktop-first)
- **Font**: Inter (shared with donor app).
- **Primary**: red-600 (`#DC2626`). Urgency: critical=red, urgent=amber, routine=sky. Always paired with a text label, never color-only.
- **Layout**: desktop-first, responsive down to tablet. Top bar with hospital name, logged-in staff name, and logout. Left nav: Dashboard / Requests / Inventory. Max content width `max-w-7xl`.
- **shadcn components** (reuse donor install set; no net-new primitives needed): button, input, label, form, dialog, dropdown-menu, card, badge, tabs, table, select, radio-group, skeleton, alert, sonner, switch, separator. Tables drive most of the portal.
- **Urgency + status badges**: reuse `<UrgencyBadge>` and add `<RequestStatusBadge>` (open, partially_fulfilled, fulfilled, cancelled, expired), `<ResponseStatusBadge>` (accepted, declined, no_response, arrived, donated), `<InventoryStatusBadge>` (empty, critical, low, ok).
- **Blood type badges**: reuse `<BloodTypeBadge>` (red-600 bg, white text). The "any" value renders as the text "Any type" outside a pill, not as a colored badge.
- **Icons**: Lucide only.
- **Motion**: functional only. No framer-motion, no gradients.

### Accessibility
- WCAG AA. Tables use proper header semantics, action buttons include `aria-label` for icon-only variants.

### Inventory status thresholds
- Computed **server-side** using `threshold_low` and `threshold_critical` returned per item (PRD §5 + Shared Doc). UI renders the status from the API, it does not recompute. If the API only returns counts, fall back to the Shared Doc defaults (0=Empty, ≤1=Critical, ≤3=Low, ≥5=OK). Confirmed with backend: thresholds ship in the item payload.

### Stats computation
- OpenAPI has no hospital-scoped "today's stats" endpoint. The dashboard computes `requests_posted_today`, `donors_responded_today`, `donations_completed_today` **client-side** from the paginated `GET /requests` list filtered to today. Acceptable for MVP given small daily volumes. Flagged as an open dependency for Phase 2.

---

## Phase 1: Portal shell & staff auth

**User stories**: (foundational — enables every other story)

### What to build

The `(hospital)` route group with a desktop shell (top bar + left nav) and public `/hospital/login`. Staff auth context (`staff`, `hospital`, `token`, `login`, `logout`) mirrors the donor context's shape but lives on a separate storage key so both personas can coexist in one browser session. `RequireStaffAuth` HOC guards every `/hospital/*` route except `/hospital/login` and redirects unauthenticated requests through login with return-URL resume.

Login is a single form: email + password → `POST /auth/staff/login`. On success, persists token and staff/hospital to context and sessionStorage, then lands on `/hospital/dashboard`. On `UNAUTHENTICATED`, surfaces "Invalid email or password" inline. On `RATE_LIMITED`, surfaces the cooldown inline. On any 401 from a protected call, clear tokens and bounce to login.

Extend the existing API client to read the staff token when the call is to a staff-scoped path. Extend MSW handlers with stubs for every staff endpoint the portal will touch (login, logout, requests CRUD + responses + arrived + donated, donor verify, inventory GET/PUT) so all downstream phases can develop against mocks.

Top bar shows hospital name (from login response), staff name, and a logout button that calls `POST /auth/staff/logout` then clears context. Left nav exposes Dashboard / Requests / Inventory with placeholder screens so navigation is fully traversable.

### Acceptance criteria

- [ ] `(hospital)` route group exists with desktop shell, top bar, and left nav
- [ ] `/hospital/login` authenticates via `POST /auth/staff/login` and persists the staff token under `giveblood.staff.token`
- [ ] Staff and donor tokens coexist in the same browser without colliding
- [ ] All `/hospital/*` routes except `/hospital/login` redirect to login when unauthenticated, preserving `returnTo`
- [ ] 401 on any staff-scoped request clears tokens and bounces to login
- [ ] Logout calls `POST /auth/staff/logout` and clears context + storage
- [ ] MSW handlers cover every staff endpoint listed in the Architectural decisions
- [ ] Dashboard / Requests / Inventory routes render placeholders and are reachable via the left nav

---

## Phase 2: Post a Blood Request + request detail skeleton

**User stories**:
- As hospital staff, I can post an emergency blood request specifying blood type, units needed, and urgency level

### What to build

`/hospital/requests/new` rendering a single-column desktop form: blood type dropdown (includes the "Any — Critical Emergency" option, which submits `any`), units needed (number, 1–10), urgency (radio group with critical/urgent/routine, each row showing the SLA text from PRD §3.3), patient notes (optional textarea, labelled "Internal"), contact name, contact phone. Zod validates units range, phone shape, and required fields before submit.

Submit calls `POST /requests`. On success, toast "Request posted, alerting donors" and redirect to `/hospital/requests/{id}`. On `VALIDATION_FAILED`, hydrate field errors via `mapApiErrorToForm`. On `RATE_LIMITED`, surface a cooldown banner above the form.

The request detail skeleton at `/hospital/requests/{id}` pulls `GET /requests/{id}` and renders request metadata only: `<UrgencyBadge>`, `<BloodTypeBadge>` (or "Any type" text), units needed vs fulfilled, `<RequestStatusBadge>`, posted-at relative time, contact name/phone, current wave and expires-at. Donor responses are stubbed empty at this phase — wired in Phase 3. Screen refetches every 15 seconds.

### Acceptance criteria

- [ ] All PRD §3.3 fields render with validation; "Any — Critical Emergency" submits `any`
- [ ] Successful submit creates the request and redirects to `/hospital/requests/{id}`
- [ ] `VALIDATION_FAILED` hydrates field errors; `RATE_LIMITED` surfaces inline
- [ ] Request detail pulls `GET /requests/{id}` and renders all metadata per the DS
- [ ] `any` blood type renders as "Any type" copy, not a colored badge
- [ ] Detail screen refetches every 15 seconds while open

---

## Phase 3: Donor responses, arrival, and donation confirmation

**User stories**:
- As hospital staff, I can view real-time responses from donors (who's available, who declined)
- As hospital staff, I can see estimated time for donors to arrive based on their distance
- As hospital staff, I can confirm a donor has arrived at the hospital
- As hospital staff, I can confirm a donation was completed (updates donor's record)

### What to build

On `/hospital/requests/{id}`, add the donor responses table below the metadata panel, fed by `GET /requests/{id}/responses`. Columns per PRD §3.4: donor name, blood type, `<VerificationBadge>`, distance (km), `<ResponseStatusBadge>` (available / declined / arrived / donated / no_response), ETA (derived client-side: distance ÷ 20 km/h average, rounded to the nearest 5 min, rendered only when status is `accepted` or `arrived`), row actions.

Row actions, contextual on response status:
- `accepted` → "Confirm Arrival" button → `PUT /responses/{id}/arrived`
- `arrived` → "Confirm Donation" button → `PUT /responses/{id}/donated`
- `declined` / `no_response` → no action
- `donated` → read-only "Completed" label

Above the table, a stats strip shows `{n} available | {n} declined | {n} no response`. A wave status banner renders the current wave and the countdown to the next wave (computed from `current_wave` + the `wave_*_sent_at` timestamps on the request).

All mutations optimistically update the local cache, then invalidate both the request and its responses query on settle. `CONFLICT` (already arrived / donated) locks the row and toasts. Polling is the same 15-second cadence established in Phase 2.

### Acceptance criteria

- [ ] Responses table renders all columns per PRD §3.4 and polls every 15s
- [ ] ETA renders only for `accepted` and `arrived` rows, using distance ÷ 20 km/h
- [ ] "Confirm Arrival" calls `PUT /responses/{id}/arrived` and flips the row to arrived
- [ ] "Confirm Donation" calls `PUT /responses/{id}/donated` and flips the row to donated
- [ ] Successful donation increments `units_fulfilled` on the request (reflected on the metadata panel via the refetch)
- [ ] `CONFLICT` responses lock the row and toast a friendly message
- [ ] Stats strip and wave-status banner render accurately from the API payload

---

## Phase 4: Request lifecycle + requests list

**User stories**:
- As hospital staff, I can see all active requests from my hospital
- As hospital staff, I can mark a request as fulfilled or cancel it
- (PRD §3.4) As hospital staff, I can manually trigger the next wave early

### What to build

Three actions on the `/hospital/requests/{id}` header:
- "Mark Fulfilled" → `PUT /requests/{id}/status` with `status: fulfilled`. Confirm via dialog showing `units_needed` vs `units_fulfilled`; warn if fulfilled < needed.
- "Cancel Request" → `PUT /requests/{id}/status` with `status: cancelled`. Confirm via dialog requiring a reason (client-side only, no API field). After cancel, the screen goes read-only.
- "Expand Search" → `POST /requests/{id}/expand`. Disabled once `current_wave >= 3`. Toasts "Wave {n} dispatching".

New `/hospital/requests` list screen: paginated table from `GET /requests` with a status filter (default: `open` + `partially_fulfilled`). Columns: posted-at, urgency badge, blood type, units (needed/fulfilled), status badge, response count, actions (View). Sort defaults to newest first. Page size 20. Active filter chip reflects PRD's "active requests" default view.

### Acceptance criteria

- [ ] Request detail exposes Mark Fulfilled, Cancel Request, and Expand Search actions
- [ ] Mark Fulfilled and Cancel Request confirm via dialog and persist via `PUT /requests/{id}/status`
- [ ] Cancelled / fulfilled requests render as read-only on reopening
- [ ] Expand Search is disabled at Wave 3 and toasts on dispatch otherwise
- [ ] `/hospital/requests` lists paginated requests with a status filter (default active) and sorts newest-first
- [ ] List row "View" action navigates to `/hospital/requests/{id}`

---

## Phase 5: Hospital dashboard

**User stories**:
- As hospital staff, I can see hospital-wide situational awareness at a glance (active requests, stock summary, today's activity)

### What to build

`/hospital/dashboard` rendering four sections in a two-column desktop grid:

1. **Header**: hospital name + city + `operating_hours` (from the logged-in hospital object).
2. **Active requests**: top 5 from `GET /requests?status=open` + `?status=partially_fulfilled`, each as a compact row (urgency badge, blood type, units needed, response count, time posted, "View" link). Polls every 15s. Empty state links to `/hospital/requests/new`.
3. **Blood stock summary**: mini table from `GET /hospitals/{hospital_id}/inventory` showing each type with units and `<InventoryStatusBadge>`. Critical/Empty types highlighted red. Polls every 15s. "Manage inventory" link to `/hospital/inventory`.
4. **Today's stats**: three tiles — requests posted today, donors responded today, donations completed today. Computed client-side by fetching one extra page of `GET /requests` filtered to today and summing across their responses (since no dedicated endpoint). Acceptable for MVP.
5. **Prominent primary action**: large "New Blood Request" button pinned top-right of the dashboard, linking to `/hospital/requests/new`.

### Acceptance criteria

- [ ] Dashboard renders all four sections + the "New Blood Request" CTA
- [ ] Active requests list reflects open + partially_fulfilled requests, polls every 15s, links to detail
- [ ] Blood stock summary polls every 15s and flags critical/empty types
- [ ] Today's stats render accurately from list endpoints
- [ ] Empty states for active requests and stats render without error on a freshly seeded hospital

---

## Phase 6: Blood inventory

**User stories**:
- As hospital staff, I can log current blood stock levels by type
- As hospital staff, I can see which blood types are low or critical

### What to build

`/hospital/inventory` rendering `GET /hospitals/{hospital_id}/inventory` as a table with all 8 blood types (rows pre-seeded even if count = 0): blood type, units available, `<InventoryStatusBadge>`, last updated (relative time), action.

"Update Stock" flips the row into inline-edit mode (number input), with "Save" and "Cancel" actions. Saving batches all dirty rows into a single `PUT /hospitals/{hospital_id}/inventory` call with the `inventory: [{blood_type, units_available}]` payload per contract. Validation: non-negative integers only. Optimistic update; roll back on error.

A header-level "Update All" button flips every row into edit mode simultaneously for quick end-of-shift updates.

### Acceptance criteria

- [ ] All 8 blood types render even when units = 0
- [ ] Status badge reflects the API-provided threshold-based status
- [ ] Inline edit allows non-negative integer entry, with Save/Cancel per row
- [ ] Save batches all dirty rows into one `PUT /hospitals/{hospital_id}/inventory` call
- [ ] Optimistic update; rollback on non-2xx responses with a toast
- [ ] "Update All" header action opens every row for edit simultaneously

---

## Phase 7: Inline donor verification

**User stories**:
- As hospital staff, I can verify a donor's blood type after their first donation

### What to build

On each unverified donor row in the request tracking responses table (Phase 3), add a "Verify" action. Clicking opens a confirmation dialog showing donor name, their self-reported blood type (or `unknown`), and a dropdown pre-filled with the self-reported type for the staff to confirm or correct. Submit calls `PUT /donors/{id}/verify` with `{ blood_type }`. On success, the row's `<VerificationBadge>` flips to verified, and the dialog closes with a toast.

Safety: if the staff selects a blood type incompatible with the request's own blood type, show a warning in the dialog ("This donor's blood type is not compatible with the current request") but still allow the verification to proceed — the verification is about the donor's record, not the current request.

### Acceptance criteria

- [ ] Unverified donors on the request tracking table show a "Verify" action
- [ ] Verify dialog pre-fills the donor's self-reported blood type and lets staff correct it
- [ ] `PUT /donors/{id}/verify` persists the verified blood type and updates the donor record
- [ ] Responses table reflects the new verification status on the next refetch
- [ ] Incompatible-type warning renders without blocking submission

---

## Open dependencies on backend team

Flag these for the Laravel workstream — confirm or push:

1. **No hospital-scoped donor list/search endpoint.** PRD §3.5 Donor Directory is dropped from MVP because only `GET /admin/donors` exists. If staff need search outside a request context, backend must add `GET /hospital/donors` or expose `GET /admin/donors` to staff tokens.
2. **No direct "SMS donor" endpoint.** PRD §3.5 "SMS" action dropped from MVP. Backend needs a `POST /hospital/donors/{id}/sms` endpoint gated by fair-use limits before this can ship.
3. **No hospital-scoped "today's stats" endpoint.** Dashboard tile is computed client-side. Acceptable for MVP; a dedicated endpoint would improve this.
4. **Inventory thresholds in response payload.** Confirm `BloodInventoryItem` includes `threshold_low`, `threshold_critical`, and a precomputed `status` so the UI does not have to recompute. If the API only returns counts, UI will fall back to Shared Doc defaults.
5. **Wave timestamp semantics.** The UI derives "next wave in N min" from `current_wave` and `wave_{n}_sent_at`. Confirm these timestamps are populated at dispatch time, not scheduled time.

---

## Not in this plan (out of MVP scope)

Per PRD §8 and the reconciled contract:
- Real-time WebSocket updates (polling is the MVP approach)
- Detailed reporting/analytics (owned by the Admin Dashboard PRD)
- Standalone Donor Directory page (see open dep #1)
- Direct SMS-to-donor from the portal (see open dep #2)
- Appointment scheduling, walk-in logging, multi-hospital staff accounts, inventory audit trail — all Phase 2.
