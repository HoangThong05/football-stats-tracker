# Design System — Stadium Data UI 2.0

Legend: **APPROVED** = owner-approved · **IMPLEMENTED** = in code since Phase 1 (2026-12-07) ·
**PROPOSED** = not yet implemented · **PENDING** = fixed in the named later phase.
Contrast figures: "computed" = WCAG 2.x formula on colour pairs; "rendered" = measured in the running build
(headless Chrome, computed styles, effective background resolved through ancestors) — see `VISUAL_QA.md` §10.

## 1. Concept and philosophy — APPROVED

Stadium Data UI 2.0: evolutionary redesign — broadcast scoreboard feel, data-first football UI, per-league identity —
on top of the existing pitch/green identity, top navigation and horizontal ticker. Football first, data first, dense
but readable, purposeful colour and motion, no generic AI/SaaS look. References (principles only): Flashscore,
FotMob, Sofascore, Sky Sports, premierleague.com, uefa.com/uefachampionsleague.

## 2. Owner decisions (Phase 1 brief)

| ID | Decision | Status |
|---|---|---|
| A | Light background `#E3EDDF`, pitch character kept, surfaces stay white | IMPLEMENTED |
| B | Dark forest palette (`#091710` / `#10231A` / `#162B21` / `#19382B` / `#243E34`, emerald `#10B981`/`#34D399`, text `#F0F5F2`/`#91A69A`) | IMPLEMENTED |
| C | Emerald = default brand accent; amber kept for rewards; saved preferences not migrated | IMPLEMENTED |
| D | AccentPicker: all options, key `ft_accent`, stored values untouched; theme-aware resolution in `theme.js` | IMPLEMENTED |
| E | Scoped league accents for PL, PD, BL1, SA, FL1, CL | IMPLEMENTED (league tabs) |
| F | Keep Be Vietnam Pro + Oswald; numeric alignment | IMPLEMENTED (tokens + `.table` tabular nums) |
| G | Keep top nav; prepare container tokens (no page restructuring) | IMPLEMENTED (tokens only) |
| H | Replace 3D header ball with original SVG | PENDING Phase 2 |
| I | Replace navigation emoji with SVG icons, no icon library | PENDING Phase 2 |
| J | Correct 15 s → 60 s maintenance poll in docs + App comment | IMPLEMENTED |

Light mode remains the default theme (`ft_theme || 'light'`).

### 2.1 Owner review decisions (2026-12-07)

- **Phase 1 visual foundation approved** for its intended scope after review of seven MOCK screenshots.
- **Classic Amber preset retained** (`#b45309`, id `amber`) — the pre-Phase-1 default look stays selectable.
- All existing accent options and persisted `ft_accent` preferences preserved; **Emerald stays the default**.
- Preserve: Stadium Data UI 2.0, pitch identity, light `#E3EDDF`, dark forest theme, emerald brand, Classic Amber,
  user accent preferences, dynamic league theme, Be Vietnam Pro + Oswald, existing statistics table structure.
- F-33 approved for a separate hotfix (see `UI_AUDIT.md` §24); not part of the design system work.
- Phase 2+ visual priorities from the review are listed in `UI_AUDIT.md` §23 and `UI_ROADMAP.md`; notable design
  directions recorded for Phase 2: fewer pill-shaped controls, **underline-based functional tabs**, cleaner
  navigation hierarchy and active states, lighter header stripe, broadcast-style ticker with an independent semantic
  LIVE colour, wider desktop content, review light-theme pitch contrast.

## 3. Token architecture — IMPLEMENTED (`frontend/src/index.css`, top of file)

Six independent layers. Each consumer reads only its layer.

```
L0 THEME BASE   --ft-bg --ft-surface --ft-surface-2 --ft-elevated --ft-ink --ft-ink-2(-rgb) --ft-text-muted
                --ft-border --ft-border-strong                                     (per theme)
L1 BRAND        --ft-brand --ft-brand-strong --ft-brand-bright --ft-brand-soft --ft-on-brand --ft-brand(-strong)-rgb
                --ft-pitch --ft-pitch-strong --ft-header-grad --ft-header-stripe --ft-pitch-line --ft-mow-stripe
L2 USER ACCENT  --ft-accent --ft-accent-strong --ft-accent-bright --ft-accent-soft --ft-on-accent   (legacy names)
                --ft-accent-text --ft-accent-rgb --ft-accent-text-rgb --ft-accent-strong-rgb      (new)
                default: var(--ft-brand…); theme.js writes resolved values inline on <html>
L3 LEAGUE       --ft-league --ft-on-league   default = brand; set per [data-league='PL'|…] (theme-aware)
L4 REWARD       --ft-reward --ft-reward-strong --ft-reward-bright --ft-reward-soft --ft-reward-text --ft-on-reward
L5 SEMANTIC     --ft-success --ft-warning(-text) --ft-danger --ft-info --ft-win --ft-draw --ft-loss --ft-on-form
                --ft-live --ft-zone-qualify(-soft,-text) --ft-zone-relegate(-soft,-text,-row)
```

