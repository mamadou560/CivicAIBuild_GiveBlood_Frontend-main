# Plan: GiveBlood Donor App (PWA Frontend)

> Source PRD: `docs/PRDs/GiveBlood_PRD_01_Donor_App.md` (v1.0, MVP)
> Authoritative contract: `docs/GiveBlood_Shared_Domain_Doc.md` (wins over PRD and OpenAPI in conflicts)
> API contract: `docs/giveblood_openapi.yaml` (OpenAPI 3.1)
> Design system: `docs/GiveBlood_Design_System_Lite.md`
> Backend stack: **Supabase (Postgres + Auth)** — see `planning.md` and `supabase/README.md`. Legacy references to Laravel or Express in older docs are obsolete.

This plan covers the Next.js PWA donor frontend. Data and auth use **Supabase** (`@supabase/supabase-js` in `src/lib/supabase/`). The OpenAPI file (`docs/giveblood_openapi.yaml`) remains the **shape contract** for TypeScript types (`src/lib/api/types.ts`); it is not the live HTTP API.

---

## Architectural decisions

Durable decisions that apply across all phases. Anything that contradicts these is a bug.

### Contract & terminology
- **Ubiquitous Language** (Shared Doc §2) is mandatory in code, types, UI copy, and PR titles: `Donor`, `Blood Request`, `Donor Response` (status: `accepted` / `declined` / `no_response`), `Hospital` (public-facing label: "Donation Centre"), `Alert`, `Eligibility`, `Verification Status`. No synonyms.
- **Data layer**: Supabase Postgres tables in `supabase/migrations/` with Row Level Security. Donor-facing reads/writes go through the Supabase browser client unless a server route needs the service role (dev skip-OTP only).
- **Type shapes**: OpenAPI schemas in `docs/giveblood_openapi.yaml` → `src/lib/api/types.ts` (via `npm run generate:api`). Map Supabase query results to these types in `src/lib/supabase/*`.
- **Env**: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`; server-only `SUPABASE_SERVICE_ROLE_KEY` for dev auth routes. Set `NEXT_PUBLIC_USE_MOCKS=false` when using Supabase.
- **Error UX**: Map Supabase/PostgREST errors via `toAuthUiError` / `ApiError` where applicable. OTP flows use codes aligned with OpenAPI: `OTP_EXPIRED`, `OTP_INVALID`, `RATE_LIMITED`, `CONFLICT`, etc.
- **Timestamps**: ISO 8601 UTC. **IDs**: bigint auto-increment.

### Routes (App Router with donor group)
```
src/app/
├── (donor)/
│   ├── layout.tsx          # bottom tab nav: Home / Centres / Profile
│   ├── page.tsx            # landing + register CTA
│   ├── register/
│   ├── login/
│   ├── dashboard/
│   ├── profile/
│   ├── requests/[id]/      # Blood Request alert + response
│   ├── centres/
│   └── faq/
└── layout.tsx              # root: Inter font, toast provider
```

### Stack decisions
- **Types**: `openapi-typescript` generates `src/lib/api/types.ts` from `docs/giveblood_openapi.yaml` via a postinstall script (shape contract only).
- **Supabase client**: `src/lib/supabase/client.ts` (browser), `server.ts`, `admin.ts` (server). Query helpers live in `src/lib/supabase/donor-auth.ts`, `centres.ts`, and (planned) `donor-queries.ts`.
- **Server state**: TanStack Query v5 for reads and mutations. Polling: 10s on dashboard active requests, 15s on request detail, none elsewhere. `refetchIntervalInBackground: false`.
- **Forms**: React Hook Form + Zod. Phone regex `^\+220\d{7}$`, age 18–65. Fixed `+220` prefix adornment (not editable).
- **Auth**: Supabase phone OTP via `signInWithOtp` / `verifyOtp` (`src/lib/supabase/auth.ts`). Session in Supabase SSR cookies; donor profile loaded from `donors` table into React context (`src/lib/auth/auth-context.tsx`). Dev skip-OTP: `SKIP_OTP=true` + `/api/auth/phone-login` (service role). Never `localStorage` for tokens.
- **Error mapping**: `ApiError` class carries `code` / `message` / `details`. Helper `mapApiErrorToForm(err, setError)` pushes field errors into RHF. Non-validation errors surface via sonner toast.
- **Mocks / dev**: MSW handlers optional via `NEXT_PUBLIC_USE_MOCKS=true` for offline UI work. Prefer Supabase for integration testing. `npm run mock:contract` runs Prism against OpenAPI for contract validation only.

### Design System
- **Font**: Inter via `next/font/google`, CSS var `--font-inter`.
- **Primary**: red-600 (`#DC2626`). Urgency: critical=red, urgent=amber, routine=sky. Always paired with text label, never color-only.
- **Tailwind v4**: translate DS tokens to `@theme` CSS variables in `globals.css` (the DS snippet in §12 is Tailwind v3 — adapt).
- **shadcn install set** (§13): button, input, label, form, dialog, dropdown-menu, card, badge, tabs, table, select, radio-group, skeleton, alert, avatar, sonner (replaces deprecated shadcn toast), switch, separator. Plus `tailwindcss-animate`.
- **Blood type badges**: all red-600 background, white text. Never color-coded per type.
- **Nav**: bottom tabs on mobile (Home / Centres / Profile); alert screens full-screen overlays, not tabs.
- **Icons**: Lucide only. No other icon libraries.
- **Motion**: functional only. No framer-motion, no gradients, no emoji in UI copy.

