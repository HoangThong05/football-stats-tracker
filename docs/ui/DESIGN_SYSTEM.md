# Design System — Stadium Data UI 2.0

Legend: **APPROVED** = owner-approved direction · **PROPOSED** = starting value, may be tuned ·
**OPEN** = needs owner decision · **PENDING** = implementation detail to fix after the Phase 0 audit.

## 1. Design concept — APPROVED

Stadium Data UI 2.0: an evolutionary redesign combining a sports-broadcast scoreboard feel, data-first football
UI and per-league identity, on top of the app's existing pitch/green identity and top navigation.

## 2. Design philosophy — APPROVED

Football first, data first. Dense but readable. Consistent components. Purposeful color and motion. Refine,
don't replace. Must not look like a generic AI/SaaS dashboard.

## 3. Visual references — APPROVED

Flashscore, FotMob, Sofascore, Sky Sports, premierleague.com, uefa.com/uefachampionsleague — principles only,
no copied assets, code, photos or protected branding.

## 4. Starting colors

Dark theme — PROPOSED:

| Role | Value |
|---|---|
| Background | `#091710` |
| Surface | `#10231A` |
| Elevated surface | `#162B21` |
| Header | `#19382B` |
| Border | `#243E34` |
| Primary accent | `#10B981` |
| Primary hover | `#34D399` |
| Primary text | `#F0F5F2` |
| Secondary text | `#91A69A` |

Current system (verified): `--ft-*` variables in `frontend/src/index.css`; accent is amber/gold
(`#b45309` light, `#f0a93a` dark); greens live in `--ft-pitch*` and header gradient.

**OPEN decisions:**
1. Does emerald `#10B981` replace the amber accent, or does amber stay as a secondary/highlight color?
2. What happens to the user accent picker (`AccentPicker` / `theme.js`, 8 presets) — keep, restrict, or remove?
   It overrides the same `--ft-accent*` vars that league accents would use.
3. Emerald on white fails body-text contrast (~2.5:1); light theme needs a darker emerald for text/links.

PENDING: final token names (extend existing `--ft-*`), measured contrast pairs.

## 5. Dark and light theme strategy

- APPROVED: both themes are first-class. Light theme already exists and is the default (`ft_theme`).
- PROPOSED light theme: off-white/very light green-grey background, white surfaces, dark green ink, darker
  emerald for interactive text, same semantic colors tuned for contrast, pitch markings at low opacity.
- PENDING: exact values after audit and contrast measurement.

## 6. Typography strategy

- Verified current: Be Vietnam Pro (text), Oswald (numbers, `--ft-num-font`).
- PROPOSED: keep Be Vietnam Pro (strong Vietnamese support); keep a condensed numeric face for scores and stats
  (Oswald, or Barlow Condensed if owner approves). Inter is not recommended as a swap without reason.
- APPROVED rules: tabular numbers for all stats; scores are the strongest type on match UI; compact scale;
  check diacritics in condensed/uppercase text.
- PENDING: type scale values.

## 7. Spacing strategy — APPROVED

4 px base / 8 px rhythm. PENDING: mapping to existing values and Bootstrap spacing utilities.

## 8. Border and surface strategy — APPROVED

Radius 4–8 px (current `--ft-radius` 12 px), thin borders, subtle surface steps, restrained shadows, at most one
level of card nesting. PENDING: final radius/shadow tokens.

## 9. Component principles — APPROVED

Reuse and restyle existing components first. Every interactive component defines default, hover, active,
selected, focus-visible, disabled, loading and error states. Covered set: header, top nav, league nav, live
ticker, match card/row, scoreboard, stats table, prediction card, leaderboard, buttons, icon buttons, tabs,
inputs, selects, dropdowns, filters, search, modals/dialogs, toasts, tooltips, badges, loading/skeleton,
empty/error/disabled states, maintenance screen, admin UI, player avatar, team identity.
PENDING: component-by-component specs (Phase 2).

## 10. Football-specific patterns — APPROVED

- Standings: traditional table, sticky header, tabular numbers, zone indicators from `LEAGUES[].zones`,
  form dots only from real data.
- Matches: home/score/away scoreboard, consistent status chip, fixed widths to avoid live-update shifts.
- Top scorers: rank + name + goals emphasis, optional portrait slot with fallback.
- Compare/H2H: mirrored bars; radar only on existing five metrics.
- Predictions: clear selected/locked states, status as scored by backend (3 / 1 / 0), no new probabilities.
- Leaderboards / Mini League / community: rank column, initials avatars, current-user highlight.

## 11. Dynamic league accents — APPROVED (values PROPOSED)

Applies only to: selected league tab, league header strip, small indicators/decoration. Never full recolor.
Supported leagues (verified, `constants.js`): PL, PD, BL1, SA, FL1, CL.
PENDING: original accent hues per league (no copied logos/brand assets), contrast-checked in both themes, and
interaction with the user accent picker (see OPEN #2).

## 12. Background strategy — APPROVED

Keep the pitch identity (`PitchBackdrop`, mow stripes, pitch lines), reduce noise and contrast behind data,
no glow, CSS/SVG only. PENDING: concrete opacity/masking values.

## 13. Motion strategy — APPROVED

Hover 150–180 ms, button 120–180 ms, tabs/dropdowns 180–220 ms, modals 220–280 ms; transform/opacity only;
reduced-motion fallbacks; no animation libraries; no new infinite animations except live indicators.
PENDING: retuned `--ft-fast/base/slow` values.

## 14. Responsive strategy — APPROVED

Viewports 360/390/768/1024/1440/1920; no page overflow; tables scroll within container with sticky team column;
top navigation adapted for mobile (no default sidebar). PENDING: breakpoint consolidation.

## 15. Accessibility strategy — APPROVED

Target WCAG 2.2 AA; measured contrast, visible focus, semantic tables, labelled controls, keyboard paths,
touch targets. Compliance claimed only with evidence.

## 16. Player image strategy — APPROVED

No photos available today. Image-independent components: fixed avatar size, initials / neutral SVG, loading and
broken-image fallback, no layout shift. Licensed image integration deferred to Phase 7.

## 17. Anti-AI design rules — APPROVED

No generic SaaS layout, default sidebar, card soup, nested cards, glassmorphism, purple-blue gradients, neon,
heavy shadows, oversized type, excess whitespace, emoji navigation, purposeless decoration, floating panels,
over-animation, or invented statistics.
