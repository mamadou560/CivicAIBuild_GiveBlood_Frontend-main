# Plan: GiveBlood Admin Dashboard (Next.js Frontend)

> Source PRD: `docs/PRDs/GiveBlood_PRD_03_Admin_Dashboard.md` (v1.0, MVP)
> Authoritative contract: `docs/GiveBlood_Shared_Domain_Doc.md` (wins over PRD and OpenAPI in conflicts)
> API contract: `docs/giveblood_openapi.yaml` (OpenAPI 3.1)
> Design system: `docs/GiveBlood_Design_System_Lite.md`
> Companion plan: `docs/plans/donor-app.md` — shares `src/lib/api/`, `src/mocks/`, design tokens, and shadcn primitives

This plan covers the Next.js frontend only. The Laravel backend is a separate workstream. The admin surface is a second consumer of the same `/api/v1` contract already wired up for the donor app.

---

## Architectural decisions

Durable decisions that apply across every phase below.

### Contract & terminology
- **Ubiquitous Language** (Shared Doc §2) remains mandatory: `Donor`, `Blood Request`, `Donor Response`, `Hospital` (public label "Donation Centre"), `Alert`, `Verification Status`, `Eligibility`. Internal admin UI uses the canonical term `Hospital` — the "Donation Centre" rename is donor-facing only.
- **Response envelope + error codes**: identical to donor app (`{ data, meta? }` / `{ error: { code, message, details } }` with the fixed code set).
- **Timestamps**: ISO 8601 UTC. **IDs**: bigint auto-increment.

### Routes (App Router with admin group)
```
src/app/
├── (donor)/               # existing
├── (admin)/
│   ├── layout.tsx         # desktop sidebar nav + top bar
│   ├── login/             # /admin/login — public
│   ├── dashboard/         # /admin/dashboard — overview + heatmap
│   ├── donors/            # /admin/donors — list/search/filter
│   ├── hospitals/
│   │   ├── page.tsx       # /admin/hospitals — list
│   │   └── [id]/          # /admin/hospitals/{id} — detail + staff
│   └── requests/          # /admin/requests — cross-hospital list
└── layout.tsx             # root (unchanged)
```

All admin routes live under `/admin/*`. The existing donor routes are untouched.

### Auth separation
- Admin session is **independent** from the donor session. A user can in principle be signed into both in the same browser; they share nothing.
- Admin bearer token from `POST /auth/admin/login` (email + password). Stored under a distinct key from the donor token (`giveblood.admin.token` in `sessionStorage`), mirrored through a separate token store.
- Parallel `AdminAuthContext` with `admin`, `token`, `login`, `logout`. Route guard for `(admin)` redirects unauthenticated users to `/admin/login` (with redirect-back param). The existing 401-interceptor in the `openapi-fetch` client must branch on route prefix: 401 under `/admin/*` clears only the admin token and redirects to `/admin/login`; 401 elsewhere keeps existing donor behavior.
- Admin role enum: `super_admin` | `moh_viewer`. MVP treats both as full read; write actions are exposed to `super_admin` only. Role check is a client-side gate on action buttons — server remains source of truth.

### Stack decisions
- **Types**: already generated via the postinstall `openapi-typescript` script. Admin endpoints are already in the contract, so no new generator plumbing is needed.
- **HTTP client**: reuse the `openapi-fetch` client from `src/lib/api/client.ts`. Extend it only to distinguish admin vs donor 401 handling.
- **Server state**: TanStack Query v5. Polling: dashboard stats + inventory heatmap refetch every 30 s; requests list every 15 s; donor/hospital lists on demand only.
- **Forms**: React Hook Form + Zod, matching donor-app conventions. Admin login uses standard email + password (no OTP).
- **Charts**: **Recharts** (`recharts`). Chosen for: first-class React 19 support, tree-shakable, covers all four chart types the PRD needs (line, bar, donut, small multiples), minimal footprint vs. visx. All chart colors come from the DS tokens — urgency colors for fulfillment donut, brand red for donor counts. No color-only encoding; every chart has a legend with text labels.
- **Tables**: `@tanstack/react-table` v8 for the donors and requests tables. Adds sorting + column filters + pagination without a heavy grid dependency. Cell rendering uses shadcn `table` primitives for visual consistency.
- **Mocks**: extend `src/mocks/handlers.ts` with admin endpoints. Seed fixtures mirror Shared Doc §14 (50 donors, 11 hospitals, 5 requests, 3 staff, 1 super_admin). The same client code talks to MSW, Prism (`npm run mock:contract`), and real Laravel.