### Accessibility
- WCAG AA (4.5:1 body, 3:1 large text). Minimum 44×44px touch targets. Every input has a `<Label>`. Errors tied to inputs via `aria-describedby`.

### Blood type compatibility
- Client-side util mirrors Shared Doc §7 matrix for display ("this blood type can help A+, A-, O+, O-"). Server is source of truth for matching.

### i18n-readiness
- All user-facing strings in `src/lib/i18n/messages.ts`. MVP is English-only; structure leaves room for future locales.

### Seeded dev data (Shared Doc §14)
- Target: 50 donors, 3 staff, 1 admin, 11 hospitals, 5 sample Blood Requests, full inventory. Current Supabase seed (`npm run db:seed`) has 11 hospitals + 1 demo donor (`+2207654321`); expand with sample requests and donations as Phases 4–6 are wired.

---

## Phase 1: App shell & foundation

**User stories**: (enabling work for all stories)

### What to build

Redo the scaffold per the Design System: swap to Inter font, restructure under `src/app/(donor)/`, install the 18 required shadcn components + sonner + `tailwindcss-animate`, translate DS color tokens into Tailwind v4 `@theme` CSS variables, and build the mobile bottom tab nav (Home / Centres / Profile) as the `(donor)` layout.

Wire the data plumbing: generate TypeScript types from `giveblood_openapi.yaml` via a postinstall script, set up TanStack Query provider at the root layout, implement Supabase client helpers under `src/lib/supabase/`, optionally keep MSW handlers keyed off `NEXT_PUBLIC_USE_MOCKS` for offline UI work, and add the `npm run mock:contract` script for Prism.

Wire auth context: `donor`, `status`, `login`, `logout`, `refresh` exposed via React context (Supabase session + `donors` row), route guard hook that redirects unauthenticated users hitting `/dashboard`, `/profile`, `/requests/[id]` to `/login` (with redirect-back after auth). Add shared primitives: `<UrgencyBadge>`, `<BloodTypeBadge>`, `<VerificationBadge>`, `<AvailabilityBadge>`. All routes render so navigation is fully traversable.

Add the city constants file with the 12 seeded cities and their center coordinates (Banjul, Serrekunda, Bakau, Brikama, Farafenni, Basse, Soma, Bansang, Janjanbureh, Georgetown, Kerewan, Mansakonko).

### Acceptance criteria

