# Visual QA Checklist — Stadium Data UI 2.0

Status values: **NOT TESTED** · **PASS** · **FAIL** · **BLOCKED** · **NOT APPLICABLE**.
Never mark PASS without evidence (screenshot path, command output, or observed behavior noted in "Evidence").
A FAIL that exists identically before and after a phase is a known (pre-existing) issue, not a regression of that
phase — it is labelled "pre-existing".

Evidence sources:
- **P0-L** — Phase 0: local production build, no backend (shell + error state). `docs/ui/baseline/local-*`.
- **P0-P** — Phase 0: public site as anonymous guest, read-only (maintenance mode). `docs/ui/baseline/prod-*`.
- **P1-MOCK** — Phase 1: pre-change build (`dist-before`, bundle hashes identical to Phase 0) and post-change build,
  both served locally, API = **local MOCK backend** (Node `http`, scratchpad only, never in the app; placeholder
  teams "Fixture FC 01…", players "Player A01…", original SVG shields; maintenance gate emulated: non-admin data
  requests return 503 while on). Screenshots `docs/ui/baseline/phase1-mock/mock-{before,after}-*.jpg` — **MOCK
  data, not real football data**. Metrics via headless Chrome + CDP (DPR 1).

## 1. Global UI

| Item | Status | Phase | Evidence |
|---|---|---|---|
| Header | NOT TESTED | 1 | Renders in both themes (P1-MOCK); redesign is Phase 2 |
| Top navigation | FAIL (pre-existing) | 1 | 157 px tall at 390 px before and after; emoji labels; no active state — F-08/F-17, Phase 2 |
| League selection + league accent | PASS | 1 | League tab fill = league token per league, user accent/zone tokens constant across all 6 leagues (P1-MOCK `after-leagues.json`); active text 5.18–10.36 light, 6.80–10.20 dark |
| Buttons (all states) | NOT TESTED | 1 | `.btn-primary` now accent (source); hover/active states not exercised |
| Cards / surfaces | PASS | 1 | Cards on new bg/surfaces in both themes, no broken cards (P1-MOCK screenshots) |
| Inputs | FAIL (pre-existing) | 1 | Border now ≥ 3:1 (`--ft-border-strong`), but unlabelled inputs remain — F-10, Phase 2 |
| Tabs | PASS (colour) / FAIL (layout, pre-existing) | 1 | Active view tab ≥ 5.77:1 for every accent × theme (§10); still wraps to 2 rows at 390 px |
| Dropdowns / selects | NOT TESTED | | |
| Modals / dialogs | FAIL (pre-existing) | 0 | No focus management (F-07); auth modal renders (P0-L, P1 matrix) |
| Notifications / toasts | NOT TESTED | | |
| Tooltips | NOT TESTED | | |

## 2. Theme

| Item | Status | Phase | Evidence |
|---|---|---|---|
| Dark mode | PASS | 1 | 6 views × 4 widths rendered dark with new palette, no JS errors (P1-MOCK) |
| Light mode | PASS | 1 | 6 views × 4 widths rendered with `#E3EDDF` bg, white surfaces (P1-MOCK) |
| Default theme | PASS | 1 | Fresh profile → `data-bs-theme=light` (inline script + App default unchanged) |
| Theme persistence / reload (`ft_theme`) | PASS | 1 | Saved dark → dark from DOMContentLoaded on reload (§11) |
| Accent persistence (`ft_accent`) | PASS | 1 | Stored value unchanged after load in every accent × theme run (§10); real UI reload test UI-7 (§16) |
| Theme switching with all accents | PASS | 1 | 10 accent values × 2 themes rendered (§10); real navbar toggle with Classic Amber UI-6 (§16) |
| Competition switching keeps user accent | PASS | 1 | Violet user accent constant while cycling 6 leagues, both themes (`after-leagues.json`) |
| Reward colour independence | PASS (source) | 1 | Reward consumers read `--ft-reward*` only; not exercised visually (badges need login) |
| Semantic colour independence | PASS | 1 | Zone chips identical across 10 accents (qualify 6.25/5.63, relegate 4.86/5.70) |
| Text contrast (measured) | PASS (colour scope) | 1 | §10; header/nav gradient items computed manually (F-32 residual) |
| Icons | FAIL (pre-existing) | 0 | Flag emoji renders as letters on Windows — Phase 2 |
| Borders | PASS | 1 | Inputs 3.35 (light) / 3.34 (dark) vs surface (computed) |
| Pitch background | PASS | 1 | Markings visible ≥ 1200 px in both themes, hidden below; no overflow (P1-MOCK) |
| Charts (radar, bar, area) | NOT TESTED | | Radar visible in compare screenshots; area chart needs login |
| Interactive states in both themes | NOT TESTED | | |