### Design System
- **Admin is desktop-first.** The donor app's mobile-first constraints (bottom tabs, `max-w-sm` forms) do not apply. Admin uses a persistent left sidebar (collapsible) and a top bar with the current admin's name and a logout button. Mobile breakpoint collapses the sidebar into a Sheet.
- **Typography, color tokens, shadcn primitive set**: same as donor app. Reuse `<UrgencyBadge>`, `<BloodTypeBadge>`, `<VerificationBadge>` shared primitives from Phase 1 of the donor-app plan.
- **Inventory heatmap colors** (PRD §3.2): green ≥ 5 units, amber 2–4, red = 1, black = 0. Each cell shows the numeric count inside the colored pill so colorblind users have a non-color signal. The thresholds are durable (from `stock_threshold_low=3`, `stock_threshold_critical=1` in the PRD settings — client encodes them as constants until settings endpoints exist).
- **Icons**: Lucide only. **Motion**: functional only.

### Accessibility
- WCAG AA body/large text contrast. Data tables use proper `<th scope="col">`. Every filter and action button has an accessible name. Charts expose data to screen readers via a `<figcaption>` + off-screen data summary.

### i18n-readiness
- All admin user-facing strings land in `src/lib/i18n/messages.ts` under an `admin.*` namespace. English-only for MVP.

### Seeded dev data
- Reuses the donor-app MSW fixtures (Shared Doc §14) and adds: 1 `super_admin` (`admin@giveblood.gm` / `password`), hospital_staff per hospital already defined, inventory rows for every hospital × 8 blood types with varied stock levels so the heatmap shows a spread of green/amber/red/black cells.

---

## Phase 1: Admin shell & auth foundation

**User stories**:
- As an admin, I can log in via `/admin/login` (email + password)
- (enabling work for all other admin stories)

### What to build

Route group `src/app/(admin)/` with a desktop-first sidebar layout: left rail with nav items (Dashboard / Donors / Hospitals / Requests), top bar showing the signed-in admin's name + role + logout. Mobile collapses the sidebar into a shadcn Sheet; this is not a primary target for MVP but must not break.

`/admin/login` as a centered card (`max-w-md`) with email + password fields, Zod validation, `POST /auth/admin/login` on submit. On success, persist the admin bearer token under a dedicated `sessionStorage` key, hydrate `AdminAuthContext`, and land on `/admin/dashboard`. Map `UNAUTHENTICATED` to an inline "Invalid email or password" message; `RATE_LIMITED` to a cooldown notice.

Parallel auth plumbing: `AdminAuthContext` with `admin`, `token`, `login`, `logout`, `refresh`; route-guard hook `useRequireAdmin` used by the `(admin)` layout to redirect unauthenticated visitors to `/admin/login?redirect=…`. Logout calls `POST /auth/admin/logout` and clears the admin token only (donor session, if any, untouched).

Client-wide 401 handling: update `src/lib/api/client.ts` so the 401 interceptor branches on the pathname prefix — `/admin/*` clears the admin token and redirects to `/admin/login`; everything else keeps donor behavior. Admin requests read the admin token when the request URL matches `/admin/*` or `/auth/admin/*`; donor requests are unchanged. Accomplished by reading a per-request auth scope on the middleware's request object (via a small wrapper around the shared client, not a second client instance).

Extend MSW handlers (`src/mocks/handlers.ts`) with stubs for every admin endpoint the plan touches: `/auth/admin/login`, `/auth/admin/logout`, `/admin/stats/overview`, `/admin/stats/inventory`, `/admin/donors`, `/admin/donors/{id}/status`, `/admin/hospitals`, `/admin/hospitals/{id}/staff`, `/admin/requests`, `/admin/requests/{id}/cancel`. Fixtures live next to the existing donor fixtures so seed shape stays coherent.

