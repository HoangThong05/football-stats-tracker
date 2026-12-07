# UI Roadmap — Stadium Data UI 2.0

Baseline: `main` @ `9a27970`. One phase at a time; each phase needs explicit owner approval to start.
The owner commits and pushes to `main`. Status values: NOT STARTED · IN PROGRESS · COMPLETE · BLOCKED.

Common test baseline for every implementation phase:
- `cd frontend && npm run build` exits 0 (current warning: three.js chunk > 500 kB is pre-existing).
- If backend touched (not expected): `cd backend && mvn -q -B test` (baseline 163 run / 0 fail) and
  `mvn clean package -DskipTests`.
- Screenshot comparison against `docs/ui/baseline/` (light + dark, 360/390/768/1024/1440/1920) using the
  Phase 0 CDP capture method (no new dependency).
- Maintenance regression matrix M1–M11 (`UI_AUDIT.md` §17.1) whenever `App.jsx`, `api.js`, auth or
  `MaintenanceScreen` is touched — on a non-production backend.
- No new console errors; no new or repeated backend requests.

**Global-CSS caution:** `index.css` is one cascade for every screen. Change tokens first, consumers second, one
area per step, and screenshot-diff after each step.

---

## Phase Setup — Preparation

- **Status:** COMPLETE (verified 2026-12-07, committed by owner as `9a27970`).
- Deliverables: `CLAUDE.md`, skill, four `docs/ui` files.

## Phase 0 — UI/UX Audit

- **Objective:** verified picture of the current UI before changes.
- **Deliverables:** completed `UI_AUDIT.md` (28 findings: P0 1 · P1 7 · P2 14 · P3 6), updated `DESIGN_SYSTEM.md`
  (token layers, measured contrast, open decisions), this roadmap, `VISUAL_QA.md` baseline results,
  18 baseline screenshots in `docs/ui/baseline/`.
- **Acceptance criteria:** met for source-based audit, build and tests; visual baseline of data views BLOCKED
  (production in maintenance, no local backend) — carried into Phase 1 pre-work.
- **Status:** COMPLETE (2026-12-07) with the limitation above.
- **Dependencies:** Phase Setup.

## Phase 1 — Design Foundation (tokens only)

- **Objective:** a layered token system and contrast-safe palette without restructuring components.
- **Pre-work (required):** owner answers `DESIGN_SYSTEM.md` §4.3 items 1, 2 (and optionally 3–6); capture
  data-view baselines once a safe data source is available (local backend with owner-provided dev config, or
  production after maintenance ends, guest only).
- **Scope (smallest safe sequence):**
  1a. Add token layers (base, brand, reward, semantic, league, radius, type, motion) — additive, no visual change.
  1b. Re-point semantic consumers to semantic tokens with today's values: zone edge/pos chips, standings legend
      dots, form dots, live markers, relegation red (F-05).
  1c. Pure token contrast fixes: secondary text per theme (F-04), Bootstrap primary/link → accent (F-13), define
      `--ft-surface-2`/`--ft-text-muted` (F-23), form dot colours (F-15).
  1d. Palette retune: emerald default accent, amber → reward tokens (medals, points, x2, badges, streaks), dark
      surfaces from proposed palette, light background per decision.
  1e. `theme.js` theme-aware accent derivation (only if approved, F-06); league accent tokens + `data-league`
      attribute on the league bar container.
  1f. Radius/type-scale/shadow tokens applied through existing classes (F-19); tone down glass/glow/aurora (F-22).
  1g. Pre-paint theme script in `index.html` (F-20) if it builds cleanly; `meta theme-color` per theme.
- **Files likely to change:** `frontend/src/index.css` (main), `frontend/src/theme.js` (1e, if approved),
  `frontend/src/constants.js` (league accent values, additive), `frontend/src/components/StandingsTable.jsx`
  (legend inline colours → classes, 2 lines), `frontend/index.html` (1g), `frontend/src/App.jsx`
  (**only** a `data-league` attribute on the league-tab container — markup, 1 line).
- **Components affected visually:** all (global tokens); structurally none.
- **Expected visual improvements:** consistent emerald interaction colour, amber reserved for rewards, readable
  secondary text in dark mode, zones independent of user accent, calmer background, tighter radii.
- **Acceptance criteria:** every token pair in `DESIGN_SYSTEM.md` measured ≥ 4.5:1 text / ≥ 3:1 UI; all 8 accent
  presets + custom input still apply and persist; stored `ft_accent` from before Phase 1 still works; zones and
  form identical in meaning; no layout change beyond radius/type tokens; build passes; no request changes.
- **Explicit exclusions:** no component restructuring, no header/ticker markup changes, no `api.js` change, no
  polling change, no 3D change (unless decision 3 says so — then Phase 2), no font change, no dependency change.
- **Risks:** global cascade side effects; accent picker regressions; dark/light drift.
- **Tests:** common baseline + accent preset × theme matrix (16 combinations + custom) + contrast script.
- **Status:** NOT STARTED.
- **Dependencies:** Phase 0; owner decisions.