## 3. Responsive

| Item | Status | Phase | Evidence |
|---|---|---|---|
| 360 px | FAIL (pre-existing) | 1 | 6 views × 2 themes: overflow in scorers 418, compare 517, predictions 596 (same as 390 px); navbar 157 px — F-29, diagnosis `UI_AUDIT.md` §23.1 |
| 390 px | FAIL (pre-existing) | 1 | Overflow: scorers 417, compare 517, predictions 596 px — identical before/after (F-29) |
| 768 px | PASS | 1 | 12 states (6 views × 2 themes), no overflow, before = after |
| 1024 px | PASS | 1 | 6 views × 2 themes, no overflow, navbar 51 px (P1-MOCK) |
| 1440 px | PASS | 1 | 12 states, no overflow, before = after |
| 1920 px | PASS | 1 | 12 states, no overflow, before = after |
| No new horizontal overflow | PASS | 1 | Overflow set and widths identical before vs after (6/48 cases, all at 390 px) |
| Mobile navigation | FAIL (pre-existing) | 1 | 157 px at 390 px, unchanged |
| Touch targets | NOT TESTED | | |
| Table responsiveness (sticky team column) | NOT TESTED | | Phase 3 |

## 4. Motion

| Item | Status | Phase | Evidence |
|---|---|---|---|
| Hover / focus / active / tab / modal transitions | NOT TESTED | 1 | Tokens re-pointed (160/200/260 ms); not timed |
| Focus-visible | NOT TESTED | 1 | Global zero-specificity focus outline added (source); not keyboard-walked |
| Skeleton loading | NOT TESTED | | |
| Reduced motion | NOT TESTED | 1 | Rules unchanged (source); not emulated |
| Live data updates | NOT TESTED | | |
| Layout stability (no CLS) | NOT TESTED | | |

## 5. Football functionality

| Item | Status | Phase | Evidence |
|---|---|---|---|
| Standings (zones, form, live marker, search) | PASS (visual, MOCK) | 1 | Same rows/zones/medals before/after; only colours changed |
| Fixtures / Results | PASS (visual, MOCK) | 1 | Rendered, no errors |
| Top scorers | PASS (visual, MOCK) / overflow FAIL pre-existing | 1 | F-29 |
| Compare teams (table + radar) | PASS (visual, MOCK) / overflow FAIL pre-existing | 1 | F-29 |
| Predictions (guest view) | PASS (visual, MOCK) / overflow FAIL pre-existing | 1 | Submit/edit/x2 not exercised (would need write flows) |
| Match detail, Team detail, Today, H2H, Season break | NOT TESTED | | |
| Leaderboards, badges, Mini League, community | NOT TESTED | | Not captured (login/user content) |
| `?post=` deep link | BLOCKED | 1 | Mock lacks a realistic forum payload → Forum throws on `[]` in both builds (identical before/after); query is cleared |

## 6. Player images

| Item | Status | Phase | Evidence |
|---|---|---|---|
| Layouts complete without images | NOT TESTED | | Phase 2/3 |
| Initials fallback contrast | FAIL (pre-existing) | 0 | min 2.94:1 computed — F-14, Phase 2 |
| Licensing verified before integration (Phase 7) | NOT APPLICABLE | 1 | No images integrated |

## 7. Critical regression (maintenance & auth) — see §12 for the runtime matrix

