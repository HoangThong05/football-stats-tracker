---
name: stadium-ui-design
description: Design, modernize, implement, and review Football Stats Tracker UI using Stadium Data UI 2.0 while preserving existing football identity, business logic, accessibility, and performance.
---

# Stadium Data UI 2.0 — Football Stats Tracker

Use this skill for any UI/UX design, implementation or review work in `frontend/`.
Always read `docs/ui/DESIGN_SYSTEM.md` (decisions), `docs/ui/UI_ROADMAP.md` (current phase) and
`docs/ui/UI_AUDIT.md` (verified findings) first. If a doc conflicts with this skill, the newer approved doc wins;
flag the conflict to the owner.

## 1. Mission

Evolve — not replace — the existing interface into a professional football product: broadcast-grade scores,
dense but readable data, consistent components, fast and accessible, while every existing feature and business
rule keeps working unchanged.

## 2. Approved visual identity

Three influences on top of the existing identity:

- **Sports broadcast** — strong numeric type, compact scoreboards, unambiguous match status (LIVE / HT / FT /
  kickoff time), restrained graphics.
- **Data-first football UI** — traditional tables, compact match rows, form indicators, comparison bars, charts
  only where data supports them.
- **Dynamic league identity** — a per-league accent on selected league tab, league header, small indicators.
  Never recolor the whole app per league.
- **Original stadium identity (keep)** — pitch background/markings, green brand, top navigation (no default
  sidebar), horizontal live ticker, current page structure and nav items.

## 3. Design references

Flashscore, FotMob, Sofascore (density, rows, status, stats), Sky Sports (broadcast typography),
premierleague.com, uefa.com/uefachampionsleague (competition identity). Extract principles only — never copy
their assets, code, photos, logos or protected branding.

## 4. Color palette

Verified current system (`frontend/src/index.css`): CSS variables `--ft-*` on `:root` (light, default) and
`[data-bs-theme='dark']`, plus Bootstrap `--bs-*` overrides. Current accent is **amber/gold** (`#b45309` light,
`#f0a93a` dark); pitch greens `--ft-pitch*`. Users can override accent via `AccentPicker` / `src/theme.js`
(`ft_accent`, writes 5 `--ft-accent*` vars on `:root`).

Proposed Stadium dark tokens (starting point, contrast-check before use):

| Token | Value |
|---|---|
| background | `#091710` |
| surface | `#10231A` |
| elevated | `#162B21` |
| header | `#19382B` |
| border | `#243E34` |
| primary accent | `#10B981` (hover `#34D399`) |
| text primary | `#F0F5F2` |
| text secondary | `#91A69A` |

Rules:
- Extend/retune the existing `--ft-*` variables; do not create a parallel token system.
- Whether the emerald accent replaces the amber accent, and how it interacts with the user accent picker, is an
  **open owner decision** (see DESIGN_SYSTEM.md). Do not silently remove either.
- Semantic colors (win/draw/loss, qualification/relegation zones, live) must stay distinguishable without color
  alone (shape, letter, position).
- Light theme exists and is the default (`ft_theme`); every change must be designed for both themes.

## 5. Typography rules

- Verified fonts: **Be Vietnam Pro** (body, full Vietnamese support) and **Oswald** (`--ft-num-font`, numbers),
  loaded from Google Fonts in `frontend/index.html`.
- Keep Be Vietnam Pro for text unless the owner approves a change. A condensed numeric face (Oswald or Barlow
  Condensed) for scores/stats only — switching fonts is an owner decision.
- `font-variant-numeric: tabular-nums` on every column of numbers, scores, clocks, points.
- Scale: compact. Page titles modest; scores are the loudest element on match UI. Check Vietnamese diacritics
  (ă, ơ, ư, ệ, ỗ…) for clipping at tight line-heights, especially in condensed/uppercase text.

## 6. Spacing rules

4 px base, 8 px rhythm (4, 8, 12, 16, 24, 32). Table rows ~40–44 px desktop, ≥44 px touch targets on mobile.
Prefer tightening existing spacing over adding wrappers.

## 7. Component design rules

- Radius 4–8 px (current `--ft-radius` is 12 px — reduce deliberately, in Phase 1). Pills only for genuinely
  pill-shaped things (status chips, form letters).
- Thin borders, subtle surface steps, restrained shadows. No more than one level of card nesting.
- Every interactive component has: default, hover, active, selected, focus-visible, disabled, loading, error.
- Reuse existing components (`Modal`, `ConfirmDialog`, `Toaster`/`ui/toast.js`, `Loading`, `Avatar`,
  `FormDots`, `BarChart`, `RadarChart`, …) — restyle and consolidate before creating new ones.
- Bootstrap 5 is the base; style via variables and project classes (`ft-*`), avoid fighting Bootstrap with
  `!important`.

## 8. Football-specific component guidelines

- **Standings**: traditional table, sticky header, tabular numbers, right-aligned stats, zone indicators from
  `LEAGUES[].zones` (CL: top 8 / bottom 12), form dots from real data only. Never change ranking logic.
- **Matches / ticker**: home left, away right, score centered in a scoreboard block; status chip consistent
  everywhere; reserve fixed widths so live updates cause no layout shift.
- **Top scorers**: rank, player, team, goals emphasized; assists/nationality as provided. No invented stats.
- **Compare / H2H**: mirrored comparison bars; radar only on the existing five metrics (`radarMetrics.js`).
- **Predictions**: clear match identity, score inputs with obvious selected/locked states, status (pending,
  exact 3 pts, outcome 1 pt, miss) exactly as the backend scores it. No new formulas or probabilities.
