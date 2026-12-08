# UI Roadmap — Stadium Data UI 2.0

Baseline: `main` @ `9a27970`; Phase 1 implemented on top of `6c27adc`. One phase at a time; each phase needs explicit owner approval to start.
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
- **Status:** IMPLEMENTED · **OWNER VISUAL REVIEW APPROVED** (2026-12-07, seven MOCK screenshots) · verification
  tasks done (diff audit, real AccentPicker UI test 12/12, 360/1024 px checks, F-33 analysis) · awaiting owner
  acceptance and owner commit. Classic Amber preset retained by owner decision.
- **Delivered:**
  - 1A baseline: local MOCK backend (scratchpad only) + pre-change build → 48 view screenshots, accent/league/
    maintenance shots, rendered-contrast probes, request tallies (`baseline/phase1-mock/`, `VISUAL_QA.md` §9).
  - 1B six token layers with legacy names preserved (`DESIGN_SYSTEM.md` §3).
  - 1C zones/form/live/rewards re-pointed to semantic and reward layers; legend inline colours → classes.
  - 1D Bootstrap mapping (`.text-secondary`, primary/link, `.btn-primary`, inputs, focus ring, tabular numerals).
  - 1E Stadium palette (light `#E3EDDF`, dark forest), pitch/aurora retune.
  - 1F `theme.js` theme-aware accent resolver (+ amber preset), league accents via `data-league`.
  - 1G type/spacing/radius/shadow/focus/motion/layout tokens; radius 12 → 8 px for cards; motion tokens re-pointed.
  - 1H pre-paint theme script in `index.html`; accent applied at module load.
  - Decision J docs/comment correction (60 s).
- **Files changed:** `frontend/src/index.css`, `frontend/src/theme.js`, `frontend/index.html`,
  `frontend/src/App.jsx` (1 attribute + 1 comment line), `frontend/src/components/StandingsTable.jsx` (2 legend
  lines), `CLAUDE.md`, `.claude/skills/stadium-ui-design/SKILL.md`, `docs/ui/*`. `constants.js` not needed.
- **Acceptance evidence:** build PASS; backend 163/0/0/0; request tallies identical before/after; rendered contrast
  targets met except documented header/nav items (F-32); flash probe verified; maintenance matrix 13 PASS,
  1 FAIL pre-existing (F-33, identical before/after), 1 BLOCKED (mock) — `VISUAL_QA.md` §12.
- **Explicit exclusions kept:** no header/ticker/modal restructure, no `api.js`/auth/maintenance logic change, no
  polling change, no 3D change, no font change, no dependency change, no backend change.
- **Carried forward:** F-29 overflow at 360/390 px (Phase 3–4, diagnosis `UI_AUDIT.md` §23.1); container width
  tokens not yet applied (Phase 2/3).
- **Dependencies:** Phase 0; owner decisions A–J (received).

## Hotfix F-33 — Maintenance unblock data load (separate from the redesign phases)

- **Objective:** after an admin logs in from the maintenance screen, and after a blocked guest/user is released when
  maintenance ends, the first data load and ticker reach the backend instead of the wrapper's synthetic 503.
- **Status:** **IMPLEMENTED · VERIFIED ON LOCAL MOCK RUNTIME · AWAITING OWNER HOTFIX REVIEW** (2026-12-08).
  Not bundled with Phase 1 or Phase 2. Not verified against production.
- **Change:** `frontend/src/App.jsx` only (+32/−4): flag sync `useLayoutEffect` (line 348); view-data effect gated
  on `blockedByMaintenance` and moved below it (357–362); `graceStarting` removes the transient blocked render when
  maintenance turns on (336–338). Details `UI_AUDIT.md` §25.
- **Evidence:** M1–M11 all PASS (M9 was FAIL); F33-01…F33-29 PASS (`VISUAL_QA.md` §19); startup and cold-load request
  counts identical; build PASS; backend 163/0/0/0.
- **Dependencies:** owner review and commit before Phase 2 (both touch `App.jsx`).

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
- **Owner review priorities (2026-12-07):** de-crowd header; consistent SVG icons instead of emoji; fewer
  pill-shaped controls; clear navigation hierarchy and active states; lighter header stripe; original lightweight
  SVG football replacing the Three.js header ball (verify no other three.js consumer before removing the
  dependency — `Pitch3D`/`Statue3D` currently use it); broadcast-style live ticker; semantic LIVE colour independent
  of the user accent; underline-based functional tabs; wider desktop content; mobile header height/navigation;
  light-theme pitch contrast; standardised buttons, cards, tabs, dialogs.
- **Risks:** F-01. **Status:** NOT STARTED. **Dependencies:** Phase 1 acceptance (done); Hotfix F-33 owner review/commit
  first (both touch `App.jsx`).

## Phase 3 — Football Data UI

- **Scope:** standings (keyboard rows, `scope`, sticky team col), fixtures/results (date grouping, status chips),
  scorers (tabular nums, avatar slot), compare (mirrored bars), H2H, match detail, team detail, Today, favorites.
- **Files likely:** `StandingsTable.jsx`, `MatchList.jsx`, `ScorersTable.jsx`, `CompareTeams.jsx`,
  `HeadToHead.jsx`, `MatchDetail.jsx`, `TeamDetail.jsx`, `TeamMatches.jsx`, `TodayMatches.jsx`,
  `FavoritesList.jsx`, `SeasonBreak.jsx`, `FormDots.jsx`, `index.css`.
- **Acceptance:** same data and rules as before (compare against baseline values for a fixed league/season); no
  invented stats; no CLS on live update. **Exclusions:** no new data fields or endpoints.
- **Owner review priorities:** football table hierarchy; compact league context headers; standings presentation;
  fix top-scorer and team-comparison overflow at its root cause (F-29); image-independent player presentation.
- **Status:** NOT STARTED. **Dependencies:** Phase 2.

## Phase 4 — Prediction Experience

- **Scope:** prediction cards/inputs (labels, states), x2 presentation, history, charts, leaderboard.
- **Files likely:** `PredictionsView.jsx`, `MyPredictionsHistory.jsx`, `LeaderboardView.jsx`, `BarChart.jsx`,
  `PredictionPointsChart.jsx`, `PointsAreaChart.jsx`, `Badges.jsx`, `index.css`.
- **Acceptance:** identical request payloads and lock/x2 behavior (verify in network tab); scoring text unchanged.
- **Owner review priorities:** scoreboard-style prediction screens; fix mobile prediction overflow at its root cause
  and investigate the compressed page / empty right region (`window.innerWidth` grows to 596 px at a 390 px viewport,
  `UI_AUDIT.md` §23.1); preserve full team identity, exact-score predictions and 3/1 scoring; no probability
  statistics. Never hide overflow with blanket `overflow-x: hidden`.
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
