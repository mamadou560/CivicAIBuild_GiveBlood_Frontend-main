# Plan: Web Push Notifications (Donor PWA)

> Source PRD: `docs/PRDs/GiveBlood_PRD_04_Notifications_Engine.md` (v1.0, MVP) — **frontend slice only**
> Authoritative contract: `docs/GiveBlood_Shared_Domain_Doc.md`
> API contract: `docs/giveblood_openapi.yaml` (OpenAPI 3.1) — **push subscription endpoints not yet present; see Open dependencies**
> Design system: `docs/GiveBlood_Design_System_Lite.md`

This plan covers the Next.js PWA frontend only. SMS and WhatsApp are backend-owned channels out of scope here. Web Push is the tertiary channel per PRD §2.3; it was cut from `docs/plans/donor-app.md` Phase 9 and is revived here now that a push subscription contract will be added backend-side.

---

## Architectural decisions

Durable decisions that apply across all phases. Anything that contradicts these is a bug.

### Scope
- Web Push is an **additive, per-device capability**, not a replacement for SMS/WhatsApp. A donor who enables push on their PWA still receives SMS/WhatsApp per `notification_pref`.
- `NotificationPref` enum is **not** extended (stays `sms` / `whatsapp` / `both`). Push subscription state lives on its own endpoint, keyed by device/browser, not on the donor record.
- No granular per-type UI (PRD §10 cuts "Notification preferences UI"). Push is a single on/off per device.

### Assumed contract (flagged as backend dependency)
- `POST /donor/push/subscriptions` — body `{ endpoint, keys: { p256dh, auth }, user_agent }`, response `{ id, endpoint_hash }`. 201 on create, 200 on idempotent upsert (same endpoint).
- `DELETE /donor/push/subscriptions` — clears all push subscriptions for the authenticated donor. Used on logout and on the profile "disable" toggle.
- Errors use the standard envelope (`VALIDATION_FAILED`, `UNAUTHENTICATED`, `RATE_LIMITED`, `SERVER_ERROR`).
- VAPID public key delivered via `NEXT_PUBLIC_VAPID_PUBLIC_KEY` at build time (no runtime fetch). Backend holds the private key and signs outbound push per PRD §11.

### Service-worker strategy
- App SW at `public/sw.js`, registered with scope `/`. Distinct from MSW's `public/mockServiceWorker.js` (MSW uses its own scope internally; no conflict in practice, but in dev we register app SW only when `NEXT_PUBLIC_USE_MOCKS !== "true"` to avoid interference with MSW during local development). Push QA in dev uses the fake-push harness described in Phase 2.
- SW is handwritten (no `next-pwa`), consistent with `donor-app.md` Phase 9 decision.
- SW responsibilities in this plan: `push` handler, `notificationclick` handler, `pushsubscriptionchange` (re-register endpoint). Offline caching is handled separately in `donor-app.md` Phase 9 and may share this file.

### Push payload contract
Backend sends pushes with this JSON body. Frontend SW parses it:
```
{
  "type": "emergency_alert" | "response_confirm" | "request_update" | "donation_confirm" | "eligibility_reminder" | "welcome",
  "title": string,        // ≤ 50 chars, e.g. "URGENT: O- needed nearby"
  "body": string,         // ≤ 120 chars, e.g. "Edward Francis Small Hospital — 3 km away"
  "url": string,          // deep link, e.g. "/requests/42"
  "request_id": number | null,
  "urgency": "critical" | "urgent" | "routine" | null,
  "tag": string           // for dedupe / replacement, e.g. "request-42"
}
```
- `tag` is used so a repeat push for the same request replaces the previous notification instead of stacking.
- Icon is always `/icons/giveblood-192.png` (added with the manifest in `donor-app.md` Phase 9). Badge is the same red-600 favicon.

### Click routing
- `notificationclick` calls `clients.matchAll({ type: "window" })`. If a donor PWA tab exists, focus it and post-message the `url`. Otherwise `clients.openWindow(url)`.
- Deep links honor auth: `/requests/[id]` already route-guards via the auth context and redirects to `/login?redirect=` per donor-app Phase 1.

### Platform constraints
- **iOS/iPadOS**: Web Push requires the PWA installed to Home Screen (Safari 16.4+). Detect via `matchMedia('(display-mode: standalone)')` and `/iPhone|iPad|iPod/.test(navigator.userAgent)`. Show an "Add to Home Screen" explainer instead of a broken subscribe button.
- **Android/Chrome**: Push works in browser without install, but prompts are throttled. Always gate the native permission request behind an in-app CTA (never on page load).
- **Firefox / Safari macOS**: Standard Web Push API. No special-casing.