- **Leaderboards / Mini League**: rank column, initials avatar fallback, current user highlighted; permissions
  (owner delete, member leave) untouched.
- **Community** (forum, DM, reactions): compact, readable, keep all moderation/permission behavior.

## 9. Anti-AI design rules

Avoid: generic SaaS dashboard layouts, sidebars by default, rounded-card soup, nested cards, glassmorphism,
purple-blue gradients, neon glow, heavy shadows, oversized headings, excessive whitespace, emoji as navigation
icons, decorative graphics without purpose, floating panels, over-animation, fake statistics.
Prefer: broadcast typography, dense tables, aligned columns, purposeful color, meaningful charts.

## 10. Motion rules

Hover 150–180 ms · button feedback 120–180 ms · tabs/dropdowns 180–220 ms · modals 220–280 ms.
Use existing tokens (`--ft-fast`, `--ft-base`, `--ft-ease`) — retune rather than add. Animate `transform` and
`opacity` only. No new infinite animations except genuine live indicators. Every animation has a
`prefers-reduced-motion: reduce` fallback (pattern already used in `index.css`). No animation libraries.

## 11. Responsive design requirements

Verify at 360, 390, 768, 1024, 1440, 1920 px. No horizontal page overflow; wide tables scroll inside their own
container with the team column sticky. Navigation must stay usable on mobile without a sidebar.

## 12. Accessibility requirements

Target WCAG 2.2 AA: text contrast ≥ 4.5:1 (3:1 large text/UI), visible `:focus-visible`, logical tab order,
semantic tables (`<th scope>`), labelled form controls, `aria-live` used sparingly for live scores, touch
targets ≥ 24 px (aim 44 px). Never claim compliance without measured evidence.

## 13. Player image policy

- Today there are **no player photos** (football-data.org has none; API-Football free tier returns none).
- Player UI must look complete without photos: fixed avatar box, initials or neutral original SVG silhouette,
  loading state, broken-image fallback, no layout shift.
- Keep existing player identifiers intact for future mapping.
- Real image integration is **Phase 7 only**: licensed sources (Wikimedia Commons/Wikidata, Openverse, licensed
  providers), with attribution, license + source metadata, caching only where permitted. Never scrape, never
  bypass provider restrictions, never assume free API access grants redistribution, no paid service without
  owner approval.

## 14. Performance requirements

- No new dependencies without approval. Three.js stays lazy-loaded behind its button.
- Prefer CSS/SVG over images for pitch and decoration. No large new assets.
- Avoid unnecessary re-renders; keep live updates local to the changed rows.
- Do not add API calls, polling or prefetching for UI purposes.

## 15. Business logic protection

UI work must not change: API contracts, `endpointFor`, prediction submission/edit rules, scoring (3 / 1 pts),
standings/leaderboard calculations, Mini League permissions, auth (JWT, Google sign-in, roles), forum/DM rules,
DB schema. If a UI goal truly needs such a change: stop, describe it, ask.

## 16. Maintenance mode regression protection

Do not alter (only restyle markup around) these behaviors:
- `frontend/src/api.js`: global fetch wrapper; token from `localStorage.ft_token` attached only to `API_BASE`
  URLs; when `maintenanceBlocked`, every backend call except `/maintenance` and `/auth/` returns a local fake 503
  without touching the network.
- `frontend/src/App.jsx`: `/maintenance` poll (60 s, skipped while the tab is hidden), `ft-maintenance-changed` event, grace countdown,
  `blockedByMaintenance` → `setMaintenanceBlocked`, `?admin` / `?token` query handling, admin banner.
- `MaintenanceScreen.jsx`: admin login always reachable, including when a normal user is signed in.
Restyling `MaintenanceScreen` is allowed; changing its props/flow is not. Re-run the maintenance checklist in
`VISUAL_QA.md` after any change touching `App.jsx`, `api.js`, auth or the maintenance screen.

## 17. Git safety rules

Work on `main` (owner-approved). Never create/switch branches, pull, merge, rebase, reset, stash-drop or
discard changes. Never run `git add`/`commit`/`push` or deploy — give the owner the commands. No
`Co-Authored-By: Claude` trailer. Don't touch `package-lock.json`, env files or secrets.

## 18. Implementation workflow

1. Read `CLAUDE.md`, this skill, the relevant `docs/ui/*`.
2. `git status` + `git branch --show-current` (must be `main`; preserve any existing changes).
3. Inspect affected code; list components, risks, and maintenance/auth touch points.
4. Present a plan for the current phase only; wait for approval.
5. Implement in small, scoped changes: tokens first, then components, then pages. No unrelated refactors.
6. Verify (section 19), update `UI_ROADMAP.md` status and `VISUAL_QA.md` results.
7. Stop. Do not start the next phase without explicit approval.

## 19. Verification requirements

- `cd frontend && npm run build` must pass (no lint/test scripts exist). If backend touched (should be rare):
  `cd backend && mvn clean package -DskipTests`.
- Visual check in browser: both themes, the six viewports, keyboard navigation, reduced motion.
- Console free of new errors; network tab shows no new or repeated backend calls.
- Maintenance checklist (guest, normal user, admin login, `?admin`, admin data access, no 503 spam).
- Mark `VISUAL_QA.md` items PASS only with evidence (screenshot, command output, observed behavior).

## 20. Reporting requirements

Report in Vietnamese (full diacritics): what changed (files), why, verification evidence, items NOT TESTED or
BLOCKED, regressions/risks, open decisions for the owner, and the exact git commands for the owner to review and
commit (`git status`, `git diff --stat`, `git add …`, `git commit -m …`). Never report unverified work as done.
