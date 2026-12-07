# Design System — Stadium Data UI 2.0

Legend: **APPROVED** = owner-approved direction · **PROPOSED** = starting value, contrast-checked, may be tuned ·
**OPEN** = needs owner decision · **PENDING** = implementation detail fixed during the named phase.
All contrast figures are computed with the WCAG 2.x formula (Phase 0, `contrast.mjs` / `contrast2.mjs`); they are
measurements of colour pairs, not of the running UI.

## 1. Design concept — APPROVED

Stadium Data UI 2.0: evolutionary redesign combining a sports-broadcast scoreboard feel, data-first football UI and
per-league identity, on top of the existing pitch/green identity, top navigation and horizontal ticker.

## 2. Design philosophy — APPROVED

Football first, data first. Dense but readable. Consistent components. Purposeful colour and motion. Refine, don't
replace. Must not look like a generic AI/SaaS dashboard.

## 3. Visual references — APPROVED

Flashscore, FotMob, Sofascore, Sky Sports, premierleague.com, uefa.com/uefachampionsleague — principles only; no
copied assets, code, photos, logos or protected branding.

## 4. Colour system

### 4.1 Decisions — APPROVED (Phase 0 owner direction)

- **Default accent becomes Emerald** (dark `#10B981`, light `#047857`).
- **Amber Gold is kept as the achievement / reward colour** (trophies, medals, rankings, prediction points, x2,
  badges, streaks). It is not removed from the identity.
- **AccentPicker is preserved**: all 8 presets (default + green, blue, violet, rose, teal, orange, pink) and the
  custom colour input; existing `ft_accent` values in users' `localStorage` must keep working and must not be reset.
- **Semantic status colours are independent** of both user and league accents.
- League accent must not override the user accent; user accent must not override league identity; neither
  overrides semantic colours.

### 4.2 Token layers — PROPOSED (dependency map)

```
Layer 0  THEME BASE      (per theme, fixed)        --ft-bg, --ft-surface, --ft-elevated, --ft-header,
                                                   --ft-border, --ft-border-strong, --ft-ink, --ft-ink-2
Layer 1  BRAND           (per theme, fixed)        --ft-brand (emerald), --ft-pitch, --ft-pitch-strong,
                                                   --ft-pitch-line, --ft-mow-stripe, header gradient
Layer 2  USER ACCENT     (AccentPicker; default =  --ft-accent, --ft-accent-strong, --ft-accent-bright,
                          brand)                   --ft-accent-soft, --ft-on-accent  (names unchanged)
Layer 3  LEAGUE ACCENT   (per selected league,     --ft-league, --ft-on-league  (scoped to league chrome via
                          scoped)                   a data-league attribute on the league bar/header only)
Layer 4  REWARD          (per theme, fixed)        --ft-reward, --ft-reward-text, --ft-reward-soft
Layer 5  SEMANTIC        (per theme, fixed)        --ft-win, --ft-draw, --ft-loss, --ft-zone-qualify,
                                                   --ft-zone-relegate, --ft-live, --ft-danger, --ft-success
```

Usage rules (who may read which layer):

| Element | Layer |
|---|---|
| Page/card backgrounds, borders, body text | 0 |
| Navbar, pitch backdrop, wordmark, primary CTA default | 1 (via accent when user overrides — see below) |
| Selected view tab, focus ring, toggles, primary buttons, links | 2 |
| Selected league tab indicator, league header strip, small league dots | 3 |
| Medals, rank 1–3 chips, points, x2, badges, streaks, trophies | 4 |
| Form W/D/L, standings zones, LIVE, errors, success | 5 |

- `theme.js` keeps writing only the 5 `--ft-accent*` variables (same names, same storage key `ft_accent`).
- Bootstrap `--bs-primary`/`--bs-link-color` are mapped to layer 2 so Bootstrap components follow the user accent
  (fixes F-13).
- Today the qualification zone and the standings legend read `--ft-accent` (F-05) → they move to layer 5 first,
  with today's colour values, before any palette change.
- Radar pair (`--ft-radar-a/b`, Okabe-Ito) stays independent (data-vis colours, colour-blind safe).

### 4.3 OPEN decisions for the owner

1. **Light page background.** Current `#c8ddbd` "grass" is a deliberate identity choice (`index.css:32-40`).
   Proposed `#F4F7F5` is calmer but loses the grass feel. Measured: emerald link `#047857` on `#c8ddbd` = **3.80 ✘**,
   on `#F4F7F5` = 5.08 ✔, on a lighter grass `#E3EDDF` = 4.56 ✔. Options: (a) `#F4F7F5`, (b) lighter grass
   `#E3EDDF` (recommended — keeps identity, passes), (c) keep `#c8ddbd` and never place text/links directly on it.
2. **Theme-aware accent derivation** in `theme.js`: derive a text-safe variant per theme from the stored hex so all
   presets pass (F-06). Stored values stay untouched; this changes how the colour is applied. Approve?
3. **Header 3D ball** (F-09): keep three.js ball, or replace with an original SVG ball in the header (3D kept for
   Today / Match detail / statue)?