- [ ] App uses Inter font and the DS color tokens (red-600 primary, slate neutrals, urgency palette)
- [ ] Route group `(donor)` contains all seven placeholder routes, navigable via bottom tab nav on mobile
- [ ] `npm run generate:api` produces typed `src/lib/api/types.ts` from `giveblood_openapi.yaml`
- [ ] Supabase client configured; donor auth reads/writes `donors` + `blood_types` with RLS
- [ ] MSW optional when `NEXT_PUBLIC_USE_MOCKS=true`; Supabase used when `NEXT_PUBLIC_USE_MOCKS=false`
- [ ] `npm run mock:contract` runs Prism against the OpenAPI file on a separate port
- [ ] Auth context exposes `donor`, `status`, `login`, `logout`; protected routes redirect to `/login` with return URL
- [ ] Shared badge primitives render correctly for all urgency levels, blood types, verification states

---

## Phase 2: Donor registration

**User stories**:
- As a donor, I can register with my name, phone, blood type, location, and age so I'm in the system

### What to build

`/register` as a single-page mobile form (`max-w-sm`) with all PRD §3.1 fields: name, phone (`+220` fixed prefix, 7-digit input), age, blood type dropdown + "I don't know my blood type" checkbox (registers as `unknown`), city dropdown sourced from the hardcoded 12-city list, gender, notification preference (SMS / WhatsApp / Both), consent checkbox. Zod schema enforces age 18–65 and phone regex `^\+220\d{7}$` before submit.

Flow: submit inserts into `donors` via Supabase (`createDonorProfile`), then sends OTP via `supabase.auth.signInWithOtp`. After successful OTP send, advance to the OTP-entry step (reusable component). On OTP submit, call `verifyOtp`, link `auth_user_id`, and land on `/dashboard` with the session established. Dev skip-OTP (`SKIP_OTP=true`): `/api/auth/phone-register` creates auth user + donor row in one step.

**Between form submit and OTP entry**, soft-prompt for GPS: "Share location to get closer alerts?" with Skip. If granted, save lat/lng on the donor row. If skipped/denied, fall back to the selected city's center coords. Never block on GPS.

Error mapping: duplicate phone surfaces inline with a "Login instead" link. `RATE_LIMITED` and `OTP_INVALID` / `OTP_EXPIRED` surface inline on the OTP step.

### Acceptance criteria

- [ ] All PRD §3.1 fields render with correct validation; the `+220` prefix is fixed, not editable
- [ ] "I don't know my blood type" checkbox disables the blood type dropdown and submits `unknown`
- [ ] City dropdown lists all 12 seeded cities
- [ ] Successful submission creates the donor and triggers an OTP
- [ ] OTP verification establishes the session and lands on `/dashboard`
- [ ] Duplicate phone returns `CONFLICT` and surfaces inline with a path to `/login`
- [ ] Geolocation prompt appears after form submit, before OTP, and is fully skippable

---

## Phase 3: OTP login

**User stories**:
- (implicit: required for all authenticated stories on returning visits)

### What to build

`/login` as a two-step flow (`max-w-sm`): phone entry → OTP entry. Reuses the OTP component from Phase 2. Calls Supabase `signInWithOtp` then `verifyOtp`. Dev skip-OTP: `/api/auth/phone-login` (phone-only, no SMS). Rate-limit UI reflects the Shared Doc rules: max 3 verification attempts, 5-minute OTP validity, 3 sends per minute per phone.

On `RATE_LIMITED` show the cooldown; on `OTP_EXPIRED` offer "Resend code"; on `OTP_INVALID` show attempts remaining inline. Success establishes Supabase session, loads donor into auth context, and redirects to the originally-requested route (or `/dashboard`).

### Acceptance criteria

- [ ] Donor can enter phone, receive an OTP, verify, and reach `/dashboard`
- [ ] Rate-limit, invalid-OTP, and expired-OTP states render with correct copy and actions
- [ ] Logout calls `supabase.auth.signOut()` and clears auth context; returns to `/login`
- [ ] Deep links to protected routes round-trip through login and resume at the original destination

---

## Phase 4: Dashboard & availability