| Item | Status | Phase | Evidence |
|---|---|---|---|
| Maintenance — guest sees maintenance screen | PASS | 1 | M3 (P1-MOCK); also P0-P |
| Maintenance — ordinary user blocked after countdown | PASS | 1 | M5: grace strip after 57.5 s, blocked 20.2 s later |
| Admin login from maintenance screen over a user session | PASS | 1 | M6/M8 |
| Admin entry via `?admin` | PASS | 1 | M6 (during maintenance, user signed in) |
| Token injection on backend requests | PASS | 1 | Mock log shows `Authorization` on user/admin requests (M8, M10 user) |
| Admin can load data during maintenance | PASS | F-33 | M7 PASS; M9 PASS after Hotfix F-33 (was FAIL, pre-existing) — §19 |
| Blocked users: only `/maintenance` and `/auth/` reach network | PASS | 1 | M10 guest and user: exactly 1 `GET /api/maintenance` in 66 s |
| No repeated HTTP 503 | PASS | 1 | No data requests while blocked over 66 s (M10) |
| Poll interval unchanged (60 s) | PASS | 1 | M2/M5 grace appeared ~57 s after enabling; M11 recovery 51 s; source unchanged |
| Existing authentication / permissions | NOT TESTED | 1 | Only mocked login exercised; backend security tests pass |
| Prediction behaviour unchanged | NOT TESTED | 1 | No prediction code touched; backend prediction tests pass |
| Database / API contracts unchanged | PASS | 1 | No backend or `api.js` change (`git diff`) |

## 8. Build and performance

| Item | Status | Phase | Evidence |
|---|---|---|---|
| `npm run build` | PASS | 1 | exit 0; CSS 300.83 → 307.51 kB (gzip 44.43 → 45.82), JS 415.84 → 417.02 kB (gzip 123.30 → 123.87); three.js chunk warning unchanged (pre-existing, Phase 2) |
| Backend `mvn -q -B test` | PASS | 1 | exit 0; 163 run, 0 failures, 0 errors, 0 skipped (backend untouched) |
| Lint / frontend tests | NOT APPLICABLE | | No scripts exist |
| Console errors | PASS | 1 | No JS exceptions in any P1-MOCK run; only expected 503 resource errors from emulated maintenance gate (same before/after) |
| New API calls / duplicate requests / polling | PASS | 1 | Request tallies identical before vs after for views, accents, maintenance, leagues (§13) |
| New fonts / external images | PASS | 1 | Same font files and no new hosts in tallies |
| Dependency changes | PASS | 1 | `package.json` / lockfile unchanged |

## 9. Commands used (Phase 1)

```
# before build (Phase 0-identical hashes), into scratchpad
npx vite build --outDir <scratchpad>/dist-before --emptyOutDir
# after build
cd frontend && npm run build
# serve both + mock (scratchpad)
npx vite preview --port 4173 --outDir <scratchpad>/dist-before ; npx vite preview --port 4174
node <scratchpad>/mock/mock-server.mjs 8080
# capture / probes / matrix (scratchpad scripts, CDP over Node's built-in WebSocket)
node capture2.mjs 9333 <url> <out> <before|after> views|accents|maint|leagues
node flash_probe.mjs 9333 <url> ; node maint_matrix.mjs 9333 http://localhost:4174/ ; node verify_fails.mjs 9333 <url>
node test_theme.mjs          # pure resolver check
cd backend && mvn -q -B test
```

## 10. Rendered accent contrast matrix (Phase 1)

Probe: active view tab text (uses `--ft-accent-strong`) on its effective background, measured in the page.
"Before → after" in the ratio column. Resolved fill/foreground are the variables `theme.js` wrote.

