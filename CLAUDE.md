# CLAUDE.md — Football Stats Tracker

## Project overview

Full-stack football stats app: Spring Boot 3.3 / Java 21 backend (`backend/`, Maven, deployed on Render)
and React 18 + Vite 5 frontend (`frontend/`, npm, deployed on Vercel). PostgreSQL on Neon.
Data source: football-data.org free tier. Six competitions: PL, PD (La Liga), BL1, SA, FL1, CL.
Features: standings, fixtures/results, live ticker, top scorers, team detail, H2H, compare teams,
predictions + leaderboard + badges, Mini League, forum/DM/friends, admin panel, maintenance mode, PWA.
See `README.md` for setup.

## UI modernization — Stadium Data UI 2.0

An evolutionary redesign is in progress (broadcast scoreboard + data-first football UI + per-league accents,
keeping the existing pitch/green identity and top navigation).

- Load the skill **`stadium-ui-design`** (`.claude/skills/stadium-ui-design/SKILL.md`) before any UI work.
- Docs: `docs/ui/UI_AUDIT.md`, `docs/ui/DESIGN_SYSTEM.md`, `docs/ui/UI_ROADMAP.md`, `docs/ui/VISUAL_QA.md`.
- Work **one phase at a time** (see `UI_ROADMAP.md`). Present a plan before implementing; never start the next
  phase without explicit owner approval. Update the roadmap and QA docs at the end of each phase.

## Non-negotiable protections

- Do not change business logic, API contracts, DB schema, auth/authorization, prediction scoring,
  standings/leaderboard calculations, or Mini League permissions to make UI easier. If UI work genuinely needs
  a backend/logic change, report it separately and ask first.
- **Maintenance mode** must keep working exactly as now (commits 84eeeb4 → 42800c3):
  - `frontend/src/api.js` global `fetch` wrapper: token injection from `localStorage.ft_token` for `API_BASE`
    URLs only; when `setMaintenanceBlocked(true)` it short-circuits every backend call except `/maintenance`
    and `/auth/` with a local fake 503 (no network → no 503 spam, no Render wake-ups).
  - `App.jsx`: `/maintenance` poll every 60 s (visible tab only), grace countdown, `?admin` entry, `MaintenanceScreen` always offers
    admin login (even if a normal user is signed in), admin banner while maintenance is on.
- No new background polling/timers that hit the backend without need (Render free tier, football-data.org
  10 req/min limit).
- Player photos: **no** photos today (football-data.org has none; API-Football free tier returns none).
  UI must work without photos (initials / neutral SVG fallback). Real image integration is Phase 7 only,
  with verified licensing. Never scrape images or bypass provider limits; no paid service without approval.
- Never invent football data or statistics.

## Testing

- Frontend: `cd frontend && npm run build` (no lint or test scripts exist).
- Backend: `cd backend && mvn clean package -DskipTests` (same as Render; compiles tests). `mvn test` for tests.
- UI changes: verify in browser at 360/390/768/1024/1440/1920 px, light + dark, and re-run the maintenance
  checklist in `docs/ui/VISUAL_QA.md`.

## Git safety

- Work directly on `main` (owner-approved). Do not create/switch branches, pull, merge, rebase or reset.
- Do **not** run `git add`, `commit` or `push` yourself and do not deploy: give the owner the commands to run.
  No `Co-Authored-By: Claude` trailer in commit messages.
- Never commit secrets (`.env`, keys). Do not install/upgrade dependencies or touch `package-lock.json`
  without explicit approval.