4. **Content width** at ≥ 1440 px: keep 960 px (current, pitch lines visible at the sides) or widen data views
   (e.g. 1120 px)?
5. **Iconography** (F-17): replace emoji in navigation/status with a small hand-authored inline SVG set
   (no new dependency)? Emoji would remain in user content (reactions, forum).
6. **Doc correction** (F-02): update `CLAUDE.md` and the skill from "15 s" to "60 s" maintenance poll.

### 4.4 Dark theme tokens — PROPOSED

| Token | Value | Measured |
|---|---|---|
| `--ft-bg` | `#091710` | ink 16.68 |
| `--ft-surface` | `#10231A` | ink 14.91, ink-2 6.36 |
| `--ft-elevated` | `#162B21` | ink 13.59, ink-2 5.80 |
| `--ft-header` | `#19382B` | ink 11.60, ink-2 4.95 |
| `--ft-border` (decorative dividers) | `#243E34` | 1.42 vs surface — decorative only |
| `--ft-border-strong` (inputs, focusable outlines) | `#557868` (PROPOSED addition) | 3.34 vs surface, 3.05 vs elevated |
| `--ft-accent` default / hover | `#10B981` / `#34D399` | as text: 6.48 on surface |
| `--ft-on-accent` | `#091710` | 7.25 on `#10B981`, 9.57 on hover |
| `--ft-ink` | `#F0F5F2` | — |
| `--ft-ink-2` (secondary) | `#91A69A` | ≥ 4.95 on all dark surfaces |
| `--ft-reward` | `#F0A93A` | 7.45 on elevated; `#091710` on it 9.15 |

### 4.5 Light theme tokens — PROPOSED

| Token | Value | Measured |
|---|---|---|
| `--ft-bg` | OPEN (§4.3-1): `#F4F7F5` or `#E3EDDF` | ink 13.69 / 12.27 |
| `--ft-surface` | `#FFFFFF` | ink 14.77 |
| `--ft-border-strong` | `#7D9186` (PROPOSED addition) | 3.35 vs white, 3.11 vs `#F4F7F5` |
| `--ft-accent` default (also links) | `#047857` | 5.48 on white, 5.08 on `#F4F7F5` |
| `--ft-on-accent` | `#FFFFFF` | 5.48 |
| `--ft-ink` | `#182C22` | — |
| `--ft-ink-2` (secondary) | **`#526459`** (proposed) | 6.31 on white, 5.85 on `#F4F7F5`, 5.25 on `#E3EDDF`; (4.37 ✘ on `#c8ddbd`) |
| `--ft-reward-text` | `#92400E` | 7.09 on white |
| `--ft-reward` (fills) | `#B45309` / `#F5A623` | current amber values retained for fills |

Emerald `#10B981` must not be used as text on light surfaces (2.54 ✘).

### 4.6 Semantic tokens — PROPOSED

| Token | Light | Dark | Measured |
|---|---|---|---|
| `--ft-win` (dot fill) | `#15803D` + white letter | `#16A34A` + `#091710` letter | 5.02 / 5.58 |
| `--ft-draw` | `#57534E` + white | `#A8A29E` + `#091710` | 7.63 / 7.29 |
| `--ft-loss` | `#B91C1C` + white | `#F87171` + `#091710` | 6.47 / 6.65 |
| `--ft-zone-relegate` | `#B91C1C` | `#F87171` | 6.47 / 5.94 |
| `--ft-zone-qualify` | emerald family distinct from accent use, PENDING Phase 1 | — | — |
| `--ft-live` | `#DC2626` | `#F87171` | 4.83 / 5.94 |

Meaning is never colour-only: form dots keep the letter, zones keep position + edge line, LIVE keeps the text.

### 4.7 League accents — PROPOSED values (original hues, no logos)

Applied only to: selected league tab indicator, league header strip, small league dots. Never full recolour.

| League | Light | Dark | Measured (light on white / dark on surface) |
|---|---|---|---|
| PL | `#5B2A86` | `#B48CE0` | 9.90 / 6.08 |
| PD | `#C2410C` | `#FB923C` | 5.18 / 7.26 |
| BL1 | red family — **must differ from `--ft-zone-relegate`**, PENDING | — | — |
| SA | `#1D4ED8` | `#60A5FA` | 6.70 / 6.47 |
| FL1 | `#0F766E` | `#2DD4BF` | 5.47 / 8.83 |
| CL | `#1E3A8A` | `#93C5FD` | 10.36 / 9.12 |

### 4.8 Accent preset behaviour — current state (measured, see UI_AUDIT §8.1)

All presets are applied with the same hex in both themes. Failures below 4.5:1: green, teal, orange as button fill
with white text (light); blue, violet, rose, teal, pink as text on dark surfaces. Proposed fix: §4.3-2.

## 5. Dark and light theme strategy

- Light remains the default theme (`ft_theme || 'light'`); no change to default behaviour.
- Both themes first-class; every token defined in both.
- PENDING Phase 1: pre-paint theme application (inline script in `index.html`, verified against the Vite build) to
  avoid a light frame for dark users (F-20, unmeasured); `meta theme-color` per theme.