Supporting tokens: typography (`--ft-font-sans`, `--ft-num-font`, `--ft-fs-*`, `--ft-fw-*`, `--ft-lh-*`), spacing
(`--ft-space-1…7`), radius (`--ft-r-sm/md/lg/pill`), surfaces (`--ft-shadow-rest/lift`, `--ft-card-shadow`), focus
(`--ft-focus-color/width/offset/ring`), motion (`--ft-dur-fast/hover/state/overlay`, `--ft-ease`, `--ft-spring`),
layout (`--ft-gutter`, `--ft-container`, `--ft-container-wide`, `--ft-container-xl` — prepared, not applied).

Compatibility: every pre-Phase-1 variable name still exists. Re-pointed legacy names: `--ft-body-bg → --ft-bg`,
`--ft-radius → --ft-r-lg` (12 → 8 px), `--ft-fast/base/slow → --ft-dur-hover/state/overlay`
(0.16/0.28/0.45 s → 160/200/260 ms), `--ft-accent* → brand` by default. Previously undefined `--ft-surface-2` and
`--ft-text-muted` are now defined. Runtime variables written by JS (`--ft-navbar-h`, `--ft-ind-*`, `--ft-ticker-*`,
`--ft-glow-*`, `--ft-rx/ry`, `--ft-pts-ratio`, `--ft-radar-color`) are untouched.

### 3.1 Bootstrap mapping — IMPLEMENTED

| Bootstrap variable / class | Now reads |
|---|---|
| `--bs-primary(-rgb)` | `--ft-accent(-rgb)` |
| `--bs-link-color(-rgb)`, hover | `--ft-accent-text(-rgb)`, `--ft-accent-strong(-rgb)` |
| `--bs-body-color(-rgb)`, `--bs-secondary-color`, `--bs-tertiary-color` | `--ft-ink`, `--ft-ink-2` |
| `--bs-body-bg` (also tables, inputs) | `--ft-surface` |
| `--bs-border-color` | `--ft-border` |
| `--bs-tertiary-bg`, `--bs-secondary-bg` | `#f1f5ef`/`#e7eee5` light, `#162b21`/`#1b3328` dark |
| `--bs-focus-ring-color` | `rgba(var(--ft-accent-rgb), .32)` |
| `.text-secondary` | element-level `--bs-secondary-rgb: var(--ft-ink-2-rgb)` (no `!important`; `.text-bg-secondary` badges unaffected) |
| `.btn-primary`, `.btn-outline-primary` | accent tokens (Bootstrap 5.3 hard-codes `#0d6efd` in these classes — previously blue) |
| `.form-control`, `.form-select` | border `--ft-border-strong`; focus border accent + `--ft-focus-ring` |
| `.form-check-input:checked/:focus` | accent |
| `.table` | `font-variant-numeric: tabular-nums` |
| Global `:where(a, button, [role=button], [tabindex], select, summary, checkbox, radio):focus-visible` | 2 px accent outline, offset 2 px (zero-specificity fallback; component rules still win) |

## 4. Final palettes — IMPLEMENTED

### 4.1 Light (default)

| Token | Value | Rendered / computed contrast |
|---|---|---|
| `--ft-bg` | `#e3eddf` | — |
| `--ft-surface` / `--ft-elevated` | `#ffffff` | ink 14.77 |
| `--ft-surface-2` | `#f3f7f1` | — |
| `--ft-ink` | `#182c22` | 13.69 on bg |
| `--ft-ink-2` | `#526459` | 6.31 on white, 5.25 on bg (rendered legend 5.25) |
| `--ft-border` / `--ft-border-strong` | `#d3ded5` / `#7d9186` | strong 3.35 vs white (inputs) |
| `--ft-brand` / strong / bright | `#047857` / `#065f46` / `#10b981` | brand on white 5.48, on bg 4.56; white on brand 5.48 |
| `--ft-reward` / `--ft-reward-text` | `#b45309` / `#92400e` | white on reward 5.02; reward text 7.09 |
| `--ft-zone-qualify` | `#075985` | chip rendered 6.25 |
| `--ft-zone-relegate` / text | `#b91c1c` / `#b91c1c` | chip rendered 4.86 |
| `--ft-win` / `--ft-draw` / `--ft-loss` (white letter) | `#15803d` / `#57534e` / `#b91c1c` | 5.02 / 7.63 / 6.47 rendered |
| `--ft-live` | `#dc2626` | 4.83 rendered |
| Pitch | lines `rgba(255,255,255,.95)`, mow stripes `rgba(27,94,58,.045)`, aurora .10/.05 (no amber glow) | — |

