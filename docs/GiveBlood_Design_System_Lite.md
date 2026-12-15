# GiveBlood, Design System Lite

**Audience:** Frontend team.
**Purpose:** Tokens + principles. Implementation is the FE team's job.
**Stack context:** Tailwind CSS + shadcn/ui on top of Next.js 16.

This doc is intentionally short. Design decisions that aren't in here, make them and be consistent.

---

## 1. Design Principles

In order of priority. Higher beats lower when they conflict.

1. **Legible on a 360px phone first.** Desktop is secondary.
2. **Speed saves lives.** Every second between a hospital posting a request and a donor seeing it matters. Skeletons, optimistic updates, instant feedback.
3. **Urgency is visual.** Critical = red, urgent = amber, routine = blue. Never ambiguous.
4. **Works for everyone.** Nurses at EFSTH, donors on basic smartphones, admins on laptops. Three interfaces, one design language.
5. **Trust through restraint.** This is a health platform. Professional, clean, trustworthy. Not playful, not trendy.

---

## 2. Color Tokens

Tailwind-compatible. Use these exact values.

### Brand
| Token | Value | Tailwind utility |
|-------|-------|------------------|
| `primary` | `#A61B1B` | `bg-primary`, `text-primary` |
| `primary-hover` | `#8F1717` | `bg-primary-hover` |
| `primary-subtle` | `#FDECEC` | `bg-primary-subtle` |
| `brand` | `#750000` | `bg-brand`, `text-brand` |
| `navy` | `#0F2744` | `bg-navy`, `text-navy` |

`primary` is the interactive color: buttons, selected controls, active tabs, and primary links. `#750000` is only the deep brand mark (logo, strong accent). Do not use it as the default fill for buttons or selections. Emergency red stays `#DC2626`. Do not remap Tailwind `red-600` to the brand.

### Neutrals (slate scale)
| Token | Value | Usage |
|-------|-------|-------|
| `text-primary` | `slate-900` | Body text |
| `text-secondary` | `slate-600` | Secondary text, labels |
| `text-muted` | `slate-400` | Placeholders, disabled |
| `surface` | `white` | Default background |
| `surface-muted` | `slate-50` | Cards, subtle sections |
| `border` | `slate-200` | Default borders |
| `border-strong` | `slate-300` | Input borders |

### Semantic
| Token | Value | Usage |
|-------|-------|-------|
| `success` | `green-600` | Verified badge, donation confirmed, fulfilled |
| `success-subtle` | `green-50` | Success bg |
| `warning` | `#D97706` | Urgent urgency, low stock, pending |
| `warning-subtle` | `amber-50` | Warning bg |
| `destructive` / emergency | `#DC2626` | Critical urgency, errors |
| `destructive-subtle` | `red-50` | Error bg |
| `info` | `#0F766E` (teal) | Routine urgency, informational |
| `info-subtle` | `teal-50` | Info bg |

### Urgency colors (CRITICAL: must be consistent across all interfaces)
| Urgency | Background | Text | Badge |
|---------|-----------|------|-------|
| Critical | `emergency` `#DC2626` | `white` | Solid emergency red |
| Urgent | `warning` `#F59E0B` | `white` | Solid amber |
| Routine | `info` `#0F766E` | `white` | Solid teal |

### Blood stock status colors
| Status | Color | Condition |
|--------|-------|-----------|
| OK | `green-600` | >= threshold_low |
| Low | `amber-500` | > threshold_critical AND < threshold_low |
| Critical | `red-600` | <= threshold_critical AND > 0 |
| Empty | `slate-900` (black) | 0 |

---

## 3. Typography

### Font
**Inter** (Google Fonts). Variable font, one `<link>`.

```tsx
// app/layout.tsx
import { Inter } from 'next/font/google';
const inter = Inter({ subsets: ['latin'], variable: '--font-inter' });
```

Fallback stack: `system-ui, -apple-system, Segoe UI, Roboto, sans-serif`.

### Scale

