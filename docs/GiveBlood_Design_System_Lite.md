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
3. **Urgency is visual.** Critical = rose, urgent = amber, routine = teal. Never ambiguous, never colour alone.
4. **Works for everyone.** Nurses at EFSTH, donors on basic smartphones, admins on laptops. Three interfaces, one design language.
5. **Trust through restraint.** This is a health platform. Professional, clean, trustworthy. Not playful, not trendy.

---

## 2. Color Tokens

The visual identity follows a dark editorial reference: near-black ink, warm rose-grey neutrals, one rose accent, hairline borders and no shadows. Dark mode uses the reference values exactly; light mode is derived from the same scale. All tokens live in `src/app/globals.css` (`:root` and `.dark`).

### Brand (rose)
| Token | Light | Dark | Use |
|-------|-------|------|-----|
| `primary` | `#E11D48` | `#E11D48` | Button and selected fills. White text on it is 4.7:1. |
| `primary-hover` | `#BE123C` | `#BE123C` | Hover fill |
| `primary-subtle` | rose 10% | rose 12% | Active nav item, tinted panels |
| `brand` | `#BE123C` | `#F43F5E` | Rose as **text**: highlighted words, kickers, links. `text-primary` resolves to this. |

Tailwind `red-*` is remapped to the rose scale (`src/styles/dark-palette.css`), so every red in the app is the same rose.

### Neutrals (warm rose-grey)
| Role | Light | Dark (reference) |
|------|-------|------------------|
| Page background (`background`) | `#FAF7F8` | `#0A0A0A` ink |
| Surface (`card`) | `#FFFFFF` | `#151113` ink-2 |
| Raised / popover | `#FFFFFF` | `#1E181B` ink-3 |
| Hairline (`border`) | `#E7DFE2` | `#241E21` line-soft |
| Strong hairline (`border-strong`, inputs) | `#D3C8CC` | `#332A2E` line |
| Text (`foreground`) | `#0A0A0A` | `#F6F1F2` fg |
| Secondary text (`muted-foreground`) | `#5F5257` | `#B8AAAF` fg-2 |
| Labels (`faint`) | `#76686E` | `#8C7E84` fg-3 (lifted from `#7E7076` for 4.5:1) |

`slate-*` and `gray-*` classes map to this scale in both modes.

### Semantic
| Token | Value | Use |
|-------|-------|-----|
| `success` | `green-600`; dark text `#3DD68C` | Verified, donation confirmed, fulfilled |
| `warning` | `#D97706`; dark text `#FDD835` | Urgent, low stock, pending |
| `destructive` / emergency | rose | Critical urgency, errors |
| `info` | `#0F766E` | Routine urgency |

### Urgency colors (must be consistent across all interfaces)
| Urgency | Badge | Label |
|---------|-------|-------|
| Critical | Solid emergency rose, white text | CRITICAL |
| Urgent | Solid amber, white text | URGENT |
| Routine | Solid teal, white text | ROUTINE |

### Chart series
The reference's three accents, stepped for chart use and validated with the dataviz palette validator:

| Series | Light | Dark |
|--------|-------|------|
| 1 | `#E11D48` | `#F43F5E` |
| 2 | `#B7860B` | `#C79500` |
| 3 | `#14895A` | `#24B072` |

Series 2 and 3 sit just under the colour-blind separation target, so multi-series charts always ship a legend, a table view, and dashed lines for series 2 (`6 4`) and 3 (`2 3`). Single-series charts use `--chart-1`.

---

## 3. Typography

### Fonts (`next/font/google`, set in `src/app/layout.tsx`)
| Role | Font | Weights | Token / class |
|------|------|---------|---------------|
| Display (headings, big numbers) | **Poppins** | 500-800 | `font-display`, all `h1`-`h3` |
| Body | **Figtree** | 400-700 | `font-sans` (default) |
| Labels, kickers, meta | **JetBrains Mono** | 400, 700 | `font-mono`, `eyebrow`, `label-mono` |

### Scale
| Style | Size | Line height | Tracking | Where |
|-------|------|-------------|----------|-------|
| Hero (`h1` on home) | `clamp(2.75rem, …, 6rem)`, 800 | 0.95 | -0.045em | Home page only |
| Section heading (`h2`) | `clamp(1.8rem, …, 3.6rem)`, 700 | 1.1 | -0.03em | Home sections, max 19ch |
| Page title (`page-title`) | `clamp(1.75rem, …, 2.5rem)`, 700 | 1.1 | -0.03em | Every app page `h1` |
| Card title (`h3`) | 20px, 700 | 1.2 | -0.02em | Cards |
| Lede | 17-20px | 1.55 | 0 | Under headings, `text-muted-foreground`, max 60ch |
| Body | 16px | 1.55 | 0 | |
| Kicker (`eyebrow`) | 11px mono, uppercase | 1.4 | 0.2em | Above headings, rose, with a fading rule |
| Label (`label-mono`) | 10.5px mono, uppercase | 1.4 | 0.15em | Stat names, meta, footers, `faint` colour |

### Highlighted phrases
Wrap one phrase per heading in `<em>`: it renders upright and rose (`:is(h1,h2,h3) em`). Never italic, never more than one phrase per heading.

---

## 4. Spacing Scale

Tailwind's default 4px base. Common choices:

| Use case | Class |
|----------|-------|
| Within an input group | `gap-1` (4px) |
| Related form fields | `gap-3` (12px) |
| Card inner padding | `p-5` or `p-6` (`md:p-7` for feature cards) |
| Section spacing | `gap-6` (24px); home sections `py-16 md:py-24` |
| Page padding | `px-4 sm:px-6 md:px-8 2xl:px-10`, `pt-6 md:pt-8` |

