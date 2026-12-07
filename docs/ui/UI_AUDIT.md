# UI Audit — Stadium Data UI 2.0

**Status: PENDING** — full audit is Phase 0. Nothing below is a completed finding.
Only the "Verified at setup" notes were checked (read-only) during Phase Setup on 2026-12-07, baseline `42800c3`.

## 1. Executive summary

PENDING.

## 2. Repository architecture

Verified at setup:
- Monorepo: `backend/` (Spring Boot 3.3, Java 21, Maven, Dockerfile) and `frontend/` (React 18 + Vite 5, JS).
- Deployment: Render (backend), Vercel (frontend), Neon (PostgreSQL).

PENDING: detailed module map.

## 3. Framework and dependencies

Verified at setup (`frontend/package.json`): `react`, `react-dom` ^18.3.1, `bootstrap` ^5.3.8, `three` ^0.185.1;
dev: `vite` ^5.4.11, `@vitejs/plugin-react` ^4.3.4. Package manager: npm (`package-lock.json`).
Scripts: `dev`, `build`, `preview` only — no lint, no frontend tests. Backend: Maven, 23 `*Test.java` files.

PENDING: bundle size, dependency usage review.

## 4. Route inventory

Verified at setup: no client-side router dependency. Navigation is state-based in `App.jsx`; main data views from
`constants.js` `VIEWS`: `standings`, `upcoming`, `results`, `scorers`, `compare`, `predict`. URL query params
`?admin` and `?token` are read in `App.jsx`.

PENDING: full inventory of panels/overlays (profile, forum, messages, admin, Mini League, team detail…).

## 5. Page inventory

PENDING.

## 6. Layout inventory

PENDING (header, live ticker, league selector, view tabs, pitch backdrop, drawers, modals).

## 7. Component inventory

Verified at setup: 66 components in `frontend/src/components/` (e.g. `StandingsTable`, `MatchList`,
`TodayMatches`, `LiveTicker`, `ScorersTable`, `CompareTeams`, `HeadToHead`, `PredictionsView`,
`LeaderboardView`, `MiniLeague`, `Forum`, `DmChat`, `AdminPanel`, `MaintenanceScreen`, `Avatar`, `FormDots`,
`Modal`, `ConfirmDialog`, `Toaster`, `Loading`, `PitchBackdrop`, `Pitch3D`, `Statue3D`).

PENDING: per-component purpose, states, reuse, styling ownership.

## 8. Existing theme system

Verified at setup:
- Light theme on `:root` (default), dark on `[data-bs-theme='dark']`; persisted in `localStorage.ft_theme`.
- Custom tokens `--ft-*` (pitch, accent, surfaces, ink, radius 12 px, motion `--ft-fast/base/slow`, easing)
  plus Bootstrap `--bs-*` overrides.
- Current accent is amber/gold (`#b45309` light / `#f0a93a` dark), not emerald.
- User accent picker (`AccentPicker.jsx`, `src/theme.js`, `localStorage.ft_accent`, 8 presets) overrides
  `--ft-accent*` at runtime.
- Fonts: Be Vietnam Pro (text) + Oswald (`--ft-num-font`) via Google Fonts.

PENDING: contrast measurements, token usage map.

## 9. CSS architecture

Verified at setup: Bootstrap 5 CSS + one global `frontend/src/index.css` (~4,780 lines), `ft-*` class naming,
6 `prefers-reduced-motion` blocks, mixed `max-width`/`min-width` breakpoints.

PENDING: duplication, dead CSS, specificity issues.

## 10. Design inconsistencies

PENDING.

## 11. Responsive issues

PENDING.

## 12. Accessibility issues

PENDING.

## 13. Performance issues

PENDING.

## 14. API and data limitations

Verified at setup (README): football-data.org free tier (10 req/min), backend Caffeine cache 30 min, fixtures
synced to DB every 30 min. Squads can be empty/partial between seasons.

PENDING: per-view data fields actually available (form, assists, nationality, venue, referees…).

## 15. Player image limitations

Verified at setup: football-data.org provides no player photos or shirt numbers. API-Football integration is
inactive and its free tier returns no photos. UI must therefore be image-independent (see Phase 7).

## 16. Business logic dependencies

PENDING (prediction rules, scoring display, leaderboard, Mini League permissions, forum/DM rules).

## 17. Maintenance mode protection

Verified at setup (code locations, behavior to be re-tested in Phase 0):
- `frontend/src/api.js`: global fetch wrapper — token injection for `API_BASE` URLs; local fake 503 for all
  backend calls except `/maintenance` and `/auth/` while `maintenanceBlocked`.
- `frontend/src/App.jsx`: maintenance poll, grace countdown, `blockedByMaintenance` → `setMaintenanceBlocked`,
  `?admin` entry, admin banner; `MaintenanceScreen.jsx` keeps admin login available.

## 18. Regression risks

PENDING. Known high-risk areas: `App.jsx` (1,144 lines, holds maintenance/auth wiring), `api.js`, accent picker
vs. new league accents, global `index.css` cascade.

## 19. Prioritized findings

PENDING.

## 20. Recommended implementation strategy

PENDING.