## Phase 2 — Global Components

- **Scope:** header/nav (compact mobile, active state, SVG icons), user menu (aria, Esc), system strips
  (grace/admin/announcement), live ticker (fixed score widths, pause control, keyboard), league/view tabs
  (scrollable rows, `aria-pressed`), buttons/icon buttons, inputs/selects (labels), one Dialog primitive replacing
  6 overlays (focus trap), Toast, Skeleton variants, EmptyState, ErrorState (F-16), ConfirmDialog i18n,
  MaintenanceScreen styling, Auth modal styling, `lang` attribute (F-25).
- **Files likely:** `App.jsx` (header markup), `LiveTicker.jsx`, `Modal.jsx`, `ConfirmDialog.jsx`,
  `ReactionsModal.jsx`, `CoverAddDialog.jsx`, `GifPicker.jsx`, `Lightbox.jsx`, `Toaster.jsx`, `Loading.jsx`,
  `MaintenanceScreen.jsx`, `AuthPanel.jsx`, `Avatar.jsx`, `i18n.js`, `index.css`.
- **Acceptance:** every interactive state present; keyboard reachable; mobile navbar ≤ 64 px sticky; maintenance
  matrix M1–M11 PASS; `?admin` and 5-tap entry unchanged.
- **Exclusions:** no state/handler moved out of `App.jsx` without separate approval; no API or polling change.
- **Risks:** F-01. **Status:** NOT STARTED. **Dependencies:** Phase 1.

## Phase 3 — Football Data UI

- **Scope:** standings (keyboard rows, `scope`, sticky team col), fixtures/results (date grouping, status chips),
  scorers (tabular nums, avatar slot), compare (mirrored bars), H2H, match detail, team detail, Today, favorites.
- **Files likely:** `StandingsTable.jsx`, `MatchList.jsx`, `ScorersTable.jsx`, `CompareTeams.jsx`,
  `HeadToHead.jsx`, `MatchDetail.jsx`, `TeamDetail.jsx`, `TeamMatches.jsx`, `TodayMatches.jsx`,
  `FavoritesList.jsx`, `SeasonBreak.jsx`, `FormDots.jsx`, `index.css`.
- **Acceptance:** same data and rules as before (compare against baseline values for a fixed league/season); no
  invented stats; no CLS on live update. **Exclusions:** no new data fields or endpoints.
- **Status:** NOT STARTED. **Dependencies:** Phase 2.

## Phase 4 — Prediction Experience

- **Scope:** prediction cards/inputs (labels, states), x2 presentation, history, charts, leaderboard.
- **Files likely:** `PredictionsView.jsx`, `MyPredictionsHistory.jsx`, `LeaderboardView.jsx`, `BarChart.jsx`,
  `PredictionPointsChart.jsx`, `PointsAreaChart.jsx`, `Badges.jsx`, `index.css`.
- **Acceptance:** identical request payloads and lock/x2 behavior (verify in network tab); scoring text unchanged.
- **Status:** NOT STARTED. **Dependencies:** Phase 3.

## Phase 5 — Community and Gamification

- **Scope:** Mini League, room chat, forum, DM, friends, profiles, AccentPicker UI (labels), badges, streaks, admin
  layout.
- **Files likely:** `MiniLeague.jsx`, `RoomChat.jsx`, `Forum.jsx`, `Messages.jsx`, `DmChat.jsx`, `Profile.jsx`,
  `PublicProfile.jsx`, `AccentPicker.jsx`, `StreakCard.jsx`, `AdminUsers.jsx`, `AdminPanel.jsx`, `index.css`.
- **Acceptance:** permissions and moderation unchanged; maintenance toggle still dispatches
  `ft-maintenance-changed`.
- **Status:** NOT STARTED. **Dependencies:** Phase 2 (Phase 4 for leaderboards).

## Phase 6 — Motion, Responsive and Performance

- **Scope:** motion token pass, reduced-motion review, responsive QA, optional CSS file split (pure move),
  request de-duplication of `/matches/range` (F-12) and RoomChat hidden-tab guard (F-26) — **each request-behavior
  change needs explicit approval**, 3D/bundle decisions.
- **Status:** NOT STARTED. **Dependencies:** Phases 2–5.

## Phase 7 — Player Image Integration

- **Scope:** research (Wikimedia Commons, Wikidata mapping, Openverse, licensed providers), licensing, identity
  matching (football-data `playerId` + name + nationality + club), `PlayerAvatar` image path, attribution,
  caching, quota protection, fallbacks.
- **Acceptance:** every image has verified licence/source/attribution metadata; no scraping; no paid service
  without approval; backend/schema changes only with approval.
- **Status:** NOT STARTED. **Dependencies:** Phase 2 (`PlayerAvatar`).

## Phase 8 — Final QA

- **Scope:** full `VISUAL_QA.md`, maintenance matrix, accessibility checks, performance, builds, release notes.
- **Status:** NOT STARTED. **Dependencies:** Phases 0–7 (7 may be deferred).