**Rule:** Use multiples of 4.

---

## 5. Border Radius

Near-square, as in the reference. The scale is fixed in `@theme` in `globals.css`:

| Class | Radius | Use |
|-------|--------|-----|
| `rounded-sm` | 2px | Badges, chips, tab items |
| `rounded-md` / `rounded-lg` | 3px | Buttons, inputs, cards, nav items |
| `rounded-xl` / `rounded-2xl` | 4px | Larger panels |
| `rounded-3xl` | 6px | Dialogs, sheets |
| `rounded-full` | circle | Status dots and avatars only |

---

## 6. Surfaces, Elevation and Dark Mode

### Surfaces
- `surface`: card fill + 1px `border` hairline. The default for content.
- `surface-accent`: rose hairline + faint rose gradient wash. Use for the one item that should stand out in a group (the featured audience, the example alert, the closing call to action).
- `glass`: solid chrome surface (sidebar, top bar, tab bar). The name is kept for compatibility; it is no longer translucent.

### Shadows
None on content. Hairlines separate surfaces. Only overlays (dialogs, menus, popovers) use `--elevation-3`.

### Background
`body` carries the reference's two rose radial glows (top-left 16%, bottom-right 10% in dark; softer in light). Together with the kicker rule and the hero underline, these are the only gradients.

### Dark mode
- Light / Dark / Match system, chosen from the sidebar or tab bar. Stored in `localStorage` (`giveblood-theme`) and applied before first paint by an inline head script.
- Use tokens (`bg-card`, `text-foreground`, `text-muted-foreground`, `border-border`). Never `bg-white`.
- `src/styles/dark-palette.css` is generated by `scripts/generate-dark-palette.mjs`. Do not edit it by hand.

---

## 7. Component Principles

### Buttons
- **Primary:** rose fill (`bg-primary`), white text, square corners, no shadow.
- **Outline:** `border-strong` hairline, transparent; hover turns the border rose with a faint rose wash.
- **Ghost/Link:** no border; links use `text-primary` (rose).

Heights: `h-9` default, `h-11` on mobile forms and toolbars, `h-12` for page-level calls to action, `h-14` for the alert response button.

### Inputs
- `border-input` (`border-strong`), focus ring rose.
- Always paired with a visible `<Label>`.

### Cards
- `surface rounded-md p-5`. No shadow. One `surface-accent` card per group at most.
- Stat cards: `label-mono` name, Poppins 700 number at 2rem, muted hint.
- Accent strip: every card keeps its neutral hairline and adds a 2px `--accent-strip` corner mark (44px along the top, plus the full height of the left edge). Use `surface`, or add `card-accent` to inline card classes. Never outline a whole card in rose.
- `surface-accent` (featured) cards carry corner brackets top-left and bottom-right instead.
- Cards with a `border-l-4` status rail get the top strip only, so the two do not clash.

### Badges
- `rounded-sm px-2.5 py-0.5 text-xs font-semibold`.
- Blood type badges: one rose fill for every type. Never colour-code by type.
- Urgency badges: urgency colours plus the text label, never colour alone.

### Navigation
- Active item: `bg-primary-subtle text-brand` with a rose inset hairline, as in the reference's highlighted step. No solid fill, no glow.
- Home page navbar links: mono, uppercase, 0.18em tracking, `faint` colour, rose on hover.

### Empty states
`EmptyState` (in `src/components/shared/query-states.tsx`): dashed hairline panel, a faint sketch of the content to come (`bars`, `line`, `list`, `donut`, `grid`), a title, what fills it, and a next step when there is one.

---

## 8. Layout

### Content width
Dashboard pages fill the content area beside the sidebar, with no max width. Long text is capped by line length instead: ledes and paragraphs `max-w-[60ch]`, section headings `max-w-[19ch]`. Sign-in and register stay narrow (`max-w-sm`).

### Page header
Every portal page starts with a mono kicker (the centre or dashboard name) above the `page-title`. Donor pages use the app name.

### Donor App navigation (`src/components/nav/bottom-tabs.tsx`)
- Below `md`: tab bar fixed at the bottom with a light/dark button.
- From `md` up: a full-height sidebar flush with the window edge (256px).
- Hidden on the home page (which has its own top navbar) and on alert screens (`/requests/[id]`).

### Staff navigation (Hospital + Admin, `src/components/nav/portal-shell.tsx`)
- From `md` up: full-height sidebar flush with the window edge (256px). Logo, nav items, appearance switch and user card with sign-out.
- Below `md`: top bar with a menu button; the same content opens as a slide-out sheet.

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

## 12. Where Tokens Live

Tailwind v4: there is no `tailwind.config.ts`. Tokens are CSS variables in `src/app/globals.css` (`:root`, `.dark`, and the `@theme inline` block that exposes them as utilities). Custom utilities (`surface`, `surface-accent`, `glass`, `eyebrow`, `label-mono`, `page-title`) are defined there too.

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

- Don't introduce a font beyond Poppins, Figtree and JetBrains Mono.
- Don't introduce a colour outside this palette. No blue, no new accents.
- Don't use emoji in UI copy.
- Don't use shadows on content. Hairlines separate surfaces.
- Don't use gradients beyond the page glows, the kicker rule, the hero underline and `surface-accent` (§6).
- Don't round corners past 6px, except dots and avatars.
- Don't italicise highlighted phrases. Use `<em>`, which renders upright and rose.
- Don't animate anything for more than 300ms.
- Don't make blood type badges different colors per type. One rose for all.
- Don't show patient_notes to donors. Ever.
- Don't show full phone numbers to anyone except the direct contact flow.

---

*If you want to break one of these rules, pair with another dev and make the case. If the case is good, we update this doc.*