**User stories**:
- As a donor, I can view my profile showing my blood type, verification status, and donation history summary
- As a donor, I can set my availability status (available / temporarily unavailable)
- As a donor, I can see my eligibility status

### What to build

`/dashboard` (`max-w-xl`) rendering: greeting with donor's first name, `<BloodTypeBadge>` paired with `<VerificationBadge>`, eligibility banner computed from `next_eligible_date` (null or ≤ today → green "You can donate"; future date → amber "Wait until {date}"), an availability switch updating `donors.is_available` via Supabase with optimistic update, a lifetime `total_donations` stat card ("You've saved {n × 3} lives"), an "active requests nearby" section polling open `blood_requests` (compatible + within distance) every 10 seconds, and a quick link to `/centres`.

Active requests render as compact cards with `<UrgencyBadge>`, hospital name, distance, and a "View" action linking to `/requests/[id]`. Empty state: friendly "No active requests matching your blood type right now."

### Acceptance criteria

- [ ] Dashboard loads donor from auth context / Supabase and renders all fields per the DS layout
- [ ] Eligibility banner reflects the 3-month rule with green/amber states
- [ ] Availability switch persists via Supabase `UPDATE donors`; optimistic update rolls back on error
- [ ] Active requests polled every 10 seconds when tab is visible; pause in background
- [ ] Request card tap navigates to `/requests/[id]`
- [ ] Empty state renders when no compatible active requests exist

---

## Phase 5: Profile view & edit

**User stories**:
- As a donor, I can update my phone number and location
- As a donor, I can view my donation history

### What to build

`/profile` rendering: name, phone (display with country code), blood type, city, `<VerificationBadge>` (read-only; copy routes unverified donors to `/centres`), next eligible date, and donation history from `donations` joined to `hospitals` as a chronological list (date + hospital).

Edit mode (dialog or inline): updates city, lat/lng via Supabase `UPDATE donors`. Phone change triggers OTP re-verification (reusing the OTP component). The availability toggle is duplicated here for discoverability (same as dashboard).

**Not included**: "Deactivate Account" — the OpenAPI has no donor-self endpoint for this (only admin-side `PUT /admin/donors/{id}/status`). Dropped from MVP.

### Acceptance criteria

- [ ] Profile displays all Donor fields per PRD §3.5 except deactivation
- [ ] Donation history renders chronologically with date and hospital from Supabase `donations`
- [ ] City edits persist via Supabase `UPDATE donors`; validation matches registration rules
- [ ] Phone change re-verifies via OTP before the update commits
- [ ] `<VerificationBadge>` is read-only; unverified state links to `/centres`

---

## Phase 6: Blood Request alert & Donor Response

**User stories**:
- As a donor, I receive an Alert when compatible blood is needed near me (in-app entry point)
- As a donor, I can respond "I'm Available" or "Can't Right Now" with one tap
- As a donor, I can see the requesting hospital name, location, and urgency level
- As a donor, I can view directions to the hospital

### What to build

`/requests/[id]` implementing the Design System §14 wireframe exactly: full-width urgency banner at the top (`<UrgencyBadge>` with "CRITICAL" / "URGENT" / "ROUTINE" text label, never color-only), large blood type callout (or "Any blood type needed" when `blood_type === 'any'`), hospital name and city, distance in km, posted-at relative time, a small OpenStreetMap embed showing the hospital pin, and the two primary actions.

Primary CTA: `<Button size="h-14">` green-600 "I'M AVAILABLE" full-width. Secondary: ghost button "Can't right now". Both upsert `donor_responses` with `status: accepted | declined`. Optimistic UI flips to a "Thank you — contact Dr. {contact_name}, {contact_phone}" panel on accept (contact only revealed post-accept per Design System §14). Already-responded state surfaces a toast and locks the buttons.

Data source: query `blood_requests` + hospital join + own `donor_responses` row on load, refetched every 15 seconds while the screen is open.

Dashboard integration is already wired from Phase 4.

**Past response history**: no dedicated endpoint yet — query `donor_responses` joined to `blood_requests` if added to `/profile`. Ship without it if not ready.