| Token | Size (mobile) | Size (desktop) | Tailwind | Usage |
|-------|---------------|----------------|----------|-------|
| `display` | 30px / 36 lh | 36px / 40 lh | `text-3xl md:text-4xl` | Landing hero |
| `h1` | 24px / 32 lh | 30px / 38 lh | `text-2xl md:text-3xl` | Page titles |
| `h2` | 20px / 28 lh | 24px / 32 lh | `text-xl md:text-2xl` | Section titles |
| `h3` | 18px / 26 lh | 18px / 26 lh | `text-lg` | Card titles |
| `body` | 16px / 24 lh | 16px / 24 lh | `text-base` | Body text |
| `small` | 14px / 20 lh | 14px / 20 lh | `text-sm` | Secondary, meta |
| `caption` | 12px / 16 lh | 12px / 16 lh | `text-xs` | Labels, helper text |

### Weights
- Regular (400): body
- Medium (500): UI labels, buttons
- Semibold (600): headings, emphasis
- Bold (700): only stats callouts (big numbers on dashboard)

**Do not use italic** except for one use case: quoted Wolof terms ("*Ndox* means water").

---

## 4. Spacing Scale

Tailwind's default 4px base. Common choices:

| Use case | Class |
|----------|-------|
| Within an input group | `gap-1` (4px) |
| Related form fields | `gap-3` (12px) |
| Card inner padding | `p-4` (16px) or `p-6` (24px) |
| Section spacing | `space-y-6` (24px) or `space-y-8` (32px) |
| Page padding (mobile) | `px-4 py-6` |
| Page padding (desktop) | `px-6 py-8` or `px-8 py-10` |

**Rule:** Use multiples of 4. Never invent a custom 13px margin.

---

## 5. Border Radius

Base radius is `--radius: 0.875rem` (14px) in `src/app/globals.css`; every `rounded-*` step derives from it.

| Element | Radius | Tailwind |
|---------|--------|----------|
| Inputs, buttons, nav items | `14px` | `rounded-lg` / `rounded-xl` |
| Cards, stat cards | `21px` | `rounded-2xl` |
| Dialogs, sidebars, sheets, sign-in cards | `26px` | `rounded-3xl` |
| Pills, badges, blood type badges | `9999px` | `rounded-full` |

**No sharp corners (`rounded-none`) anywhere.**

---

## 6. Elevation, Glass and Dark Mode

### Shadows
Shadows are soft and layered (a short contact shadow plus a long diffuse one) and come from `--elevation-1..3`, which adapt in dark mode.

| Level | When | Tailwind |
|-------|------|----------|
| 1 | Cards, inputs | `shadow-sm` / `shadow-xs` |
| 2 | Hover, popovers, glass chrome | `shadow-md` |
| 3 | Dialogs, menus, sign-in cards | `shadow-lg` |

**Don't use `shadow-xl` or larger.**

### Glass (`glass` utility)
Frosted, translucent surface. **Only for floating chrome**: sidebars, the mobile top bar and tab bar, the slide-out menu. Content people read (cards, tables, forms) stays on solid surfaces (`bg-card` or the `surface` utility) so text contrast never depends on what is behind it. `glass` falls back to a solid fill when `backdrop-filter` is unsupported or the user prefers reduced transparency.

### Dark mode
- Light / Dark / Match system, chosen from the sidebar or the tab bar. Stored in `localStorage` (`giveblood-theme`) and applied before first paint by an inline head script.
- Use tokens (`bg-card`, `text-foreground`, `text-muted-foreground`, `border-border`). Never `bg-white`.
- Raw Tailwind palette classes still work: `src/styles/dark-palette.css` (generated by `scripts/generate-dark-palette.mjs`) inverts the slate scale, turns hue tints (50-300) into translucent washes and lightens dark hue *text*. Solid fills (`bg-red-600`, `bg-emergency`, ...) keep their color so white text stays readable.
- Charts read `var(--chart-*)`, `var(--border)` and `var(--muted-foreground)`, not hex values.

### Ambient background
The page background carries two very faint radial washes (brand red and sky) so glass has something to pick up. This is the only sanctioned gradient besides the landing-page bubble.

---

## 7. Component Principles