Install `recharts` and `@tanstack/react-table`. Add placeholder content for every admin route so navigation is traversable end-to-end before subsequent phases land.

### Acceptance criteria

- [ ] `/admin/login` authenticates against `POST /auth/admin/login` and lands on `/admin/dashboard`
- [ ] Admin bearer token is stored under a distinct key from the donor token; logging out of one does not log out of the other
- [ ] Every `(admin)` route is gated — unauthenticated access redirects to `/admin/login` with a working `redirect` round-trip
- [ ] Sidebar nav renders on desktop and collapses into a Sheet on mobile; active route is highlighted
- [ ] 401 on an `/admin/*` request clears only the admin token and redirects to `/admin/login`
- [ ] All admin endpoints listed above are intercepted by MSW when `NEXT_PUBLIC_USE_MOCKS=true` and return contract-shaped fixtures
- [ ] `recharts` and `@tanstack/react-table` are installed and importable without warnings on Next 16 / React 19

---

## Phase 2: Dashboard overview & national inventory heatmap

**User stories**:
- As an admin, I can view platform-wide stats: total donors, verified donors, active requests, donations completed, avg response time
- As an admin, I can see donors by blood type and region
- As an admin, I can see request fulfillment rates
- As an admin, I can see blood stock levels across ALL hospitals at a glance
- As an admin, I can identify blood types with the fewest registered donors

### What to build

`/admin/dashboard` rendering four regions:

1. **Top stat cards** (one row, 5 cards, wraps on narrow screens): Total Donors, Verified Donors, Active Requests, Donations This Month, Avg Response Time. Each card shows the metric + a muted caption. Data from `GET /admin/stats/overview`.
2. **Charts row**:
   - **Donors by blood type** — Recharts horizontal bar chart, 8 bars, single red-600 series. Sorted high→low so the lowest-count blood types are visually obvious at the bottom ("identify blood types with the fewest registered donors").
   - **Donors by region** — Recharts vertical bar chart from `donors_by_city` (the contract uses city, not region; labelled "Donors by city" in the UI with a footnote that region breakdown is pending backend support).
   - **Request fulfillment** — Recharts donut (fulfilled / expired / cancelled) from `overview.fulfillment_rate`. Center label shows total requests. Uses urgency-palette greens/ambers/slate — never color-only; legend labels are text.
3. **National blood stock heatmap** — table of all hospitals × 8 blood types sourced from `GET /admin/stats/inventory`. Each cell shows the numeric units + a colored pill reflecting status bucketing: green ≥ 5, amber 2–4, red = 1, black = 0. Hospital rows are sorted alphabetically; columns are the canonical blood type order (A+, A-, B+, B-, AB+, AB-, O+, O-). A tooltip on each cell surfaces the `updated_at` timestamp.
4. **Auto-refresh** — both queries refetch every 30 s while the tab is visible. Manual "Refresh" button in the top-right also re-fires both queries.

Loading skeletons for cards, charts, and heatmap. Empty-state copy for each chart when counts are all zero. Error state shows a retry button.

### Contract gaps flagged
- PRD §3.2 asks for "donor registrations over time" (line chart). The OpenAPI has no such endpoint. Shipping without it; flagged as an open backend dependency.
- PRD mentions "by region"; contract returns "by city". Surfacing as city in MVP.

### Acceptance criteria

- [ ] All 5 stat cards render the correct field from `GET /admin/stats/overview`
- [ ] Blood-type bar chart is sorted ascending by count so the rarest donors are visually lowest
- [ ] Fulfillment donut sums to `fulfillment_rate.total` and displays all three status slices with text labels
- [ ] Heatmap renders one row per hospital with 8 blood-type cells, each color-coded per the thresholds above and showing the numeric count
- [ ] Stats and inventory queries auto-refresh every 30 s; manual refresh button re-fires both
- [ ] Page handles empty-state (no donors, no requests, no inventory) without layout thrash
- [ ] Charts expose a text-based data summary to screen readers

---

## Phase 3: Donors management