### Acceptance criteria

- [ ] Alert response screen matches the Design System §14 wireframe on a 360px viewport
- [ ] `any` blood type renders as "Any blood type needed" (not as a badge)
- [ ] Urgency banner includes the text label, not color alone
- [ ] "I'm Available" and "Can't right now" write to `donor_responses` with the correct status
- [ ] After accepting, contact name and phone become visible
- [ ] `CONFLICT` response locks the actions and toasts a friendly message
- [ ] OpenStreetMap renders the hospital pin and offers a directions link
- [ ] Screen refetches every 15 seconds while open

---

## Phase 7: Donation Centres

**User stories**:
- As a donor, I can see a list of the 11 blood transfusion centres with locations and contact info

### What to build

`/centres` renders the list from Supabase `hospitals` where `is_active = true` (public read via RLS — no auth required). Each centre card shows name, city, phone (tap-to-call link on mobile), operating hours, and a "Get Directions" button opening the device's default map app with the hospital's lat/lng.

Label the page "Donation Centres" publicly; code uses `Hospital` types per Ubiquitous Language.

### Acceptance criteria

- [ ] All 11 seeded centres render with name, city, phone, hours, directions link
- [ ] Phone numbers are tap-to-call (`tel:` links)
- [ ] Directions button opens the native map app with correct coords

---

## Phase 8: FAQ

**User stories**:
- As a donor, I can read FAQs about blood donation (myths vs facts, eligibility, process)

### What to build

`/faq` with the six PRD §3.7 questions rendered in an accessible accordion (shadcn `accordion` — add to the install list if not already). Static content, centralized in `src/lib/i18n/messages.ts`. No API calls.

### Acceptance criteria

- [ ] All six PRD §3.7 questions render with their answers
- [ ] Accordion is keyboard-navigable and screen-reader labeled

---

## Phase 9: PWA polish (manifest + offline, no push)

**User stories**: PRD §7 PWA requirements, scoped down from the PRD

### What to build

Web app manifest with icons (red-600 brand), display mode `standalone`, start URL `/dashboard`. Manual service worker (not `next-pwa` — dormant on Next 15+) that precaches the Centres list, FAQ content, and the donor's profile shell for offline access. Subtle in-app install CTA on the dashboard for browsers that support `beforeinstallprompt`; otherwise rely on browser-native installation affordances.

**Cut from MVP**: web push notifications. Reasoning: the OpenAPI contract has no push subscription endpoint, no VAPID key distribution, iOS requires installed PWA for push anyway, and SMS + WhatsApp already cover the core alert channel per Shared Doc §12. Alerts reach donors via SMS with a link into `/requests/[id]`. If backend adds push endpoints post-MVP, this phase expands.

### Acceptance criteria

- [ ] PWA passes Lighthouse "installable" checks on mobile
- [ ] Manifest uses the red-600 brand color and opens to `/dashboard`
- [ ] Centres list and FAQ load while offline after first visit
- [ ] Install CTA appears on dashboard where `beforeinstallprompt` is available
- [ ] SMS links to `/requests/{id}` open the full alert response screen when tapped

---

## Open dependencies (Supabase / Edge Functions)

These are not donor-frontend blockers for MVP UI but need backend follow-up:

1. **Response history on profile** — query `donor_responses` + `blood_requests` directly, or add a Postgres view / Edge Function later
2. **Wave matching + SMS alerts** — Supabase Edge Functions + Twilio (see `planning.md`); donors reach `/requests/[id]` via SMS deep link
3. **Rich demo seed** — expand `scripts/seed-supabase.mjs` with staff, sample blood requests, and donations (currently 11 hospitals + 1 donor)
4. **Production OTP** — configure Supabase Phone Auth + Twilio; disable `SKIP_OTP` in production

---

## Not in this plan (out of MVP scope)

Per Shared Doc §15 and PRD §8: gamification, USSD, WhatsApp chatbot (E2E), health screening, social sharing, multi-language, offline-first sync, donor self-deactivation, web push.
