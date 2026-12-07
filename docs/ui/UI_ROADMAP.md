# UI Roadmap — Stadium Data UI 2.0

Baseline: `main` @ `42800c3`. One phase at a time; each phase needs explicit owner approval to start.
The owner commits and pushes to `main`. Status values: NOT STARTED · IN PROGRESS · COMPLETE · BLOCKED.

Common test baseline for every implementation phase: `cd frontend && npm run build` passes; browser check in
light + dark at 360/390/768/1024/1440/1920 px; maintenance checklist in `VISUAL_QA.md`; no new console errors
or extra backend requests.

---

## Phase Setup — Preparation

- **Objective:** prepare instructions, skill and docs for the redesign.
- **Scope:** repository inspection (read-only), `CLAUDE.md`, `stadium-ui-design` skill, four `docs/ui` files.
- **Deliverables:** `CLAUDE.md`, `.claude/skills/stadium-ui-design/SKILL.md`, `docs/ui/UI_AUDIT.md`,
  `DESIGN_SYSTEM.md`, `UI_ROADMAP.md`, `VISUAL_QA.md`.
- **Acceptance criteria:** files exist; skill has valid frontmatter; no app source, dependency or git history
  change.
- **Potential risks:** docs drifting from code — mitigated by marking unverified items PENDING.
- **Test requirements:** `git status` / `git diff --stat` show only the six new files.
- **Status:** COMPLETE (verified 2026-12-07).
- **Dependencies:** none.

## Phase 0 — UI/UX Audit

- **Objective:** a verified picture of the current UI before changing anything.
- **Scope:** architecture, every view/panel/overlay and component, theme and CSS review, API/data fields per
  view, risks, baseline screenshots where possible, regression plan.
- **Deliverables:** completed `UI_AUDIT.md`; resolved or escalated OPEN decisions in `DESIGN_SYSTEM.md`;
  baseline screenshots (light/dark, key viewports); regression plan in `VISUAL_QA.md`.
- **Acceptance criteria:** every section of `UI_AUDIT.md` filled with evidence or explicitly N/A; prioritized
  findings list; no code changes.
- **Potential risks:** off-season data gaps (empty fixtures/squads) hiding UI states; backend cold start on
  Render.
- **Test requirements:** run app locally / against deployed backend; capture screenshots; maintenance flow
  observed.
- **Status:** NOT STARTED.
- **Dependencies:** Phase Setup.

## Phase 1 — Design Foundation

- **Objective:** tokens and primitives the rest of the redesign builds on.
- **Scope:** color tokens, dark theme, light theme, typography, spacing, radius/shadow, pitch background,
  dynamic league accents, shared primitives — by retuning existing `--ft-*` variables.
- **Deliverables:** updated tokens in `index.css`; league accent mapping; documented values in
  `DESIGN_SYSTEM.md`.
- **Acceptance criteria:** measured contrast AA for key pairs in both themes; no business logic changes;
  accent picker behavior per owner decision; no layout breakage.
- **Potential risks:** global cascade side effects across ~4,800 lines of CSS; accent picker conflict.
- **Test requirements:** common baseline + contrast measurements.
- **Status:** NOT STARTED.
- **Dependencies:** Phase 0, owner decisions on OPEN items.

## Phase 2 — Global Components

- **Objective:** consistent, fully-stated shared components.
- **Scope:** header, navigation, live ticker, buttons, cards, tabs, inputs, dropdowns, modals, notifications,
  shared loading/empty/error states, maintenance screen styling.
- **Deliverables:** restyled/consolidated components with all interaction states.
- **Acceptance criteria:** all states implemented and keyboard-reachable; ticker stable on updates; maintenance
  and admin flows unchanged.
- **Potential risks:** `App.jsx` holds header + maintenance/auth wiring — edit markup/classes only.
- **Test requirements:** common baseline + full maintenance checklist + keyboard pass.
- **Status:** NOT STARTED.
- **Dependencies:** Phase 1.

## Phase 3 — Football Data UI