**User stories**:
- As an admin, I can view and manage all registered donors
- As an admin, I can search by name or phone, and filter by blood type, city, and verification status
- As an admin, I can deactivate a donor account (spam, abuse, ineligible)

### What to build

`/admin/donors` paginated table from `GET /admin/donors` with query params for `page`, `per_page=25`, `search`, `blood_type`, `city`, `is_verified`. Built with `@tanstack/react-table` on top of shadcn `table` primitives.

Columns: Name, Phone, Blood Type (`<BloodTypeBadge>`), City, Verified (`<VerificationBadge>`), Eligible (computed from `next_eligible_date`), Donations (`total_donations`), Joined (`created_at`), Actions.

Filter bar above the table: search input (debounced 300 ms), blood type dropdown (8 types + "All"), city dropdown (12 seeded cities + "All"), verified switch-dropdown (Any / Verified / Unverified). Filters sync to the URL query string so links are shareable and back/forward works.

Actions per row (dropdown menu): **Deactivate** / **Reactivate** — toggles via `PUT /admin/donors/{id}/status` with optimistic update and rollback on error. Confirmation dialog before deactivation. Deactivated rows render with reduced opacity + a "Deactivated" badge.

Pagination controls: prev / next + "Page X of Y" + "Total N donors" using `meta` from the response.

### Contract gaps flagged
- PRD lists donor detail view, edit, and CSV export. None exist in the OpenAPI. MVP ships list + filters + deactivate only. Detail/edit/export are flagged as open backend dependencies; if they land, a future phase can add a `/admin/donors/{id}` route and an Export button.

### Acceptance criteria

- [ ] Donor table paginates at 25 per page and reflects server-side filter/search state via URL
- [ ] Each filter (search, blood type, city, verified) narrows the result set and updates the URL query string
- [ ] Deactivate/Reactivate toggles via `PUT /admin/donors/{id}/status`, optimistically updates the row, rolls back on error
- [ ] Deactivation is gated behind a confirmation dialog
- [ ] Deactivated donors render visually distinct and sort stably
- [ ] Back/forward preserves filter and page state
- [ ] Empty state ("No donors match your filters") renders clean

---

## Phase 4: Hospitals & staff management

**User stories**:
- As an admin, I can manage hospital accounts
- As an admin, I can create and manage hospital staff accounts

### What to build

`/admin/hospitals` — list of all hospitals from `GET /admin/hospitals`. Table columns: Name, City, Region, Staff Accounts (count), Active, Actions. "View" action navigates to `/admin/hospitals/{id}`.

`/admin/hospitals/{id}` — hospital detail page showing hospital metadata (name, city, region, phone, operating hours, lat/lng, active flag) and a Staff section below. Staff list from `GET /admin/hospitals/{id}/staff` as a compact table with columns: Name, Email, Phone, Role, Active, Actions.

"Create staff" dialog launched from a button above the staff table. Form fields match `CreateStaffRequest` — name, email, password (min 8), phone, role (dropdown: `admin` / `staff`). Zod validates client-side; submit calls `POST /admin/hospitals/{id}/staff`. Success closes the dialog, toasts "Staff account created", invalidates the staff list query. `VALIDATION_FAILED` hydrates RHF errors via `mapApiErrorToForm`; `CONFLICT` (duplicate email) surfaces inline on the email field.

Top-level "Back to hospitals" link on the detail page. Unknown hospital id renders a clean 404 state.

### Contract gaps flagged
- PRD lists: create hospital, edit hospital, edit staff, deactivate staff, view hospital's request history. None are in the OpenAPI. MVP ships list, detail, staff list, and create-staff only. All others flagged as backend dependencies. No placeholder "Edit" buttons are added — we don't wire UI to endpoints that don't exist.

### Acceptance criteria

- [ ] Hospital list shows all 11 seeded hospitals with staff counts and active flags
- [ ] Clicking a hospital navigates to `/admin/hospitals/{id}` showing metadata + staff list
- [ ] Create-staff dialog posts to `POST /admin/hospitals/{id}/staff`, validates via Zod, surfaces VALIDATION_FAILED inline
- [ ] Duplicate email returns CONFLICT and surfaces inline on the email field
- [ ] Successful creation closes the dialog, toasts, and refreshes the staff list without a full reload
- [ ] Unknown hospital id renders a 404 state with a link back to the hospital list

