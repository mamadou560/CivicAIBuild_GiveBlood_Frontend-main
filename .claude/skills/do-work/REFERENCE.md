# Reference

Cross-cutting conventions the SKILL.md workflow assumes. Source-of-truth docs win in conflicts: `docs/GiveBlood_Shared_Domain_Doc.md` > `docs/PRDs/*` > `docs/giveblood_openapi.yaml` > this file.

## API envelope

- Base URL: `NEXT_PUBLIC_API_BASE_URL` (dev: `http://localhost:8000/api/v1`).
- Success: `{ data, meta? }`. Paginated endpoints put cursors/counts in `meta`.
- Error: `{ error: { code, message, details? } }`.
- Timestamps: ISO 8601 UTC. IDs: bigint auto-increment.
- Error codes (fixed set):

| Code | Client behavior |
|------|-----------------|
| `VALIDATION_FAILED` | Hydrate RHF field errors from `details.{field}` via `mapApiErrorToForm`. No toast. |
| `UNAUTHENTICATED` | Clear auth context, redirect to `/login` with return URL. |
| `FORBIDDEN` | Sonner error toast. No redirect. |
| `NOT_FOUND` | Route-level: render not-found state. Mutation-level: sonner error. |
| `CONFLICT` | Surface inline on the conflicting field (e.g. duplicate phone → link to `/login`). |
| `RATE_LIMITED` | Inline cooldown message; disable submit until cooldown passes. |
| `SERVER_ERROR` | Sonner error toast with "Retry" action where safe. |
| `OTP_EXPIRED` | Inline on OTP step + "Resend code" action. |
| `OTP_INVALID` | Inline with attempts-remaining copy. |

## HTTP client pattern

- `src/lib/api/client.ts` exports an `openapi-fetch` client typed against `src/lib/api/types.ts`.
- Attaches `Authorization: Bearer <token>` from auth context on every request.
- Throws a typed `ApiError` (carries `code`, `message`, `details`, `status`) on non-2xx.
- Never call `fetch` directly from components or hooks. Always go through the client wrapper.

## Auth

- OTP-only. Donor flow: `POST /donors` → `POST /auth/donor/otp/send` → `POST /auth/donor/otp/verify` → bearer token.
- Token storage: React context + mirror to `sessionStorage` for reload survival. **Never `localStorage`.**
- Logout clears both. Route guard redirects unauthenticated users hitting protected routes to `/login` with a return-URL query param.
- OTP rules (Shared Doc): 5-minute validity, 3 verify attempts, 3 sends/min per phone.

## TanStack Query

- One `QueryClient` per app, provided in `src/app/providers.tsx`. Defaults: `staleTime: 30_000`, `refetchOnWindowFocus: false`, `retry: 1` for reads, `retry: 0` for mutations.
- Polling (only where the plan calls for it; `refetchIntervalInBackground: false` everywhere):

| Route | Interval |
|-------|----------|
| `/dashboard` active requests | 10s |
| `/requests/[id]` | 15s |
| Everything else | none |

- Query keys: tuple form, verb-first — `['donor', 'me']`, `['donor', 'requests', 'active']`, `['request', id]`. Keep them stable; invalidate by prefix.
- Mutations use optimistic updates only where the slice explicitly calls for it (e.g. availability switch). Roll back on error.

## Forms (RHF + Zod)

- Schema lives next to the form component; mirror the OpenAPI request body field-for-field.
- Reusable validators (put in `src/lib/validation.ts` when more than one form needs them):

```ts
export const phone = z.string().regex(/^\+220\d{7}$/, 'Enter a valid Gambian number');
export const age = z.coerce.number().int().min(18).max(65);
export const bloodType = z.enum(['A+','A-','B+','B-','AB+','AB-','O+','O-','unknown']);
```

- `+220` is a fixed, non-editable prefix adornment on phone inputs.
- Errors from the server hydrate via `mapApiErrorToForm(err, setError)`; RHF-local errors render inline, wired via `aria-describedby`.

## Design tokens (Tailwind v4)

Declared once in `src/app/globals.css` under `@theme`. The DS doc's v3 `tailwind.config.ts` snippet is illustrative — adapt.

### Urgency (always paired with a text label)

| Level | Background | Text | Badge copy |
|-------|-----------|------|------------|
| Critical | `bg-red-600` | `text-white` | `CRITICAL` |
| Urgent | `bg-amber-500` | `text-white` | `URGENT` |
| Routine | `bg-sky-600` | `text-white` | `ROUTINE` |

### Blood-stock status

| Status | Color | Condition |
|--------|-------|-----------|
| OK | `text-green-600` | `>= threshold_low` |
| Low | `text-amber-500` | `> threshold_critical && < threshold_low` |
| Critical | `text-red-600` | `<= threshold_critical && > 0` |
| Empty | `text-slate-900` | `0` |

### Blood type badges

All types use the same classes. Never color-code by type.

```tsx
<Badge className="bg-red-600 text-white rounded-full px-3 py-1 text-sm font-semibold">
  {type}
</Badge>
```

### Container widths

| Context | Max width |
|---------|-----------|
| Auth (`/login`, `/register`) | `max-w-sm` |
| `/requests/[id]` | `max-w-lg` |
| `/dashboard`, hospital request form | `max-w-xl` |
| Hospital request tracking | `max-w-4xl` |
| Admin dashboards | `max-w-6xl` |

## Route structure

```
src/app/
├── (donor)/
│   ├── layout.tsx          # bottom tab nav: Home / Centres / Profile
│   ├── page.tsx            # landing + register CTA
│   ├── register/
│   ├── login/
│   ├── dashboard/
│   ├── profile/
│   ├── requests/[id]/      # Alert + Donor Response
│   ├── centres/
│   └── faq/
├── (hospital)/             # hospital staff only (later phases)
├── (admin)/                # super admin only (later phases)
├── providers.tsx           # QueryClient + auth + toaster (core plumbing)
└── layout.tsx              # Inter font, <html>/<body> shell (core plumbing)
```

Alert screens (`requests/[id]`) are full-screen overlays — not tabs. The donor **never** sees `patient_notes`. Full phone numbers are gated behind the direct-contact flow.

## MSW conventions

- Handlers live in `src/lib/mocks/handlers/*.ts`, grouped by resource.
- Fixtures live in `src/lib/mocks/fixtures/*.ts`, typed against generated OpenAPI types — never hand-written shapes.
- Seed shape mirrors Shared Doc §14: 50 donors, 3 staff accounts, 1 admin, 11 hospitals, 5 sample Blood Requests, full inventory.
- Guard activation with `NEXT_PUBLIC_USE_MOCKS=true`; production builds tree-shake MSW out.
- Prism contract-testing runs against `docs/giveblood_openapi.yaml` via `npm run mock:contract` (Phase 1 script).

## Seeded cities

Hardcoded in `src/lib/cities.ts` with `{ name, lat, lng }` centers. Must match backend seed:

Banjul, Serrekunda, Bakau, Brikama, Farafenni, Basse, Soma, Bansang, Janjanbureh, Georgetown, Kerewan, Mansakonko.

## i18n-readiness

MVP is English-only, but all user-facing strings route through `src/lib/i18n/messages.ts`. Don't hardcode copy in JSX when a key would do.