### Buttons
- **Primary:** solid red-600, white text. Use once per screen at most. Reserved for: "Send Alert", "I'm Available", "Register".
- **Secondary:** slate outline, slate-900 text. For secondary actions.
- **Destructive:** solid red-800, white text. For cancel, deactivate.
- **Ghost/Link:** no border, primary text. For tertiary actions.
- **Success:** solid green-600, white text. For "Confirm Donation", "Verify".

Heights: `h-10` (40px, default), `h-9` for compact, `h-11` for primary CTAs on mobile forms, `h-14` for the "I'm Available" mega-button on alert screens.

### Inputs
- Height: `h-10`, always.
- Border: `border-slate-300`, focus `ring-2 ring-red-500 border-red-500`.
- Error state: `border-red-500`, helper text `text-red-600`.
- Always paired with a visible `<Label>`. No floating labels, no placeholder-as-label.

### Cards
- `bg-white border border-slate-200 rounded-lg p-4 md:p-6`.
- On mobile list pages, prefer cards over tables.
- On desktop dense data pages, use `table` with subtle zebra striping.

### Badges
- `rounded-full px-2.5 py-0.5 text-xs font-medium`.
- Blood type badges: white text on semantic color bg matching the blood type group.
- Urgency badges: use urgency colors (critical=red, urgent=amber, routine=blue).
- Status badges: verified=green, unverified=slate, available=green, unavailable=slate.

### Toasts
- Top-right on desktop, top-center on mobile.
- Auto-dismiss after 4s for success, sticky for errors.
- One action max ("Retry", "View", "Dismiss").

### Blood Type Badge Component
```tsx
// Consistent across all interfaces
<Badge className="bg-red-600 text-white rounded-full px-3 py-1 text-sm font-semibold">
  O+
</Badge>
```

All blood types use the same red-600 background. Don't color-code by blood type.

---

## 8. Layout

### Page container widths
| Context | Max width |
|---------|-----------|
| Auth pages (login, register) | `max-w-sm` (384px) |
| Donor alert response screen | `max-w-lg` (512px) |
| Donor dashboard | `max-w-xl` (576px) |
| Hospital request form | `max-w-xl` (576px) |
| Hospital request tracking | `max-w-4xl` (896px) |
| Admin dashboards | `max-w-6xl` (1152px) |

### Donor App navigation (`src/components/nav/bottom-tabs.tsx`)
- Below `md`: floating glass tab bar, 3 tabs (Home, Centres, Profile/FAQ) plus a light/dark button.
- From `md` up: the same destinations in a floating glass sidebar (256px) with the appearance switch.
- Alert screens (`/requests/[id]`) are full-screen: no tab bar, no sidebar.

### Staff navigation (Hospital + Admin, `src/components/nav/portal-shell.tsx`)
- From `md` up: floating glass sidebar (256px, inset 12px, `rounded-3xl`). Logo at top, nav items, appearance switch and user card with sign-out at the bottom.
- Below `md`: glass top bar with a menu button; the same sidebar content opens as a slide-out sheet.

### Route structure
```
app/
├── (donor)/              → Public donor flows
│   ├── page.tsx          → Landing / register CTA
│   ├── register/
│   ├── login/
│   ├── dashboard/
│   ├── requests/[id]/    → Alert response screen
│   ├── profile/
│   └── centres/
├── (hospital)/           → Hospital staff only
│   ├── hospital/
│   │   ├── dashboard/
│   │   ├── requests/
│   │   │   ├── new/
│   │   │   └── [id]/     → Request tracking
│   │   ├── donors/
│   │   └── inventory/
├── (admin)/              → Super admin only
│   ├── admin/
│   │   ├── dashboard/
│   │   ├── donors/
│   │   ├── hospitals/
│   │   ├── requests/
│   │   └── settings/
└── layout.tsx
```

---

## 9. Icons

**Lucide React** only (`npm i lucide-react`). Already shipped with shadcn.