### 4.2 Dark

| Token | Value | Rendered / computed contrast |
|---|---|---|
| `--ft-bg` | `#091710` | ink 16.68 |
| `--ft-surface` | `#10231a` | ink 14.91 (rendered td 16.44) |
| `--ft-elevated` / header | `#162b21` / gradient `#0b1d14 → #19382b → #1d4032` | ink 13.59; white on header ≥ 11.47 |
| `--ft-ink` / `--ft-ink-2` | `#f0f5f2` / `#91a69a` | ink-2 ≥ 4.95 on every dark surface; legend rendered 7.12 |
| `--ft-border` / strong | `#243e34` / `#557868` | strong 3.34 vs surface, 3.74 vs bg |
| `--ft-brand` / strong / bright / on | `#10b981` / `#34d399` / `#6ee7b7` / `#091710` | on-brand 7.25; accent text (strong) 8.55 on surface |
| `--ft-reward` / text / on | `#f0a93a` / `#f0a93a` / `#091710` | 8.17 on surface; on-reward 9.15 |
| `--ft-zone-qualify` / relegate (+text) | `#38bdf8` / `#f87171` (`#fca5a5`) | chips rendered 5.63 / 5.70 |
| `--ft-win` / draw / loss (dark letter) | `#16a34a` / `#a8a29e` / `#f87171` | 5.58 / 7.29 / 6.65 rendered |
| `--ft-live` | `#f87171` | 5.94 rendered |

## 5. AccentPicker and accent resolver — IMPLEMENTED (`frontend/src/theme.js`)

- Storage unchanged: key `ft_accent`, value = the hex the user picked (or absent = default). **Stored values are
  never rewritten**; invalid stored values are ignored at read time (fallback to brand) but not deleted.
- Presets: default (brand emerald), **amber `#b45309` (added — the pre-Phase-1 default look, so it stays
  selectable)**, green, blue, violet, rose, teal, orange, pink; plus the existing custom colour input.
- `resolveAccent(hex, theme)` (pure function): light → darken until ≥ 4.5:1 on the page background `#e3eddf`
  (therefore also on white); dark → lighten until ≥ 4.5:1 on `#162b21` (the lightest dark surface). `strong` is the
  higher-contrast variant (darker in light, lighter in dark) checked against `accent-soft` on cards.
  `--ft-on-accent` = white or `#091710`, whichever contrasts more with the resolved fill (per colour, never one
  universal foreground). `bright` keeps the user's original hue for decoration only.
- `applyAccent(hex)` reads the current `data-bs-theme`, writes 9 variables inline on `<html>` (5 legacy + 4 new) or
  removes them for default/invalid. `App.jsx` already re-applies it on every theme change (unchanged code).
