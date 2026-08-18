---
name: do-work
description: Execute a frontend unit of work end-to-end in the GiveBlood Next.js 16 repo — pull, regen API types if wired, plan, implement, verify with lint + tsc + real-browser smoke, then commit. Use when user asks to build a UI feature, fix a frontend bug, add a component or page, wire up a data fetch, or do any implementation work in this repository.
---

# Do Work (GiveBlood Frontend)

Structured workflow for completing a unit of frontend work on the GiveBlood platform — donor app first, hospital portal and admin dashboard later.

**Stack:** Next.js 16 + React 19 + Tailwind v4 + shadcn (`base-nova`, neutral base) + Base UI + Lucide. TanStack Query v5, React Hook Form + Zod, `openapi-fetch` + `openapi-typescript` (wired in Phase 1 of `docs/plans/donor-app.md`), MSW for mocks, Prism for contract tests.

**There is no test runner.** Verification is `npm run lint` + `npx tsc --noEmit` + a real-browser smoke test.

For envelope shapes, error-code mapping, Query/RHF/Zod patterns, token tables, route map, and MSW conventions, see [REFERENCE.md](REFERENCE.md).

## Workflow

### 1. Slice ritual (every slice, before touching code)

- [ ] If the repo has a remote, `git pull`. Skip silently otherwise (project may not be git-initialized yet).
- [ ] If `npm run generate:api` exists, run it to regen `src/lib/api/types.ts` from `docs/giveblood_openapi.yaml` and catch backend drift.
- [ ] Confirm slice scope matches the active plan in `docs/plans/` (no scope creep).
- [ ] Re-skim `docs/GiveBlood_Design_System_Lite.md` for any tokens or rules that touch your slice.
- [ ] Honor the Ubiquitous Language (Shared Doc §2): `Donor`, `Blood Request`, `Donor Response` (`accepted` / `declined` / `no_response`), `Hospital` (UI-labelled "Donation Centre"), `Alert`, `Eligibility`, `Verification Status`. No synonyms in code, types, or UI copy.

If no plan exists for non-trivial work, create one in `docs/plans/` via `/prd-to-plan`. For smaller tasks, a short TodoWrite list is enough.

### 2. Implement

**No TDD — iterate on the rendered output.**

Before writing Next.js 16 APIs (route handlers, layouts, caching, `fetch`, server actions, metadata, etc.) read the relevant guide in `node_modules/next/dist/docs/`. v16 has breaking changes from training data — heed deprecation notices. Tailwind v4 tokens live under `@theme` in `src/app/globals.css`, not a `tailwind.config.ts` — the DS doc's v3 snippet is illustrative; adapt.

Definition of Done as you write:

- [ ] Works on a 360px mobile viewport first; desktop is secondary.
- [ ] Loading, error, and empty states for every data fetch (no silent spinners).
- [ ] No `any` types.
- [ ] API types come from `src/lib/api/types.ts` (generated), never hand-written.
- [ ] Forms use React Hook Form + Zod mirroring the OpenAPI request body. Phone regex `^\+220\d{7}$` with fixed `+220` prefix; age 18–65.
- [ ] Server state via TanStack Query v5 — no raw `fetch` + `useEffect` in components. Polling only where the plan says (10s dashboard active requests, 15s request detail, none elsewhere; `refetchIntervalInBackground: false`).
- [ ] HTTP via the `openapi-fetch` wrapper in `src/lib/api/*` that attaches the bearer token and throws typed `ApiError`s. Map `VALIDATION_FAILED` into RHF via `mapApiErrorToForm`; surface other codes via sonner.
- [ ] Design tokens only: Inter font, **red-600 primary**, slate neutrals, urgency palette (critical=red, urgent=amber, routine=sky) always paired with a text label — never color-only. No new fonts, colors, gradients, emoji in UI copy, or framer-motion.
- [ ] Blood type badges: red-600 bg + white text for every blood type. Never color-coded per type.
- [ ] Lucide icons only. No Material/Heroicons/Font Awesome.
- [ ] Every `<button>` has an explicit `type` attribute.
- [ ] Bearer token stored in React context + `sessionStorage`, never `localStorage`.
- [ ] MSW handlers updated when you add or change an endpoint (keyed off `NEXT_PUBLIC_USE_MOCKS=true`); fixtures match the Shared Doc §14 seed shape.
- [ ] No `console.log` or debug output left behind.
- [ ] Never show `patient_notes` to donors. Never expose full phone numbers outside the direct-contact flow.

**File ownership:** `src/lib/*`, `src/app/layout.tsx`, and `src/app/providers.tsx` are core plumbing. If your slice must touch them, flag it before editing.

### 3. Verify

Run until both pass:

```
npm run lint
npx tsc --noEmit
```

Then **smoke-test in a real browser** — this *is* the test plan:

- [ ] `npm run dev` and open the route you changed.
- [ ] Click through the happy path end-to-end (including any OTP, availability switch, or alert-response flow the slice touches).
- [ ] Resize to 360px (Chrome devtools device toolbar); confirm bottom tab nav, ≥44×44px touch targets, urgency banners visible.
- [ ] Trigger loading, error, and empty states (throttle network, kill the API, toggle `NEXT_PUBLIC_USE_MOCKS`, force an empty fixture).
- [ ] Tab through — focus indicators visible on every interactive element; every input has a `<Label>`; errors wired via `aria-describedby`.

If you cannot run a real browser, say so explicitly — do not claim success from types passing alone.

Optional final check: `npm run build` (catches Next.js 16 build errors `tsc --noEmit` misses, e.g. client/server boundary violations).

When useful, also run `npm run mock:contract` (once Phase 1 adds the script) to validate requests/responses against `docs/giveblood_openapi.yaml` via Prism.

### 4. Commit

- Branch: `{type}/{scope}/{slug}` — e.g. `feat/donor/registration-form`, `fix/alerts/urgency-banner-contrast`, `chore/shell/install-shadcn-set`.
- Message: Conventional Commits, imperative mood, under 72 chars, no trailing period:
  ```
  feat(donor): add registration form
  ```
  Scopes: `donor`, `hospital`, `admin`, `shell`, `api`, `ds` (design system), `mocks`.
- Keep PRs small: <100 lines ideal, <400 max. Split if bigger.
- Do **not** add a "Generated with Claude Code" signature.