## 6. Typography — APPROVED

- **Keep Be Vietnam Pro** (text, full Vietnamese support) and **Oswald** (`--ft-num-font`, numerals/scores).
  No Inter / Barlow Condensed unless a verified technical issue justifies a proposal (none found).
- `font-variant-numeric: tabular-nums` on all numeric columns, scores, clocks, points (today only `.ft-num`).
- Oswald is used for digits only (it is loaded without Vietnamese subset concerns because text stays Be Vietnam Pro).
- PROPOSED type scale (rem): 0.75 caption · 0.8125 meta · 0.875 table/body-sm · 1 body · 1.125 section title ·
  1.375 page title · scores 1.5–2.25 (Oswald). Replaces 39 ad-hoc sizes progressively.

## 7. Spacing — APPROVED

4 px base / 8 px rhythm: 4, 8, 12, 16, 24, 32, 48. Map to Bootstrap spacers where they match (1=4, 2=8, 3=16, 4=24,
5=48). Table rows 40–44 px desktop; touch targets ≥ 44 px on mobile.

## 8. Borders, radius, surfaces — APPROVED

- Radius tokens: `--ft-r-sm 4px` (chips, form dots stay circular), `--ft-r-md 6px` (buttons, inputs, tabs),
  `--ft-r-lg 8px` (cards, dialogs). Pills only for status chips/badges. Replaces 17 current values.
- Thin borders, flat surfaces, at most one nesting level. Shadows: `--ft-shadow-rest`, `--ft-shadow-lift` only.
- Reduce `backdrop-filter`, navbar pointer glow and decorative gradients (F-22); keep header stripe subtly.

## 9. Component principles — APPROVED

Reuse/restyle first. Every interactive component defines default, hover, active, selected, focus-visible,
disabled, loading, error. Planned shared primitives (Phase 2): Button, IconButton, Tab/SegmentedTabs, Chip/Badge,
Dialog (one implementation, focus-managed), Toast (existing), Skeleton variants (table/list/card), EmptyState,
ErrorState, PlayerAvatar (Avatar variant), TeamBadge (crest + name).

## 10. Football-specific patterns — APPROVED

- Standings: rank column with zone edge bar (semantic), sticky team column on mobile, tabular numerals, points
  emphasized, form dots only from real data; zone/medal/rank logic untouched.
- Fixtures/results: grouped by date, scoreboard block (fixed width), status chip (scheduled time / LIVE / HT / FT /
  postponed from `status`), home right-aligned, away left-aligned.
- Top scorers: rank, avatar slot (initials), player + nationality, club, goals (emphasized), assists, played;
  optional relative bar vs leader.
- Compare: mirrored bars per `COMPARE_METRICS`; radar kept on its 5 axes; H2H rows.
- Predictions: scoreboard input block, explicit states (empty / saved / edited / locked / doubled), points in
  reward colour; no probabilities (data not available).
- Leaderboards / Mini League: rank, avatar, name, badge flair, points (reward), current-user highlight.

## 11. Background strategy — APPROVED

Keep `PitchBackdrop` (mow stripes + markings, CSS only). Reduce aurora intensity or make it static; keep
markings hidden below 1200 px; content sits on opaque surfaces.

## 12. Motion — APPROVED

Durations: hover 150–180 ms, buttons 120–180 ms, tabs/dropdowns 180–220 ms, modals 220–280 ms. Existing tokens
`--ft-fast` (0.16 s), `--ft-base` (0.28 s → proposed 0.22 s), `--ft-slow` (0.45 s → proposed 0.28 s for overlays).
Transform/opacity only. Infinite animations limited to genuine live indicators, spinners and skeletons; aurora,
FUT shine and announcement marquee become static or user-paused. Keep the global reduced-motion catch-all.

## 13. Responsive — APPROVED

Viewports 360/390/768/1024/1440/1920. Targets: mobile navbar ≤ 64 px sticky height (today 157 px), league and view
tabs as single horizontally scrollable rows, tables scroll inside their card with sticky team column, no page
overflow (currently none in the shell).

## 14. Accessibility — APPROVED

WCAG 2.2 AA target: measured contrast for every token pair, keyboard access for every clickable row (F-03),
labelled controls, `scope` on table headers, focus-managed dialogs, pause control for moving content, `lang`
attribute following the language toggle. Compliance claimed only with evidence.

## 15. Player image strategy — APPROVED

No photos available. `PlayerAvatar` works without images (initials or neutral original SVG silhouette, fixed box,
loading and broken-image states, no layout shift; initials colours clamped to ≥ 4.5:1). Licensed image
integration only in Phase 7.

## 16. Framework — APPROVED

Keep React 18, JavaScript, Vite, Bootstrap 5 and the global CSS architecture. No Tailwind, shadcn/ui, TypeScript or
React Router migration. No new dependencies without approval.

## 17. Anti-AI design rules — APPROVED

No generic SaaS layout, default sidebar, card soup, nested cards, glassmorphism, purple-blue gradients, neon,
heavy shadows, oversized type, excess whitespace, emoji navigation, purposeless decoration, floating panels,
over-animation, or invented statistics.