| Accent | Theme | Stored `ft_accent` (unchanged) | Resolved `--ft-accent` | `--ft-on-accent` | Effective fg | Effective bg | Ratio | Result |
|---|---|---|---|---|---|---|---|---|
| default | light | — | #047857 | #ffffff | rgb(6, 95, 70) | rgb(241,245,239) | 6.73 → **6.97** | PASS |
| amber | light | #b45309 | #a94e08 | #ffffff | rgb(139, 64, 7) | rgb(241,245,239) | 6.23 → **6.72** | PASS |
| green | light | #16a34a | #107836 | #ffffff | rgb(13, 98, 45) | rgb(241,245,239) | 4.26 → **6.8** | PASS |
| blue | light | #2563eb | #235ddd | #ffffff | rgb(29, 76, 181) | rgb(241,245,239) | 6.42 → **6.92** | PASS |
| violet | light | #7c3aed | #7c3aed | #ffffff | rgb(102, 48, 194) | rgb(241,245,239) | 6.98 → **6.88** | PASS |
| rose | light | #e11d48 | #c71a40 | #ffffff | rgb(163, 21, 52) | rgb(241,245,239) | 5.93 → **7.02** | PASS |
| teal | light | #0d9488 | #0a746a | #ffffff | rgb(8, 95, 87) | rgb(241,245,239) | 4.81 → **6.84** | PASS |
| orange | light | #ea580c | #b74509 | #ffffff | rgb(150, 56, 8) | rgb(241,245,239) | 4.57 → **6.65** | PASS |
| pink | light | #db2777 | #c22269 | #ffffff | rgb(159, 28, 86) | rgb(241,245,239) | 5.79 → **6.86** | PASS |
| invalid | light | not-a-color | #047857 (fallback) | #ffffff | rgb(6, 95, 70) | rgb(241,245,239) | broken* → **6.97** | PASS |
| default | dark | — | #10b981 | #091710 | rgb(52, 211, 153) | rgb(22,43,33) | 8.29 → **7.79** | PASS |
| amber | dark | #b45309 | #c8814a | #091710 | rgb(211, 154, 111) | rgb(22,43,33) | 2.03 → **6.15** | PASS |
| green | dark | #16a34a | #16a34a | #091710 | rgb(69, 181, 110) | rgb(22,43,33) | 2.96 → **5.77** | PASS |
| blue | dark | #2563eb | #5f8df0 | #091710 | rgb(127, 163, 243) | rgb(22,43,33) | 1.97 → **6.02** | PASS |
| violet | dark | #7c3aed | #a577f3 | #091710 | rgb(183, 146, 245) | rgb(22,43,33) | 1.81 → **6.02** | PASS |
| rose | dark | #e11d48 | #ea6381 | #091710 | rgb(238, 130, 154) | rgb(22,43,33) | 2.13 → **5.92** | PASS |
| teal | dark | #0d9488 | #29a096 | #091710 | rgb(84, 179, 171) | rgb(22,43,33) | 2.63 → **6** | PASS |
| orange | dark | #ea580c | #ec6b28 | #091710 | rgb(240, 137, 83) | rgb(22,43,33) | 2.76 → **6** | PASS |
| pink | dark | #db2777 | #e5609b | #091710 | rgb(234, 128, 175) | rgb(22,43,33) | 2.18 → **5.85** | PASS |
| invalid | dark | not-a-color | #10b981 (fallback) | #091710 | rgb(52, 211, 153) | rgb(22,43,33) | broken* → **7.79** | PASS |

\* Before Phase 1 an invalid stored value produced NaN colours (active league tab 1.44:1) — F-30.

Other rendered probes (identical for every accent after Phase 1, light / dark): legend `.text-secondary` 5.25 / 7.12
(was 3.25 / 3.99); inactive view tab 5.73 / 5.80; inactive league tab 6.31 / 6.36; zone qualify chip 6.25 / 5.63;
zone relegate chip 4.86 / 5.70; form W 5.02 / 5.58, D 7.63 / 7.29 (was 3.29 / 4.99), L 6.47 / 6.65; live marker
4.83 / 5.94; footer 5.25 / 7.12; table numbers 21.0 / 16.44.
Resolver unit check (`test_theme.mjs`): 9 presets + yellow/black/white/short-hex customs × 2 themes, 5 pairs each
(on-accent/accent, accent/surface, text/card, strong/soft, text/page-bg) — **0 failures**; invalid/empty → brand.
Not measurable by the probe (gradient/pseudo backgrounds), computed manually: table header and navbar text white on
pitch gradient 5.05–7.75 (light) / 11.47 (dark header); nav-button overlay at the gradient's light end ≈ 4.0
(F-32, pre-existing, Phase 2). Focus indicator visibility not keyboard-tested.

## 11. Theme initialisation (flash) — Phase 1

`flash_probe.mjs`, saved `ft_theme=dark` + `ft_accent=#7c3aed`, 3 reloads per build:

| Build | At DOMContentLoaded | At React's first commit + next frame | Result |
|---|---|---|---|
| Before | `data-bs-theme=null`, body `rgb(200,221,189)` (light), accent `#b45309` | same (light) — switches to dark ~10 ms later | Flash **reproduced** |
| After | `dark`, body `rgb(9,23,16)`, accent `#a577f3` | dark, same accent | **PASS** — no light frame |

## 12. Maintenance regression matrix — runtime, P1-MOCK, post-change build