Key icons for GiveBlood:
- `Droplets` - blood/donation
- `Heart` - donor profile
- `Siren` - critical urgency
- `Clock` - urgent/routine
- `MapPin` - location/centres
- `Phone` - contact
- `CheckCircle` - verified, confirmed
- `XCircle` - declined, error
- `Bell` - alerts
- `BarChart3` - dashboard stats

Size: `16px` (inline with text), `20px` (default), `24px` (primary buttons).

Don't mix icon libraries. No Material Icons, no Heroicons, no Font Awesome.

---

## 10. Motion

Minimal. Functional, not decorative.

| Where | Animation |
|-------|-----------|
| Page transitions | None |
| Modal open/close | `transition-opacity duration-150` |
| Button hover | `transition-colors duration-150` |
| Toast enter/exit | Library default (sonner) |
| Skeleton loading | `animate-pulse` |
| New donor response row | `animate-in fade-in` (subtle, one-time) |

**No fancy page transitions. No framer-motion.**

---

## 11. Accessibility Minimums

| Check | Target |
|-------|--------|
| Color contrast | WCAG AA, 4.5:1 for body, 3:1 for large text |
| Focus indicators | Visible on every interactive element |
| Keyboard navigable | Tab through every form, every button |
| Labels | Every input has a `<Label>` |
| Alt text | Every meaningful image has `alt` |
| Error association | Errors linked to inputs via `aria-describedby` |
| Touch targets | Minimum 44x44px on mobile |
| Urgency badges | Not color-only: include text label (CRITICAL, URGENT, ROUTINE) |

---

## 12. Tailwind Config Snippet

Add to `tailwind.config.ts`:

```ts
import type { Config } from 'tailwindcss';

const config: Config = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          50:  '#FEF2F2',
          100: '#FEE2E2',
          500: '#EF4444',
          600: '#F01E2C',  // primary (brand medical red)
          700: '#B91C1C',
          900: '#7F1D1D',
        },
      },
      fontFamily: {
        sans: ['var(--font-inter)', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [require('tailwindcss-animate')],
};

export default config;
```

---

## 13. shadcn/ui Components We Install

Only these. Do not install the full shadcn catalog.

```bash
npx shadcn@latest add button input label form dialog \
  dropdown-menu card badge tabs table \
  select radio-group skeleton alert avatar toast \
  switch separator
```

---

## 14. The Alert Response Screen (Special Attention)

This is the most important screen in the entire app. A donor sees this when someone needs blood. It must be:

- **Instant to load** (pre-cached via service worker)
- **Unmissable urgency** (full-width urgency banner at top, color-coded)
- **One-tap response** ("I'm Available" is a large `h-14` green button, "Can't Right Now" is ghost)
- **Minimal info** (blood type, hospital, distance, urgency - nothing else)
- **Map visible** (small map showing hospital location)

```
┌──────────────────────────────┐
│  🔴 CRITICAL                │  <- full-width urgency banner
│                              │
│     O+  Blood Needed         │  <- blood type, large
│     EFSTH, Banjul            │  <- hospital
│     2.1 km away              │  <- distance
│                              │
│     ┌──────────────────┐     │
│     │   [mini map]     │     │  <- hospital pin
│     └──────────────────┘     │
│                              │
│  ┌──────────────────────┐    │
│  │   I'M AVAILABLE      │    │  <- h-14, green-600, full width
│  └──────────────────────┘    │
│                              │
│  Can't right now             │  <- ghost button, centered
│                              │
│  Contact: Dr Sowe, 7XXXXXX   │  <- only shown after accepting
└──────────────────────────────┘
```

---

## 15. Don'ts

- Don't introduce a new font.
- Don't introduce a new color outside this palette.
- Don't use emoji in UI copy.
- Don't use drop shadows for decoration.
- Don't use gradients, except the ambient page wash and the landing bubble (§6).
- Don't put body text on glass. Glass is for navigation chrome only.
- Don't animate anything for more than 300ms.
- Don't make blood type badges different colors per type. One red for all.
- Don't show patient_notes to donors. Ever.
- Don't show full phone numbers to anyone except the direct contact flow.

---

*If you want to break one of these rules, pair with another dev and make the case. If the case is good, we update this doc.*
