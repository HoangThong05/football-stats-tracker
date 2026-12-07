# Visual QA Checklist — Stadium Data UI 2.0

Status values: **NOT TESTED** · **PASS** · **FAIL** · **BLOCKED** · **NOT APPLICABLE**.
Never mark PASS without evidence (screenshot path, command output, or observed behavior noted in "Evidence").
Phase 0 entries record the **baseline** (pre-redesign) state. A FAIL at baseline is a known issue to fix, not a
regression.

Baseline sources (Phase 0, 2026-12-07): `L` = local production build via `vite preview`, no backend (shell + error
state); `P` = public site as anonymous guest, read-only (was in maintenance mode); screenshots in
`docs/ui/baseline/`; metrics from headless Chrome via CDP (DPR 1).

## 1. Global UI

| Item | Status | Phase | Evidence |
|---|---|---|---|
| Header | NOT TESTED | 0 | Shell rendered (L, `local-home-*`); full states (user/admin) not captured |
| Top navigation | FAIL | 0 | No active/current state; emoji labels; 157 px tall at 360/390 (L, measured) — F-08, F-17 |
| League selection + league accent | NOT TESTED | 0 | Renders (L); no league accent exists yet |
| Buttons (all states) | NOT TESTED | | |
| Cards / surfaces | NOT TESTED | | |
| Inputs | FAIL | 0 | Several inputs without labels (source) — F-10 |
| Tabs | FAIL | 0 | League + view tabs wrap to 2 rows at 390 (L); no `aria-pressed` (source) |
| Dropdowns / selects | NOT TESTED | | |
| Modals / dialogs | FAIL | 0 | No focus management in any of 6 overlay implementations (source) — F-07; auth modal visually OK (L, `local-admin-login-*`) |
| Notifications / toasts | NOT TESTED | | |
| Tooltips | NOT TESTED | | |

## 2. Theme

| Item | Status | Phase | Evidence |
|---|---|---|---|
| Dark mode | NOT TESTED | 0 | Shell renders dark (L, `local-home-dark-*`); data views not captured |
| Light mode | NOT TESTED | 0 | Shell renders light (L, `local-home-light-*`); data views not captured |
| Theme persistence (`ft_theme`) | PASS | 0 | Set `ft_theme=dark` in localStorage + reload → dark render (L, CDP run) |
| Accent picker behavior (`ft_accent`) | NOT TESTED | 0 | Source reviewed only (Profile screen needs login) |
| Text contrast (measured) | FAIL | 0 | Computed: `.text-secondary` 3.45:1 dark surface, 3.25:1 light body; 6/7 presets fail in a theme — F-04, F-06 |
| Icons | FAIL | 0 | Flag emoji renders as "VN"/"GB" on Windows (L screenshots) — F-17 |
| Borders | NOT TESTED | | |
| Pitch background | PASS | 0 | Markings visible ≥ 1200 px, hidden below; no overflow (L, 6 widths, both themes) |
| Charts (radar, bar, area) | NOT TESTED | | |
| Interactive states in both themes | NOT TESTED | | |

## 3. Responsive

| Item | Status | Phase | Evidence |
|---|---|---|---|
| 360 px | NOT TESTED | 0 | Shell only (L): no overflow, navbar 157 px |
| 390 px | NOT TESTED | 0 | Shell only (L): no overflow, navbar 157 px, tabs 2 rows |
| 768 px | NOT TESTED | 0 | Shell only (L): no overflow, navbar 51 px |
| 1024 px | NOT TESTED | 0 | Shell only (L): no overflow |
| 1440 px | NOT TESTED | 0 | Shell only (L): no overflow, content 960 px |
| 1920 px | NOT TESTED | 0 | Shell only (L): no overflow, content 960 px |
| No horizontal page overflow | PASS | 0 | scrollWidth = clientWidth at all 6 widths, both themes (L shell, P maintenance screen) — data views still NOT TESTED |
| Mobile navigation | FAIL | 0 | Sticky navbar 157 px at 360/390 (measured) — F-08 |
| Touch targets | NOT TESTED | 0 | Shell: 0 elements < 24 px; auth modal: 2 (L) |
| Table responsiveness (sticky team column) | NOT TESTED | | Requires data |

## 4. Motion

| Item | Status | Phase | Evidence |
|---|---|---|---|
| Hover | NOT TESTED | | |
| Focus-visible | NOT TESTED | | 10 `:focus-visible` rules exist (source) |
| Active states | NOT TESTED | | |
| Tab transitions | NOT TESTED | | |
| Modal transitions | NOT TESTED | | |
| Skeleton loading | NOT TESTED | | |
| Reduced motion | NOT TESTED | 0 | Global catch-all + 5 targeted blocks + JS checks (source); not run with emulation |
| Live data updates (ticker, scores) | NOT TESTED | | Off-screen: no live data available |
| Layout stability (no CLS) | NOT TESTED | | |

## 5. Football functionality