| # | Scenario | Result | Evidence |
|---|---|---|---|
| M1 | Guest, inactive | PASS | App rendered, no admin bar |
| M2 | Guest, countdown | PASS | Grace strip 57.4 s after enabling ("…sau 20 giây…"), blocked 20.3 s later |
| M3 | Guest, active | PASS | Maintenance screen immediately, no grace |
| M4 | User, inactive | PASS | App + user menu |
| M5 | User, countdown | PASS | Grace 57.5 s, blocked 20.2 s later |
| M6 | User, active | PASS | Blocked; `?admin` and 5-tap both open login over the maintenance screen |
| M7 | Admin, active | PASS | App + admin bar |
| M8 | Admin login during maintenance (over user session) | PASS | App + admin bar after login |
| M9 | Admin API access right after M8 login | **FAIL (pre-existing) → PASS after Hotfix F-33 (§19)** | Data/ticker requests never reach network; page shows "Không tải được dữ liệu: Loi 503" until the view changes. Identical on the pre-change build → F-33 |
| M10 | Background requests while blocked (guest and user, 66 s) | PASS | Exactly 1 `GET /api/maintenance` each; user's carries the token |
| M11 | Maintenance turned off | PASS (app returns) / FAIL (content, pre-existing) → content PASS after Hotfix F-33 (§19) | Blocked guest recovered after 51.4 s (next poll). Verification run: recovered page shows stale "Loi 503", 0 standings rows, no ticker, and no data request is sent — part of F-33 |
| — | `?token=` opens auth modal | PASS | |
| — | `?dm` opens Messages and clears query | PASS | |
| — | `?post=` | BLOCKED | Mock fidelity (see §5) |

Production maintenance status was never changed; no production credentials were used.

## 13. Network parity (before vs after, P1-MOCK)

Request tallies per scenario (all hosts, normalised for port and bundle hash) were **identical** for views (30
distinct URLs), accents (25), maintenance (23) and leagues (30). A later re-capture differed only in mock crest SVG
counts (100 → 80) due to browser image cache. No new API endpoints, polling, fonts or external hosts.

## 14. Proposed frontend regression strategy (unchanged from Phase 0, now partially automated)

1. Visual: `capture2.mjs` before/after sets against `baseline/phase1-mock/` (MOCK) — keep the mock server outside
   the app.
2. Functional smoke list per phase; maintenance matrix `maint_matrix.mjs` (≈ 7 min, waits for the real 60 s poll).
3. Network assertions: request-tally diff per scenario.
4. Contrast: resolver unit check + rendered probe.
5. Later (needs approval): Vitest for pure helpers (`resolveAccent`, `parseForm`, `buildRadarModel`, zone helpers)
   and a Playwright smoke suite; moving the scratchpad scripts into the repo also needs approval.

## 15. Owner visual review (2026-12-07)

The owner reviewed seven Phase 1 MOCK screenshots (light, dark, rose accent, violet accent, Champions League,
desktop/mobile predictions) and **approved the Phase 1 visual foundation for its intended scope**. Findings for
Phases 2–4 are recorded in `UI_AUDIT.md` §23 and `UI_ROADMAP.md`. Classic Amber retained; F-33 approved for a
separate hotfix (not implemented).

## 16. AccentPicker — real UI test (Phase 1 verification)

Environment: post-change build, local MOCK backend, mock user session (fake unsigned JWT accepted only by the
client-side expiry check), fresh headless Chrome profile. The test opens Profile → "⚙ Cài đặt" and clicks the real
controls. Script: `accent_ui.mjs` (scratchpad).

Test categories are kept separate:
- **Resolver tests** (pure function, no UI): `test_theme.mjs` — 0 failures (§10).
- **Rendered colour probes** (localStorage set, page reloaded, no clicks): §10.
- **Real AccentPicker UI tests** (clicks on the actual swatches/buttons): this table.