- `theme.js` also applies the saved accent once at module load (before React's first render).
- Verified: resolver unit check 0 failures for 9 presets + 4 edge colours × 2 themes; rendered checks in
  `VISUAL_QA.md` §10.

## 6. League accents — IMPLEMENTED

- Values live in CSS (theme-aware), keyed by `data-league` = the existing `LEAGUES[].code`. `constants.js` is not
  changed (no JS needed; no new state, effects or requests).
- `App.jsx`: one presentation attribute `data-league={l.code}` on each league tab button.
- Used only by `.ft-league-tabs` (active fill, hover border, 7 px identity dot). User accent, reward, semantic and
  zone colours are not affected (rendered check: switching through all 6 leagues with violet user accent keeps
  `--ft-accent`, active view-tab colour and `--ft-zone-qualify` constant).

| League | Light (white text) | Dark (`#091710` text) |
|---|---|---|
| PL | `#5b2a86` (9.90) | `#b48ce0` (6.80) |
| PD | `#c2410c` (5.18) | `#fb923c` (8.13) |
| BL1 | `#c8102e` (5.88) — distinct from relegate `#b91c1c` | `#fca5a5` (9.69) |
| SA | `#1d4ed8` (6.70) | `#60a5fa` (7.23) |
| FL1 | `#0f766e` (5.47) | `#2dd4bf` (9.88) |
| CL | `#1e3a8a` (10.36) | `#93c5fd` (10.20) |

PENDING Phase 2/3: league header strip and small indicators elsewhere (no league header exists yet).

## 7. Semantic colour separation — IMPLEMENTED

- Qualification zone: `--ft-zone-qualify` (blue) — edge line **solid**, position chip with solid ring, legend
  solid square. Relegation/elimination: `--ft-zone-relegate` (red) — edge line **dashed**, chip with dashed outline,
  legend dashed square. Distinguishable without colour and for red-green colour vision deficiency.
- `StandingsTable.jsx` legend inline colours (`var(--ft-accent)`, `#dc2626`) replaced by classes
  `ft-legend-qualify` / `ft-legend-relegate`. `LEAGUES[].zones`, rank, medal and zone rules untouched.
- Form W/D/L, LIVE markers (standings), maintenance strips unchanged in meaning; form and live now token-based.
- Reward layer now used by: badges (check, pin, featured, earned, name badge, progress), streak card, x2 tag,
  badge celebration title, prediction-points area chart. Radar series colours stay independent (data-vis).

## 8. Typography — IMPLEMENTED (tokens) / PENDING (application)

Fonts unchanged (Be Vietnam Pro text, Oswald digits; no new font requests — verified). Tokens: caption 0.75 ·
meta 0.8125 · sm 0.875 · body 1 · title 1.125 · page 1.375 · score 1.5 · score-lg 2.25 rem; weights 400–700;
line-height 1.2 / 1.5. Applied in Phase 1 only to `body` font family and tabular numerals on `.table`; the 39 ad-hoc
sizes migrate per component in Phases 2–4.

## 9. Spacing, radius, surfaces — IMPLEMENTED (tokens) / partially applied

Spacing 4/8/12/16/24/32/48 px (tokens only). Radius: `--ft-radius` 12 → 8 px (cards, modals, sticky table head,
day/team cards using it), view tabs 12/9 → 8/6 px, position chips 8 → 6 px, form dots 6 → 4 px. League tabs keep
pill shape until the Phase 2 tab redesign. Shadows: two levels (`rest`, `lift`), lighter in light theme; dark theme
got dedicated dark shadows.

## 10. Motion — IMPLEMENTED (tokens)

Fast 140 ms · hover 160 ms · state 200 ms · overlay 260 ms; legacy `--ft-fast/base/slow` re-pointed. Reduced-motion
rules unchanged (global catch-all + targeted blocks). No animation behaviour redesigned.

## 11. Theme initialisation — IMPLEMENTED

`frontend/index.html` inline classic script sets `data-bs-theme` from `ft_theme || 'light'` before first paint
(try/catch for unavailable storage; no network; no CSP exists in `index.html` or `vercel.json`). `theme.js` applies
the saved accent at import. `App.jsx` effect unchanged (sets the same value afterwards). Verified: see
`VISUAL_QA.md` §11.

## 12. Background strategy — APPROVED / partially implemented

Pitch backdrop kept; light theme lines/stripes retuned for the lighter grass; aurora intensity reduced and amber
glow removed in both themes. Glass/glow effects on the navbar are left for the Phase 2 header work.

## 13. Responsive, accessibility, images, framework, anti-AI — APPROVED (unchanged)

- Viewports 360/390/768/1024/1440/1920; mobile navbar target ≤ 64 px (Phase 2); tables scroll inside cards.
- WCAG 2.2 AA target; compliance claimed only with evidence. Phase 1 fixed colour contrast only.
- No player photos; `PlayerAvatar` without images (Phase 2/3); licensed images Phase 7 only.
- Keep React 18 / JS / Vite / Bootstrap 5 / global CSS. No new dependencies.
- No generic SaaS layout, sidebars, card soup, glassmorphism, neon, oversized type, emoji navigation (Phase 2),
  invented statistics.

## 14. Open items for later phases

1. Container widths (`--ft-container-wide/xl`) — apply per page in Phase 3 (owner Decision G).
2. League header strip + small league indicators outside the tab bar (Phase 2/3).
3. Avatar initials contrast (F-14) — `Avatar.jsx` inline HSL, Phase 2.
4. Navbar glass/glow, ann-banner gradient, ticker live-score fill (currently user accent) — Phase 2 header/ticker.
5. Type scale and spacing tokens applied to components — Phases 2–4.