---

## Phase 5: Requests oversight

**User stories**:
- As an admin, I can view all blood requests across all hospitals
- As an admin, I can filter by hospital, urgency, status, date range
- As an admin, I can cancel any active blood request

### What to build

`/admin/requests` paginated table from `GET /admin/requests` with query params `page`, `per_page=25`, `status`, `hospital_id`. Built with `@tanstack/react-table`.

Columns: ID, Hospital, Blood Type (`<BloodTypeBadge>`), Units (`units_fulfilled`/`units_needed`), Urgency (`<UrgencyBadge>`), Status, Current Wave, Posted (`created_at` as relative time), Actions.

Filter bar: hospital dropdown (populated from the hospitals query from Phase 4 — shared cache), status dropdown (open / fulfilled / expired / cancelled / all), urgency dropdown (critical / urgent / routine / all). Urgency filtering is client-side since the contract doesn't accept an urgency filter param; a note in the code flags this so it can move server-side if the backend adds support. Filters sync to URL query string.

Actions per row: **Cancel** — only enabled for `status === 'open'`, calls `PUT /admin/requests/{id}/cancel`. Confirmation dialog warns that any in-flight donor alerts will stop. Optimistic status flip to `cancelled` with rollback on error. Cancelled rows remain visible (greyed) so the admin can see the result.

Auto-refresh the list every 15 s while the tab is visible so admins watching live request activity see responses land without a manual reload.

### Contract gaps flagged
- PRD mentions "View details" per request and a date-range filter. The OpenAPI has no admin-scoped request detail endpoint (the hospital-scoped `GET /requests/{id}` exists but staff-gated) and no date-range params. MVP ships the list + cancel only. Detail drawer + date-range filter are flagged as open backend dependencies.

### Acceptance criteria

- [ ] Requests table paginates at 25 per page and reflects hospital + status filters via URL
- [ ] Urgency filter works client-side without extra network calls
- [ ] Cancel action is only enabled for `status === 'open'` requests
- [ ] Cancel confirmation dialog warns that donor alerts will stop; confirm calls `PUT /admin/requests/{id}/cancel`
- [ ] Cancelled rows remain visible, styled as cancelled, and are excluded from auto-refresh churn (stable key)
- [ ] List auto-refreshes every 15 s while the tab is visible

---

## Open dependencies on backend team

Flagged for the Laravel workstream. None of these block MVP demo:

1. `GET /admin/stats/registrations` — donor signups over time (line chart). PRD §3.2.
2. `GET /admin/donors/{id}` + `PUT /admin/donors/{id}` — donor detail & edit. PRD §3.3.
3. `GET /admin/donors/export` — CSV export. PRD §3.3.
4. `POST /admin/hospitals` + `PUT /admin/hospitals/{id}` — create / edit hospitals. PRD §3.4.
5. `PUT /admin/staff/{id}` — edit / deactivate staff. PRD §3.4.
6. `GET /admin/hospitals/{id}/requests` — hospital-scoped request history view. PRD §3.4.
7. `GET /admin/requests/{id}` — admin-scoped request detail with responses. PRD §3.5.
8. Date-range and urgency filter params on `GET /admin/requests`. PRD §3.5.
9. Entire **System Settings** surface: `GET /admin/settings`, `PUT /admin/settings`, `GET /admin/admins`, `POST /admin/admins`, etc. PRD §3.6.
10. `donors_by_region` on `/admin/stats/overview` (currently by city only). PRD §3.2.

---

## Not in this plan (out of MVP scope)

- **System settings screen** (PRD §3.6) — zero backend contract; building a pure stub is dead code. Deferred until (9) above lands.
- **Campaign management, PDF/Excel exports, MoH-specific dashboards, audit logs viewer, notification templates editor, multi-tenant** — all PRD §7 explicit Phase 2 cuts.
- **Admin account self-management UI** — no endpoints exist; deferred with (9).