| # | Check | Result | Evidence |
|---|---|---|---|
| UI-1 | Profile renders AccentPicker | PASS | No JS errors |
| UI-2 | 9 options + custom input | PASS | default, #b45309 (Classic Amber), #16a34a, #2563eb, #7c3aed, #e11d48, #0d9488, #ea580c, #db2777, 🎨 custom |
| UI-3 | Default on fresh profile | PASS | storage empty, `--ft-accent` #047857, no inline override |
| UI-4 | Click each of the 8 coloured presets | PASS | each stores its own hex, exactly one active swatch, resolved colour applied (e.g. #16a34a → #107836) |
| UI-5 | Classic Amber, light | PASS | stored #b45309, displayed #a94e08, white text |
| UI-6 | Theme toggle (real navbar button) with amber | PASS | dark, stored still #b45309, displayed #c8814a, text #091710 |
| UI-7 | Reload persistence | PASS | dark + amber active after reload |
| UI-8 | "Mặc định" | PASS | storage cleared, #10b981 (dark brand), default active |
| UI-9 | Pre-Phase-1 saved preset (#2563eb) | PASS | stored kept, blue swatch active, displayed #235ddd |
| UI-10 | Pre-Phase-1 saved custom colour (#123456) | PASS | stored kept, custom swatch active |
| UI-11 | Corrupted saved value | PASS | stored "not-a-color" kept, default active, brand colour |
| UI-12 | Custom colour input | PASS | stores raw #ff00aa, displays resolved #c70085 |

Local-only screenshots (not in the repo): `mock-accentpicker-{default-light,amber-light,amber-dark,default-dark}.png`
in the scratchpad folder `shots-accentui`. Not tested: keyboard operation of the picker, screen-reader output
(swatch `aria-label` is a hex code — pre-existing, Phase 5).

## 17. Remaining limitations after Phase 1 verification

- All data-view evidence uses MOCK data; no real-data screenshot exists (production in maintenance; no local DB
  credentials used by design).
- Not tested: login-only screens other than Profile/AccentPicker (Mini League, community, history, leaderboard
  visuals, admin panel), Today / Match detail / Team detail, keyboard focus walk, reduced-motion emulation,
  screen-reader behaviour, real touch devices, Safari/Firefox, zoom 200 %.
- `?post=` deep link BLOCKED by mock fidelity.
- Maintenance matrix ran against a mock that emulates the backend gate; the real Render backend was not used.
- F-29 (overflow 360/390 px) and F-33 (maintenance unblock data load) remain open by design.

## 18. Screenshot retention (Phase 1) — all images are MOCK data

Recommended **tracked** evidence (9 files, ≈ 0.84 MB) in `docs/ui/baseline/phase1-mock/`:

| File | Why |
|---|---|
| `mock-before-standings-light-1440.jpg` | Baseline light theme (amber era) |
| `mock-after-standings-light-1440.jpg` | New light theme, zones, league dots |
| `mock-after-standings-dark-1440.jpg` | New dark forest theme |
| `mock-before-accent-rose-light-1440.jpg` | F-05 before: rose accent recolours qualification zone |
| `mock-after-accent-rose-light-1440.jpg` | F-05 after: zones independent of accent |
| `mock-after-accent-violet-dark-1440.jpg` | F-06 resolver in dark theme |
| `mock-after-league-CL-dark-1440.jpg` | Dynamic league theme |
| `mock-after-predict-light-390.jpg` | F-29 mobile overflow evidence for Phase 4 |
| `mock-after-maintenance-dark-390.jpg` | Maintenance screen unchanged |

The other 26 files in that folder and every image in the scratchpad (`shots-before`, `shots-after`,
`shots-after-extra`, `shots-accentui`) stay local and untracked; none were deleted. The owner decides what to commit.

## 19. Hotfix F-33 verification (2026-12-08)

Verification types: **source** (diff review), **mock browser runtime** (headless Chrome + CDP against the local
MOCK backend; pre-hotfix build `dist-f33-before` = `b1a0a0a`, bundle `index-lmhVCASs.js`; final build
`index-D7v6fix2.js`), **automated** (backend unit tests). **No production verification** was performed.
Request traces separate **synthetic** 503s (fetch wrapper, never on the network) from **network** responses via an
inner/outer fetch hook inside the test browser only (no app code). Event-driven transitions use the app's existing
`ft-maintenance-changed` event (same path as the admin toggle); poll-driven transitions use the real 60 s poll.

### 19.1 Build and tests

| Command | Result |
|---|---|
| `cd frontend && npm run build` | exit 0; JS 417.02 → 417.09 kB (gzip 123.87 → 123.91); CSS hash unchanged (`index-Dh8DLSCF.css`, Phase 1 visuals untouched); three.js chunk warning pre-existing |
| `cd backend && mvn -q -B test` | exit 0; 163 run, 0 failures, 0 errors, 0 skipped (backend untouched; does not test the React lifecycle) |

### 19.2 M1–M11 (final build, poll-driven)

All PASS: M1, M2 (grace after 57.7 s, blocked 20.3 s later), M3, M4, M5 (57.7 s / 20.3 s), M6 (`?admin`, 5-tap), M7,
M8, **M9 (was FAIL)**, M10 guest + user (1 `/maintenance` call in 66 s), M11 (recovered after 51.6 s; content now
loads — trace B), `?token`, `?dm`. `?post=` BLOCKED (mock fidelity, unchanged).

### 19.3 F33 matrix (final build)

| ID | Scenario | Result | Evidence |
|---|---|---|---|
| F33-01 | Guest opens during maintenance | PASS | Maintenance screen; cold-load network identical to before (5 backend hits) |
| F33-02 | User opens during maintenance | PASS | Maintenance screen; backend hits 19 = before (3 runs each) |
| F33-03 | Admin signed in when maintenance begins | PASS | App + admin bar, no grace, no new requests, 20 rows kept |
| F33-04 | Admin logs in from maintenance screen (no prior session) | PASS | 0 synthetic, 1 standings, ticker, 20 rows |
| F33-05 | Admin logs in over an ordinary user session | PASS | Trace A + M8 |
| F33-06 | Admin data without switching tabs | PASS | Trace A: standings 200, 20 rows |
| F33-07 | Ticker after admin login | PASS | Trace A: `/matches/range` 200, ticker rendered |
| F33-08 | Invalid admin login | PASS | 401 "Bad credentials" in modal, still blocked, no data requests |
| F33-09 | Expired admin token | PASS | App clears token at load, maintenance screen |
| F33-09b | Stored `ft_role=ADMIN` with a USER token | PASS (server refuses data) | UI shell renders (client role is UI-only, pre-existing) but the backend gate returns 503 — no data shown |
| F33-10 | Admin logs out during maintenance | PASS | Maintenance screen; 0 requests (before: 2 leaked) |
| F33-11/12 | Guest / user wait on maintenance screen | PASS | Trace B, M3/M6, M10 |
| F33-13 | Data loads after maintenance ends, token unchanged | PASS | Trace B guest + user: 1 standings 200 |
| F33-14 | Ticker loads after maintenance ends | PASS | Trace B: `/matches/range` 200 |
| F33-15 | Obsolete error cleared | PASS | Trace B: error null after recovery |
| F33-16 | Maintenance active again after recovery | PASS | Grace shown, blocked after 20 s, 0 requests in 5 s after re-block |
| F33-17 | Maintenance changes with a standings request in flight | PASS | 1 standings request (no extra), blocked after grace, no app content after block. The "Loi 503" seen during grace came from the delayed mock evaluating its maintenance gate at response time — a genuine backend error, correctly displayed |
| F33-18 | Maintenance ends during an admin login | PASS | Final: app, 20 rows, no error; 2 standings (user unblock, then token change — expected) |
| F33-19/20 | `?admin`, 5-tap | PASS | M6 |
| F33-21 | `?token`, `?dm` | PASS | M matrix |
| F33-22 | League switch | PASS | `/standings/PD` |
| F33-23 | View switch | PASS | `/matches/PD/upcoming` |
| F33-24 | Season change | PASS | `/standings/PD?season=2025` |
| F33-25 | Normal startup request counts | PASS | guest 6, user 36, admin 36 — identical before/after |
| F33-26 | Blocked users don't request protected data | PASS | M10 guest + user |
| F33-27 | 60 s polling unchanged | PASS | Grace/recovery timings 51–58 s; interval code untouched |
| F33-28 | Real backend errors not hidden | PASS | Injected 500 on recovery → "Loi 500" shown |
| F33-29 | Repeated login/logout cycles | PASS | 3 cycles: exactly 1 standings per login, 20 rows, no error, ends blocked |
| — | Maintenance turns ON for a live user (transient) | PASS | 0 requests, data + ticker kept during grace (before: 2/10 synthetic calls, ticker lost) |

### 19.4 Limitations

MOCK backend only (gate emulated: non-admin data → 503 while on); real Render/Neon not exercised. Development-mode
StrictMode double effects not measured (production build only). `?post=` blocked. Keyboard/screen-reader paths not
part of this hotfix.