### State management
- Subscription status (`unsupported` / `denied` / `default` / `granted-not-subscribed` / `subscribed`) is derived by a `usePushSubscription()` hook that reads `Notification.permission` + `registration.pushManager.getSubscription()`. Not stored in React Query; recomputed on mount and after toggle actions. Cached in component state only.
- Server-side subscription state is write-only from the frontend's perspective — we POST on subscribe, DELETE on unsubscribe/logout. We do not fetch the list.

### MSW
- Handlers for both endpoints behind `NEXT_PUBLIC_USE_MOCKS=true`, consistent with other donor endpoints. `POST /donor/push/subscriptions` returns `{ id: 1, endpoint_hash: "abc123" }`. `DELETE /donor/push/subscriptions` returns 204.

### Telemetry
- Out of scope. PRD §10 cuts notification analytics. Do not add.

---

## Phase 1: Foundation & subscription

**User stories**: (enabling work) — donor can opt into push on a supported browser; subscription is persisted server-side.

### What to build

A vertical slice that gets a donor from "never seen a push prompt" to "subscription POSTed to backend" end-to-end.

Add `NEXT_PUBLIC_VAPID_PUBLIC_KEY` to `.env.example` and document it in the README snippet. Add typed OpenAPI paths for `POST /donor/push/subscriptions` and `DELETE /donor/push/subscriptions` (update `giveblood_openapi.yaml`, regenerate `src/lib/api/types.ts` via the existing postinstall script).

Create `public/sw.js` with an `install` + `activate` skeleton (claim clients, skipWaiting). Register it from a client-only `usePushRegistration()` effect that runs once at the root of the `(donor)` layout, gated behind feature detection (`'serviceWorker' in navigator && 'PushManager' in window`) and `NEXT_PUBLIC_USE_MOCKS !== "true"` in dev.

Build the `usePushSubscription()` hook returning `{ status, subscribe, unsubscribe, supported }` with the five-state derivation described in Architectural Decisions.

Add a first-run prompt banner on `/dashboard`, shown when `status === "default"` and the donor has dismissed zero times this session. Copy: "Get instant alerts when blood is needed nearby." Primary action "Enable notifications" calls `subscribe()` — converts the `PushSubscription` to the POST body (endpoint + base64-encoded keys), and calls `POST /donor/push/subscriptions` via the existing `openapi-fetch` client. Dismiss persists in `sessionStorage` (no permanent opt-out yet; that lives on `/profile` in Phase 3).

MSW handlers for both endpoints wired into `src/mocks/handlers.ts` against the existing fixtures module.

### Acceptance criteria

- [ ] `giveblood_openapi.yaml` includes both push subscription endpoints and `npm run generate:api` produces typed paths for them
- [ ] `public/sw.js` exists, registers under scope `/`, and activates on first dashboard visit when mocks are off
- [ ] `usePushSubscription()` returns all five states correctly across: no SW support, permission denied, permission default, granted but not subscribed, subscribed
- [ ] Dashboard first-run banner appears when `status === "default"`, hides after dismissal for the session, and hides permanently after `subscribe()` succeeds
- [ ] `subscribe()` calls the native permission prompt, creates a `PushSubscription` with the VAPID public key, and POSTs `{ endpoint, keys, user_agent }` to `/donor/push/subscriptions`
- [ ] MSW intercepts `POST /donor/push/subscriptions` with `NEXT_PUBLIC_USE_MOCKS=true` and returns the contract-shaped fixture
- [ ] Failure path: if the POST fails with `UNAUTHENTICATED` the existing 401 middleware redirects to `/login`; with any other error the native subscription is rolled back (`registration.pushManager.getSubscription().unsubscribe()`) and a sonner toast surfaces the error
- [ ] Feature-detection short-circuit: on unsupported browsers the banner never renders; `status === "unsupported"`

---

## Phase 2: Receive & render alerts

**User stories**:
- As a donor, I receive an Alert when compatible blood is needed near me (Web Push channel)
- As a donor, tapping the push opens the full request screen

### What to build