| Item | Status | Phase | Evidence |
|---|---|---|---|
| Standings (zones, form, season selector, search) | BLOCKED | 0 | No safe data source (prod in maintenance, no local backend) |
| Fixtures | BLOCKED | 0 | same |
| Results | BLOCKED | 0 | same |
| Match detail | BLOCKED | 0 | same |
| Today page / live ticker | BLOCKED | 0 | same |
| Top scorers | BLOCKED | 0 | same |
| Team detail / squad | BLOCKED | 0 | same |
| Head-to-head | BLOCKED | 0 | same |
| Compare teams (table + radar) | BLOCKED | 0 | same |
| Season break card | BLOCKED | 0 | same |
| Predictions (submit / edit / lock / x2) | BLOCKED | 0 | Requires login on a non-production backend |
| Prediction history + charts | BLOCKED | 0 | same |
| Leaderboards | NOT TESTED | 0 | Not captured (contains user names) |
| Badges / achievements | NOT TESTED | | |
| Mini League (create / join / leave / delete) | BLOCKED | 0 | Requires login + test data |
| Community (forum, reactions, DM, friends) | NOT TESTED | 0 | Not captured (personal content) |

## 6. Player images

| Item | Status | Phase | Evidence |
|---|---|---|---|
| Layouts complete without images | NOT TESTED | | |
| Initials fallback | NOT TESTED | 0 | `Avatar.jsx` falls back on error (source); initials contrast min 2.94:1 computed — F-14 |
| Missing images | NOT TESTED | | |
| Broken images | NOT TESTED | | |
| Loading states | NOT TESTED | | |
| Layout stability on image load | NOT TESTED | 0 | crests/avatars have width+height (source) |
| Licensing verified before integration (Phase 7) | NOT APPLICABLE | 0 | No images integrated |

## 7. Critical regression (matrix M1–M11 in `UI_AUDIT.md` §17.1)

| Item | Status | Phase | Evidence |
|---|---|---|---|
| Maintenance mode — guest sees maintenance screen | PASS | 0 | P: guest, light/dark, 6 widths (`prod-maintenance-guest-*`) |
| Maintenance mode — ordinary user blocked (after grace countdown) | NOT TESTED | | Requires test account on non-prod backend |
| Admin login from maintenance screen (also when a normal user is signed in) | NOT TESTED | 0 | Source verified (`App.jsx:616-625`) |
| Admin entry via `?admin` | PASS | 0 | L (maintenance off): auth modal opens on load (`local-admin-login-*`). During maintenance: source only |
| Token injection on backend requests (`Authorization` present) | NOT TESTED | 0 | Source verified (`api.js:33-41`) |
| Admin can load data during maintenance | NOT TESTED | | |
| Blocked users: only `/maintenance` and `/auth/` reach network | NOT TESTED | 0 | P guest: after the cold-load burst, only `/maintenance` observed within 10–40 s windows; long-window not run |
| No repeated HTTP 503 in console/network | NOT TESTED | 0 | P guest: one-time burst of ~4 real 503s per cold load (F-28), no repeats in short windows |
| No unnecessary Render requests (poll interval unchanged) | NOT TESTED | 0 | Poll interval is 60 s (`App.jsx:301`) — baseline value to preserve |
| Authentication (login, register, Google, logout) | NOT TESTED | | |
| Permissions (USER / ADMIN, Mini League owner/member) | NOT TESTED | 0 | Backend `AdminSecurityTest` passes (unit level) |
| Prediction behavior unchanged | NOT TESTED | 0 | Backend `PredictionServiceTest`, `PredictionScoringServiceTest` pass (unit level) |
| Database behavior unchanged (no schema/API change) | PASS | 0 | Phase 0 changed docs only (`git status`) |

## 8. Build and performance

| Item | Status | Phase | Evidence |
|---|---|---|---|
| `npm run build` (frontend) | PASS | 0 | exit 0, 3.60 s; warning: three.module 592 kB > 500 kB (pre-existing) |
| Backend unit tests `mvn -q -B test` | PASS | 0 | exit 0; 163 run, 0 failures, 0 errors, 0 skipped (surefire, mocks only) |
| `mvn clean package -DskipTests` (only if backend touched) | NOT APPLICABLE | 0 | Backend untouched |
| Lint scripts | NOT APPLICABLE | Setup | No lint script in `frontend/package.json` |
| Frontend test scripts | NOT APPLICABLE | Setup | No test script in `frontend/package.json` |
| Console errors | NOT TESTED | 0 | Baseline: L shows expected `ERR_CONNECTION_REFUSED` (no backend); P shows 503s from cold-load burst |
| Network errors | NOT TESTED | | |
| Unnecessary API calls | FAIL | 0 | Two independent `/matches/range` pollers (source) and 2 requests per load observed (P) — F-12 |
| Rendering performance | NOT TESTED | | |
| Dependency changes (none expected) | PASS | 0 | `package.json` / lockfile unchanged |

## 9. Proposed frontend regression strategy (no framework added yet)

1. **Visual:** reuse the Phase 0 CDP script (Node built-in WebSocket + installed Chrome) to capture the same
   screens/viewports/themes after each phase; compare against `docs/ui/baseline/` by eye (and optionally by a
   pixel-diff script without dependencies).
2. **Functional smoke list** per phase: navigation through all 6 views and secondary pages; prediction submit/edit
   /x2 on a non-production backend; Mini League create/join/leave; auth flows; maintenance matrix M1–M11.
3. **Network assertions:** CDP request tally per screen compared to the Phase 0 polling inventory (`UI_AUDIT.md`
   §13) — any new endpoint or shorter interval is a regression unless approved.
4. **Contrast:** re-run the contrast script on the final token table.
5. **Later (needs approval):** a test runner (e.g. Vitest + Testing Library) for pure helpers
   (`parseForm`, `buildRadarModel`, `posClass/rowClass`, `applyAccent` derivation) and a Playwright smoke suite.
