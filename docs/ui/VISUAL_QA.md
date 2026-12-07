# Visual QA Checklist — Stadium Data UI 2.0

Status values: **NOT TESTED** · **PASS** · **FAIL** · **BLOCKED** · **NOT APPLICABLE**.
Never mark PASS without evidence (screenshot path, command output, or observed behavior noted in "Evidence").
Record the phase and date of each result.

| Columns | Meaning |
|---|---|
| Status | one of the values above |
| Phase | phase in which it was last checked |
| Evidence | screenshot / output / note |

## 1. Global UI

| Item | Status | Phase | Evidence |
|---|---|---|---|
| Header | NOT TESTED | | |
| Top navigation | NOT TESTED | | |
| League selection + league accent | NOT TESTED | | |
| Buttons (all states) | NOT TESTED | | |
| Cards / surfaces | NOT TESTED | | |
| Inputs | NOT TESTED | | |
| Tabs | NOT TESTED | | |
| Dropdowns / selects | NOT TESTED | | |
| Modals / dialogs | NOT TESTED | | |
| Notifications / toasts | NOT TESTED | | |
| Tooltips | NOT TESTED | | |

## 2. Theme

| Item | Status | Phase | Evidence |
|---|---|---|---|
| Dark mode | NOT TESTED | | |
| Light mode | NOT TESTED | | |
| Theme persistence (`ft_theme`) | NOT TESTED | | |
| Accent picker behavior (`ft_accent`) | NOT TESTED | | |
| Text contrast (measured) | NOT TESTED | | |
| Icons | NOT TESTED | | |
| Borders | NOT TESTED | | |
| Pitch background | NOT TESTED | | |
| Charts (radar, bar, area) | NOT TESTED | | |
| Interactive states in both themes | NOT TESTED | | |

## 3. Responsive

| Item | Status | Phase | Evidence |
|---|---|---|---|
| 360 px | NOT TESTED | | |
| 390 px | NOT TESTED | | |
| 768 px | NOT TESTED | | |
| 1024 px | NOT TESTED | | |
| 1440 px | NOT TESTED | | |
| 1920 px | NOT TESTED | | |
| No horizontal page overflow | NOT TESTED | | |
| Mobile navigation | NOT TESTED | | |
| Touch targets | NOT TESTED | | |
| Table responsiveness (sticky team column) | NOT TESTED | | |

## 4. Motion

| Item | Status | Phase | Evidence |
|---|---|---|---|
| Hover | NOT TESTED | | |
| Focus-visible | NOT TESTED | | |
| Active states | NOT TESTED | | |
| Tab transitions | NOT TESTED | | |
| Modal transitions | NOT TESTED | | |
| Skeleton loading | NOT TESTED | | |
| Reduced motion | NOT TESTED | | |
| Live data updates (ticker, scores) | NOT TESTED | | |
| Layout stability (no CLS) | NOT TESTED | | |

## 5. Football functionality

| Item | Status | Phase | Evidence |
|---|---|---|---|
| Standings (incl. zones, form, season selector, search) | NOT TESTED | | |
| Fixtures | NOT TESTED | | |
| Results | NOT TESTED | | |
| Match detail | NOT TESTED | | |
| Today page / live ticker | NOT TESTED | | |
| Top scorers | NOT TESTED | | |
| Team detail / squad | NOT TESTED | | |
| Head-to-head | NOT TESTED | | |
| Compare teams (table + radar) | NOT TESTED | | |
| Season break card | NOT TESTED | | |
| Predictions (submit / edit / lock) | NOT TESTED | | |
| Prediction history + charts | NOT TESTED | | |
| Leaderboards | NOT TESTED | | |
| Badges / achievements | NOT TESTED | | |
| Mini League (create / join / leave / delete) | NOT TESTED | | |
| Community (forum, reactions, DM, friends) | NOT TESTED | | |

## 6. Player images

| Item | Status | Phase | Evidence |
|---|---|---|---|
| Layouts complete without images | NOT TESTED | | |
| Initials fallback | NOT TESTED | | |
| Missing images | NOT TESTED | | |
| Broken images | NOT TESTED | | |
| Loading states | NOT TESTED | | |
| Layout stability on image load | NOT TESTED | | |
| Licensing verified before integration (Phase 7) | NOT TESTED | | |

## 7. Critical regression

| Item | Status | Phase | Evidence |
|---|---|---|---|
| Maintenance mode — guest sees maintenance screen | NOT TESTED | | |
| Maintenance mode — ordinary user blocked (after grace countdown) | NOT TESTED | | |
| Admin login from maintenance screen (also when a normal user is signed in) | NOT TESTED | | |
| Admin entry via `?admin` | NOT TESTED | | |
| Token injection on backend requests (`Authorization` present) | NOT TESTED | | |
| Admin can load data during maintenance | NOT TESTED | | |
| Blocked users: only `/maintenance` and `/auth/` reach network | NOT TESTED | | |
| No repeated HTTP 503 in console/network | NOT TESTED | | |
| No unnecessary Render requests (poll interval unchanged) | NOT TESTED | | |
| Authentication (login, register, Google, logout) | NOT TESTED | | |
| Permissions (USER / ADMIN, Mini League owner/member) | NOT TESTED | | |
| Prediction behavior unchanged | NOT TESTED | | |
| Database behavior unchanged (no schema/API change) | NOT TESTED | | |

## 8. Build and performance

| Item | Status | Phase | Evidence |
|---|---|---|---|
| `npm run build` (frontend) | NOT TESTED | | |
| `mvn clean package -DskipTests` (only if backend touched) | NOT TESTED | | |
| Lint scripts | NOT APPLICABLE | Setup | No lint script in `frontend/package.json` |
| Frontend test scripts | NOT APPLICABLE | Setup | No test script in `frontend/package.json` |
| Console errors | NOT TESTED | | |
| Network errors | NOT TESTED | | |
| Unnecessary API calls | NOT TESTED | | |
| Rendering performance | NOT TESTED | | |
| Dependency changes (none expected) | NOT TESTED | | |