- **Objective:** broadcast/data-first presentation of football data.
- **Scope:** standings, fixtures, results, top scorers, match detail, team detail, H2H, compare teams, charts.
- **Deliverables:** redesigned data views using Phase 1–2 primitives.
- **Acceptance criteria:** identical data and calculations; tabular alignment; responsive tables; no invented
  stats; no layout shift on live updates.
- **Potential risks:** CL league-phase zones differ (top 8 / bottom 12); off-season empty states.
- **Test requirements:** common baseline + compare values against current UI for same league/season.
- **Status:** NOT STARTED.
- **Dependencies:** Phase 2.

## Phase 4 — Prediction Experience

- **Objective:** clearer prediction flow and feedback.
- **Scope:** prediction cards, score controls, status/feedback, history, points/accuracy charts, leaderboard.
- **Deliverables:** redesigned prediction views.
- **Acceptance criteria:** submission/edit/lock rules and scoring display unchanged; no new formulas.
- **Potential risks:** accidental change to submit payloads or lock timing.
- **Test requirements:** common baseline + submit/edit a prediction end-to-end; compare history/points.
- **Status:** NOT STARTED.
- **Dependencies:** Phase 3.

## Phase 5 — Community and Gamification

- **Objective:** professional leaderboards and compact community UI.
- **Scope:** Mini League, forum, DM, friends, profiles, existing badges/achievements, rankings.
- **Deliverables:** redesigned community views.
- **Acceptance criteria:** permissions (owner delete, member leave, moderation) and unread/presence behavior
  unchanged.
- **Potential risks:** Cloudinary/Giphy upload flows, mentions, reactions.
- **Test requirements:** common baseline + create/join/leave room, post/react/DM smoke tests.
- **Status:** NOT STARTED.
- **Dependencies:** Phase 2 (Phase 4 for prediction leaderboards).

## Phase 6 — Motion, Responsive and Performance

- **Objective:** polish and hardening.
- **Scope:** micro-interactions, animations, responsive layouts, mobile optimization, accessibility pass,
  loading and rendering performance.
- **Deliverables:** motion tokens applied; responsive/a11y fixes; performance notes.
- **Acceptance criteria:** reduced-motion respected everywhere; no horizontal overflow at the six viewports;
  no new dependencies; bundle not materially larger.
- **Potential risks:** animation causing layout shift or jank on low-end mobile.
- **Test requirements:** common baseline + Lighthouse/devtools performance and accessibility checks.
- **Status:** NOT STARTED.
- **Dependencies:** Phases 2–5.

## Phase 7 — Player Image Integration

- **Objective:** add player photos only from legally usable sources.
- **Scope:** research (Wikimedia Commons, Wikidata mapping, Openverse, licensed providers, API capabilities),
  licensing verification, identity matching, avatar component, optimization, attribution, caching, fallbacks,
  quota protection, duplicate prevention.
- **Deliverables:** research report + owner decision; then implementation if approved.
- **Acceptance criteria:** every displayed image has verified license, source and attribution metadata;
  fallbacks intact; no scraping; no paid service without approval.
- **Potential risks:** wrong-player matches, license violations, API quota, backend changes needing approval.
- **Test requirements:** identity spot-checks, broken-image tests, network/quota review.
- **Status:** NOT STARTED.
- **Dependencies:** Phase 2 (avatar component); owner approval of sources.

## Phase 8 — Final QA

- **Objective:** production readiness.
- **Scope:** visual + functional regression, themes, responsive, accessibility, performance, maintenance mode,
  build validation.
- **Deliverables:** fully filled `VISUAL_QA.md`; release notes for the owner.
- **Acceptance criteria:** no FAIL items left unexplained; maintenance checklist all PASS; builds pass.
- **Potential risks:** late regressions from cumulative CSS changes.
- **Test requirements:** entire `VISUAL_QA.md`.
- **Status:** NOT STARTED.
- **Dependencies:** Phases 0–7 (Phase 7 may be deferred by owner).