Extend `public/sw.js` with:
- `push` event listener that `event.waitUntil`s `self.registration.showNotification(title, options)`, parsing the payload contract from Architectural Decisions. Options: `body`, `icon: "/icons/giveblood-192.png"`, `badge: "/icons/giveblood-badge-72.png"`, `tag`, `data: { url, type, request_id }`, `requireInteraction: urgency === "critical"`, `silent: false`.
- `notificationclick` listener that closes the notification and focuses an existing donor tab (posting a message with the `url` so the client-side router can push) or opens a new window at `data.url`. Falls back to `/dashboard` if `url` missing.
- `pushsubscriptionchange` listener that re-subscribes with the same VAPID key and POSTs the new endpoint. Best-effort; failures log to console (no UI surface, since the user isn't looking).

Add a dev-only "Fake push" button on `/dashboard` visible when `process.env.NODE_ENV === "development"`. Clicking it calls `navigator.serviceWorker.controller.postMessage({ type: "DEV_SIMULATE_PUSH", payload })`. The SW responds by synthesizing a `showNotification` call with a sample emergency-alert payload pointing at `/requests/1`. This lets QA verify the end-to-end render without a backend push signer.

Add an in-app router handler: when the SW posts `{ type: "OPEN_URL", url }` to a focused client, the client navigates via `router.push(url)` from `next/navigation`. Lives in the `(donor)` layout via a `useEffect` that subscribes to `navigator.serviceWorker.onmessage`.

### Acceptance criteria

- [ ] SW renders a notification for every valid push payload with correct title, body, icon, badge, and tag
- [ ] Critical-urgency pushes set `requireInteraction: true`; others don't
- [ ] Duplicate pushes for the same `request_id` (same `tag`) replace the previous notification, not stack
- [ ] Notification click with an open donor tab focuses it and navigates to `data.url` without a full reload
- [ ] Notification click with no open tab opens a new window at `data.url`
- [ ] Malformed payloads (missing `url`, missing `title`) fall back gracefully: generic title "GiveBlood alert", link to `/dashboard`, no throw
- [ ] Dev-only fake-push button fires on `/dashboard` in `NODE_ENV=development` only, produces a render visually identical to a real push
- [ ] `pushsubscriptionchange` re-POSTs the new endpoint to `/donor/push/subscriptions` (verified via MSW log in dev)

---

## Phase 3: Profile controls, unsubscribe, platform edge cases

**User stories**:
- As a donor, I can disable push on my current device from `/profile`
- As a donor on iOS, I'm told how to enable push (install to Home Screen) instead of hitting a broken button
- As a donor whose browser blocks notifications, I see clear copy and a path to re-enable them

### What to build

Add a "Notifications on this device" row to `/profile` underneath the existing availability toggle. Uses `usePushSubscription()`. Renders one of:
- **Subscribed**: Switch in on position. Toggling off calls `unsubscribe()` which (a) calls `subscription.unsubscribe()` natively, (b) `DELETE /donor/push/subscriptions`.
- **Granted but not subscribed** / **Default**: Switch off. Toggling on runs the Phase 1 subscribe flow.
- **Denied**: Switch locked off, helper text "Notifications are blocked in your browser settings. Tap here to learn how to re-enable." with a disclosure panel containing browser-specific steps.
- **iOS Safari, not standalone**: Switch hidden; replaced with "Add to Home Screen" explainer (detect via `matchMedia('(display-mode: standalone)').matches === false` + iOS UA). Includes a 3-step illustrated instruction (Share → Add to Home Screen → Open from Home Screen).
- **Unsupported**: Row hidden entirely.

Extend the auth `logout()` flow to call `DELETE /donor/push/subscriptions` before clearing the token (best-effort; swallow errors so logout never blocks). Also call `subscription.unsubscribe()` locally.

Copy text lives in `src/lib/i18n/messages.ts` per the project i18n convention.

### Acceptance criteria

- [ ] `/profile` renders the correct variant for each of the five `usePushSubscription()` states
- [ ] Toggling off on a subscribed device calls both native `unsubscribe()` and `DELETE /donor/push/subscriptions`; failure of the DELETE does not revert the local unsubscribe
- [ ] Toggling on from "granted but not subscribed" re-runs subscribe without a second native permission prompt
- [ ] Denied state shows non-dismissible helper text with browser-unlock instructions
- [ ] iOS Safari in tab mode shows the "Add to Home Screen" explainer with three steps; once installed and reopened standalone, the normal subscribe switch is visible
- [ ] Logout calls `DELETE /donor/push/subscriptions` before clearing the token; errors are logged but do not block logout
- [ ] Unsupported browsers hide the row entirely (no disabled placeholder)

---

## Open dependencies on backend team

Flagged for the Laravel workstream — must be confirmed before Phase 1 merges:

1. **Push subscription endpoints**: `POST /donor/push/subscriptions`, `DELETE /donor/push/subscriptions`. Exact shape described in Architectural Decisions.
2. **VAPID public key distribution**: committed to the frontend as a build-time env var (`NEXT_PUBLIC_VAPID_PUBLIC_KEY`). Backend keeps the private key per PRD §11.
3. **Push payload contract**: JSON shape described in Architectural Decisions. Backend must send exactly these fields; any deviation breaks the SW parser.
4. **Push retry policy** (per PRD §7 Retry Logic): "Push: no retry (best effort)". No frontend work needed, but flagged so FE and BE agree.

## Not in this plan (out of MVP scope)

Per PRD §10 and `donor-app.md`:
- SMS / WhatsApp channels (backend-owned workstream)
- Inbound SMS routing (backend webhooks)
- Wave dispatch logic (backend queues)
- Notification logs / analytics UI
- Granular per-type notification preferences UI
- Email channel (not planned)
- USSD (Phase 2 feature)
- Delivery receipts / read-state tracking
