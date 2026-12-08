# UI Audit — Stadium Data UI 2.0

**Status: COMPLETE (Phase 0, 2026-12-07)** · Baseline: `main` @ `9a27970` (Phase Setup docs on top of `42800c3`).
**Phase 1 update (2026-12-07, on `6c27adc`):** finding status and new findings are tracked in §22; the Phase 0 text
below is kept as the original audit record.
Audit method: source review of `frontend/` (+ backend DTOs for data availability), static CSS analysis script,
computed WCAG contrast ratios, production build, backend unit tests, and headless-Chrome baseline capture
(see §21 for evidence and limits).

Evidence labels used below:
- **[SRC]** verified by reading source (file:line given).
- **[MEASURED]** produced by a command/tool run in this phase (numbers are reproducible).
- **[VISUAL]** observed in a captured screenshot in `docs/ui/baseline/`.
- **[ESTIMATE]** reasoned concern, not measured — must be verified before acting.

---

## 1. Executive summary

The app is a mature, feature-rich React 18 SPA with a deliberate "pitch & floodlights" identity: green pitch
structure, amber accent, Oswald scoreboard numerals, pitch-marking backdrop and a horizontal ticker. The identity is
worth keeping; the problems are consistency, accessibility and a few structural couplings, not the concept.

Top findings:
1. **Maintenance/auth gate and header markup share `App.jsx`** (1,144 lines). Any header redesign edits the same
   file as the maintenance gate, `?admin` entry and auth modal → highest regression risk (F-01).
2. **Docs drift:** `CLAUDE.md` and the skill say the maintenance poll is 15 s; the code polls every **60 s**
   (`App.jsx:301`, the comment at `App.jsx:286` is also stale). Needs owner-approved doc correction (F-02).
3. **Keyboard access is missing on the main navigation paths:** 21 clickable `role="button"` elements (standings
   rows, fixture rows, ticker items, scorers team cells, etc.) are not focusable and have no key handlers (F-03).
4. **Semantic colors depend on the user accent:** the qualification-zone marker uses `--ft-accent`, so a user who
   picks "rose" sees qualification and relegation in near-identical reds (F-05).
5. **Contrast failures (computed):** Bootstrap `.text-secondary` (123 uses) is 3.45:1 on dark surfaces; several
   accent presets fail in one theme or the other because `applyAccent` uses the same hex for both themes (F-04, F-06).
6. **Mobile chrome is heavy:** sticky navbar measures 157 px at 360/390 px, and league + view tabs each wrap to two
   rows before any data appears (F-08).
7. **Performance:** the 26 px header ball loads the three.js chunk (592 kB min / 151 kB gzip) on every
   non-maintenance page load; `/matches/range` is polled by two independent hook instances (F-09, F-12).

Build: PASS. Backend tests: 163 run, 0 failures. No horizontal overflow in the shell at the six viewports.
Data views could not be visually captured because the public site is currently in maintenance mode and no local
backend was available (§12).

**Recommendation:** proceed to Phase 1 with a token-first, additive scope (§19 / roadmap), after the owner
answers the open decisions in §20.

---

## 2. Repository architecture [SRC]

- Monorepo: `backend/` (Spring Boot 3.3, Java 21 target, Maven, Dockerfile) and `frontend/` (React 18 + Vite 5,
  JavaScript, no TypeScript).
- Frontend entry: `index.html` (inline splash, Google Fonts) → `src/main.jsx` (`React.StrictMode`, `bootstrap.min.css`,
  `index.css`, service-worker registration) → `src/App.jsx` (all navigation state, maintenance gate, header).
- Frontend modules: 66 components in `src/components/`, hooks at `src/` root (`useLiveMatches`, `useForumUnread`,
  `useDmUnread`, `usePendingPredictions`, `usePresence`, `useSlidingIndicator`, `useThreeScene`, `useTilt`,
  `useStadiumSound`), `api.js` (fetch wrapper, session), `theme.js` (accent), `i18n.js` (VI/EN, 1,215 lines),
  `constants.js` (leagues, views, metrics, medals, reactions), `ui/toast.js`.
- PWA: `public/manifest.json`, `public/sw.js` (network-first cache for a whitelist of public API paths).
- Deploy: Vercel (frontend), Render (backend), Neon (Postgres).

## 3. Framework and dependencies [SRC][MEASURED]

| Item | Verified value |
|---|---|
| React / ReactDOM | ^18.3.1 |
| Vite / plugin-react | ^5.4.11 (resolved 5.4.21) / ^4.3.4 |
| Bootstrap | ^5.3.8 (CSS only; no Bootstrap JS imported) |
| three | ^0.185.1 (dynamic `import('three')` in `useThreeScene.js:43`) |
| Router | none — state-based navigation |
| Package manager | npm (`package-lock.json`) |
| Scripts | `dev`, `build`, `preview` — no lint, no test |
| Node used for audit | v24.15.0 |
| Backend tests | 23 test files, 155 `@Test` + 1 `@ParameterizedTest`; **163 executed** |

Phase Setup facts re-verified: all accurate except the README's "91 tests" (outdated; 163 run) and the 15 s
maintenance poll in `CLAUDE.md`/skill (actually 60 s).

## 4. Route inventory [SRC]

No URL routes. Entry points that change initial state:

| Entry | Effect | Source |
|---|---|---|
| `/` | Home: league `PL`, view `standings` | `App.jsx:52-53` |
| `?admin` | Opens auth modal on load (also on maintenance screen) | `App.jsx:104-111`, `609-625` |
| `?token=…` | Opens auth modal (password reset link) | `App.jsx:104-111`, `AuthPanel.jsx` mode `reset` |
| `?post=<id>` | Opens Forum focused on a post, then clears query | `App.jsx:519-532` |
| `?dm` | Opens Messages inbox, then clears query | `App.jsx:519-532` |
| `localStorage` | `ft_theme`, `ft_lang`, `ft_accent`, `ft_token` + session keys, `ft_ann_dismissed`, `ft_forum_seen` | `App.jsx`, `theme.js`, `api.js` |

Main-view state: `VIEWS` = `standings`, `upcoming`, `results`, `scorers`, `compare`, `predict` (`constants.js`).
Secondary "pages" are boolean flags resolved by one ternary chain, in priority order (`App.jsx:893-1108`):
public profile → team → match → favorites → admin → leaderboard → my predictions → messages → forum →
mini league → own profile → today → home views. `closeAllPages()` (`App.jsx:442`) resets them.

## 5. Page / screen inventory

Columns condensed per screen: **Entry · Source · Components · Styling · Data · Interaction · Roles · Responsive ·
Visual problems · Direction · Risk · Phase.** Styling is Bootstrap utilities + `ft-*` classes in `index.css`
unless noted.

### S01 Maintenance screen
- Entry: `blockedByMaintenance` (maintenance on, role ≠ ADMIN, grace over) replaces the whole app — `App.jsx:609-628`.
- Components: `MaintenanceScreen`, `Modal`+`AuthPanel` (when `showAuthForm`), `Toaster`, `ConfirmDialog`.
- Data: `/api/maintenance` (`enabled`, `message`). Interaction: 5 taps within 1.5 s on the 🛠️ icon opens login
  (`MaintenanceScreen.jsx:7-31`); `?admin` opens it on load.
- Roles: guest + ordinary user. Responsive: centered card — **[VISUAL]** OK at 360–1920 (prod, guest).
- Problems: decorative emoji as the only mark; message is admin free text (currently all-caps). Icon is `aria-hidden`
  and tap target is intentionally hidden — keep.
- Direction: branded stadium-lights screen, wordmark, pitch lines; keep the tap target element and its handler.
- Risk: **critical** — props/flow must not change (F-01). Phase 2 (styling only).

### S02 Maintenance grace banner / S03 admin maintenance bar / S04 announcement banner
- `App.jsx:634` (non-admin, 20 s countdown), `App.jsx:639` (admin while maintenance on), `App.jsx:644-656`
  (logged-in, latest `/api/announcements`, dismiss stored in `ft_ann_dismissed`, marquee animation).
- Problems: emoji prefixes (⚠️ 🛠️ 📢); announcement marquee is an infinite animation (paused on hover, off for
  reduced motion). Direction: one "system strip" component with severity variants. Phase 2. Risk: medium
  (grace logic must stay in App).

### S05 Header / top navigation
- `App.jsx:659-869`. Brand (`Football3D` 26 px + wordmark + subtitle), nav group (Today, Prediction leaderboard,
  Mini League, Community + unread badge), display group (VI/EN toggle, theme toggle), right side (`MatchReminders`,
  avatar menu or Login).
- Roles: guest (Login), user (avatar, DM dot, menu), admin (ADMIN tag, Admin item).
- Responsive: **[MEASURED]** navbar 51 px at ≥768 px, **157 px at 360/390 px** (wraps to 3 rows), sticky
  (`index.css:348`). Pointer-follow glow effect on desktop (`App.jsx:180-206`).
- Problems: emoji nav icons (from i18n labels); flag emoji renders as "VN"/"GB" letters on Windows **[VISUAL]**;
  theme toggle is emoji-only with `title` but no `aria-label`; nav buttons have no active/current state; user menu
  lacks `aria-expanded`/`aria-haspopup` and Esc handling; striped gradient + glow.
- Direction: compact broadcast bar — wordmark left, text nav with active underline, icon buttons (SVG) for theme and
  language, collapsible secondary row on mobile (no sidebar).
- Risk: high (same file as maintenance gate). Phase 2.

### S06 Live ticker
- `LiveTicker.jsx`, data `useTodayMatches()` → `/api/matches/range` (today, 120 s poll, hidden-tab aware).
- Shows league code, teams (short names), score or kickoff time, LIVE (blinking) / FT chip. Auto-scroll at 70 px/s;
  pauses on mouse hover only; reduced motion → static, horizontally scrollable.
- Returns `null` when no matches (off-season). Items are `role="button" tabIndex={-1}` (not keyboard reachable).
- Problems: no touch/keyboard pause (WCAG 2.2.2 risk) [ESTIMATE]; no live minute (data not available).
- Direction: broadcast strip with fixed-width score blocks, status chips, optional manual scroll mode on touch.
  Phase 2. Risk: medium.

### S07 Home — league tabs, view tabs, season selector, loading/error
- League tabs `App.jsx:979-991` (pill buttons, active = accent gradient), view tabs `App.jsx:994-1015`
  (segmented control with sliding indicator), season `<select>` for standings/scorers/compare (`App.jsx:1016-1032`),
  `SeasonBreak` card, `Loading` skeleton after 250 ms, slow-load note after 3.5 s (hard-coded Vietnamese,
  `App.jsx:1045-1047`), error alert (`App.jsx:1051-1055`).
- Problems: **[VISUAL]** both tab groups wrap to two rows on mobile; no `aria-pressed`/`aria-current` on tabs;
  error shows raw text ("Không tải được dữ liệu: Failed to fetch" / "Lỗi 503").
- Direction: league bar with per-league accent indicator (not full recolor); horizontally scrollable tab rows on
  mobile; friendly error/empty components. Phase 1 (tokens) + Phase 2 (tabs). Risk: medium.

### S08 Standings (`view=standings`)
- `StandingsTable.jsx`; data `StandingRow` (position, team, crest, P W D L GF GA GD Pts, form).
- Search (accent-insensitive), zone row classes from `LEAGUES[].zones` (only when every team has played),
  medals for unique top-3 positions, live marker from `useLiveTeamIds()`, CountUp on points, points bar
  (`--ft-pts-ratio`), FormDots column only if data present, legend + DataFreshness.
- Problems: rows are clickable `<tr role="button">` without keyboard access; `<th>` without `scope`; search has no
  label; legend dots use inline `var(--ft-accent)` and `#dc2626`; zone markers follow user accent (F-05).
- Direction: traditional broadcast table — fixed rank column with zone bar, sticky team column on mobile, tabular
  numerals, restrained hover, points emphasized. Phase 3. Risk: medium (zone/medal rules must stay).

### S09 Upcoming / S10 Results (`view=upcoming|results`)
- `MatchList.jsx`; data `MatchDto` (id, utcDate, status, matchday, stage, teams, crests, full-time score).
- Row: kickoff/matchday, home (right-aligned) · score badge or "vs" · away. Empty state alert with 📅.
- Problems: no date grouping; status not displayed (postponed/cancelled indistinguishable) [SRC]; rows not
  keyboard reachable.
- Direction: grouped by date with sticky date headers, scoreboard block, status chip. Phase 3.

### S11 Top scorers (`view=scorers`)
- `ScorersTable.jsx`; data `ScorerDto` (rank, playerId, name, nationality, team, crest, played, goals, assists).
- Problems: numbers not using `.ft-num` (no tabular numerals); medal emoji replaces rank number for top 3; team
  cell clickable without keyboard access; no player avatar slot.
- Direction: rank · avatar slot (initials) · player/nationality · club · goals (emphasized) · assists · played;
  optional relative goals bar vs leader (derived from real data). Phase 3.

### S12 Compare teams (`view=compare`)
- `CompareTeams.jsx` + `RadarChart` + `HeadToHead`; uses standings data (no extra request) + `/matches/head-to-head`.
- Two team selects (unlabelled), radar on 5 axes scaled to league best (`radarMetrics.js`), metrics table with
  winner bold green, H2H list.
- Direction: mirrored comparison bars per metric, keep radar, H2H as compact result rows. Phase 3.

### S13 Predictions (`view=predict`)
- `PredictionsView.jsx`; data `PredictableMatchDto`; POST `/predictions`, POST `/predictions/double`,
  GET `/predictions/double/current-week`. Guest sees "vs" and a login hint.
- Rules surfaced in UI: lock at kickoff (client check + server 409), x2 "double" once per week on an already
  predicted, week-eligible match; scoring text from i18n (3 exact / 1 outcome, ×2 when doubled —
  `PredictionScoringService.java:26,63`).
- Problems: number inputs unlabelled; errors not announced; x2/state communicated with emoji (⭐ 🔥 🔒);
  submit button green vs accent amber.
- Direction: match card with scoreboard input block (steppers), clear states: empty / saved / changed / locked /
  doubled. Phase 4. Risk: high — payloads and lock logic must not change.

### S14 Today (`showToday`)
- `TodayMatches.jsx` + `Pitch3D` (three.js) header; own `/matches/range` fetch; favorites highlighted.
- Direction: date-grouped list by competition; 3D pitch is optional decoration (owner decision). Phase 3.

### S15 Match detail (`selectedMatchId`)
- `MatchDetail.jsx` + `Pitch3D` + `FormDots` + `HeadToHead`; data `MatchDetailDto` (adds venue, half-time score,
  referees, competition + emblem).
- Direction: broadcast scoreboard header (HT/FT), info rows, H2H. No timeline/lineups (data not available). Phase 3.

### S16 Team detail (`selectedTeamId`)
- `TeamDetail.jsx` + `TeamMatches`; data `TeamDetailDto` (coach, founded, venue, colours, website, squad with
  position/nationality/age; `photoUrl` and `jerseyNumber` effectively null). Favorite toggle (logged in).
- Direction: team header with crest + club colours stripe (real data), squad grouped by position with initials
  avatars. Phase 3.

### S17 Prediction leaderboard (`showLeaderboard`) — public
- `LeaderboardView.jsx`; data `LeaderboardEntryDto` (rank, name, avatar, featured badge, points, predictions);
  medals, highlight of own row by name. Phase 4.

### S18 My prediction history (`showMyPredictions`) — user
- `MyPredictionsHistory.jsx` + `BarChart` (accuracy by league) + `PredictionPointsChart` + `Badges`. Phase 4.

### S19 Mini League (`showMiniLeague`) — login required (`MiniLeague.jsx:148`)
- Create/join (6-char code), list, room leaderboard (`LeagueLeaderboardEntry`), member picks per match
  (`RoomMatchPicks`), owner delete / member leave (`isOwner`), `RoomChat` (15 s poll). Phase 5. Risk: high
  (permissions).

### S20 Community / Forum (`showForum`, `?post=`) — read public, write logged-in
- `Forum.jsx` (687 lines) + `ReactionBar`, `ReactionsModal`, `Lightbox`, `GifPicker`, `MentionInput`,
  `BadgeFlair`; Cloudinary uploads, Giphy. 20 s poll while open. Phase 5.

### S21 Messages / DM (`showMessages`, `?dm`) — user
- `Messages.jsx` (10 s poll) + `DmChat.jsx` (8 s poll). Phase 5.

### S22 Own profile / settings (`showProfile` or clicking own name) — user
- `Profile.jsx` with `AvatarUpload`, `CoverUpload`, `DisplayName`, `ChangePassword`, `NotificationToggle`
  (Web Push), `OnlineStatusToggle`, **`AccentPicker`**, `FriendsList`, `ProfileStats`, `StreakCard`, `Badges`,
  `PredictionPointsChart`, favorites. There is no separate Settings page — settings live here. Phase 5
  (AccentPicker behavior in Phase 1).

### S23 Public profile (`selectedUserId`) / S24 Favorites list (`showFavorites`)
- `PublicProfile.jsx` (cover, stats, streak, points chart, message button); `FavoritesList.jsx`. Phase 5 / 3.

### S25 Administration (`showAdmin`) — ADMIN only
- `AdminUsers.jsx` tabs `overview | users | moderation | comms` + `AdminPanel.jsx` sections (stats, reported posts,
  broadcasts, **maintenance toggle** which dispatches `ft-maintenance-changed`, `AdminPanel.jsx:58-70`).
- Risk: critical for maintenance; restyle only. Phase 2 (shared components) / Phase 5 (layout).

### S26 Authentication modal
- `Modal` + `AuthPanel.jsx` (modes login / register / forgot / reset) + `GoogleLoginButton`. Opened by Login,
  `?admin`, `?token`, session-expired alert (`App.jsx:877-891`), maintenance 5-tap.
- **[VISUAL]** OK at 390 and 1440 (`baseline/local-admin-login-light-*.jpg`). Inputs have labels.
  Submit is green `btn-success` while app primary is amber. Phase 2. Risk: high (auth flow).

### S27 Notifications
- `MatchReminders.jsx` (bell in navbar; logged-in only; 45 s / 180 s polls), `NotificationToggle` (Web Push),
  announcements banner (S04), toasts. Phase 2 / 5.

### S28 Global overlays and states
- `Toaster` (+`ui/toast.js`), `ConfirmDialog`, `ScrollTopButton`, `PullToRefresh`, `StatueDrawer` (floating trophy
  button → `Modal` → `Statue3D`, lazy three.js + 8 MB model). Loading: `index.html` splash, `Loading` skeleton,
  slow-load note. Errors: Bootstrap `alert-danger` with raw messages. Empty: per-component `alert-secondary`
  (often with an emoji).

## 6. Layout inventory [SRC][VISUAL]

- Fixed decorative layers: `body::before` aurora (32 s infinite), `PitchBackdrop` (mow stripes + pitch lines;
  lines hidden < 1200 px).
- Stack: system strips → sticky navbar → ticker → `.container` **max-width 960 px (inline style, `App.jsx:665,876`)**
  → content → footer. At 1440/1920 the content stays 960 px and pitch markings fill the sides (by design,
  `PitchBackdrop.jsx` comment).
- Floating: scroll-to-top, statue trophy button (bottom right), toasts.

## 7. Component inventory

| Component | Props | State / deps | Used by | Class | Notes |
|---|---|---|---|---|---|
| `Modal` | onClose, label, size, children | Esc, scroll lock | App (auth), StatueDrawer | Structural | No focus trap / initial focus / focus return |
| `ConfirmDialog` | module API `confirmDialog()` | Esc | App + 5 comps | Structural | No initial focus in confirm mode, no `aria-labelledby`, hard-coded VI defaults |
| `ReactionsModal`, `CoverAddDialog`, `GifPicker`, `Lightbox` | various | own overlays | Forum, uploads | **Consolidate** | 6 overlay implementations in total; `ReactionsModal` lacks `role="dialog"` and Esc |
| `Toaster` + `ui/toast.js` | — | pub/sub | App | Styling | `role="status"`, click to dismiss — good base |
| `Avatar` | name, src, size, presence | broken-image fallback | 12 comps | Styling | Initials colour `hsl(h,45%,42%)` fails 4.5:1 for 166/360 hues [MEASURED] |
| `FormDots` | form | parses W/D/L | Standings, MatchDetail | Styling | Letters inside dots (good); D (light) 3.29:1, W (dark) 3.25:1 [MEASURED] |
| `Loading` | rows | — | 12 comps | Structural | One generic skeleton; no table/list-shaped variants |
| `AccentPicker` | — | `ft_accent` | Profile | **Behavior protected** | 8 presets (default + 7) + custom colour input; swatch `aria-label` is a hex code |
| `LiveTicker` | onSelectMatch | `useTodayMatches` | App | Structural | Not keyboard reachable; hover-only pause |
| `StandingsTable` | rows, zones, onSelectTeam, fetchedAt | search, live ids | App | Styling + a11y | Business rules (zones/medals/rank) untouched |
| `MatchList` | matches, showScore, onSelectMatch | — | App | Structural | No grouping/status |
| `ScorersTable` | scorers, onSelectTeam | — | App | Styling | Add `.ft-num`, avatar slot |
| `CompareTeams` / `RadarChart` / `HeadToHead` | rows… | radarMetrics | App, MatchDetail | Styling | Radar colours independent of accent (good) |
| `PredictionsView` | matches, token, onRefresh, onSelectMatch | drafts, x2 | App | **Behavior protected** | Restyle only; payloads/locks fixed |
| `LeaderboardView`, `MiniLeague`, `RoomChat` | … | polls | App | **Behavior protected** | Permissions untouched |
| `MaintenanceScreen` | message, onLogin | tap counter | App | **Behavior protected** | Restyle only |
| `AdminPanel` / `AdminUsers` | token, section | maintenance toggle | App | **Behavior protected** | Restyle only |
| `Football3D`, `Pitch3D`, `Statue3D` | size/height | three.js | header, Today, Match, drawer | Owner decision | See F-09 |
| `BarChart`, `PointsAreaChart`, `PredictionPointsChart` | data | — | history/profile | Styling | Use theme tokens |
| `BadgeFlair`, `Badges`, `StreakCard` | code/badges | — | community/profile | Styling | Map to reward (amber) tokens |
| Buttons / tabs / inputs / dropdowns | Bootstrap `.btn`, `.form-control`, `.form-select`; custom `ft-nav-btn`, `ft-view-tabs`, `ft-league-tabs`, `ft-user-menu` | — | everywhere | Styling | 20 `.btn` restyles in CSS; no shared Tab/IconButton component |

## 8. Existing theme system [SRC][MEASURED]

Lifecycle:
1. `index.html` paints an inline splash (`#0F3D26`) inside `#root`; no theme attribute yet.
2. `App` reads `localStorage.ft_theme || 'light'` (`App.jsx:114-116`).
3. `useEffect` sets `<html data-bs-theme>`, saves `ft_theme`, re-applies the saved accent (`App.jsx:135-140`).
   Because this runs after the first commit, dark-mode users can get a frame of light theme
   **[ESTIMATE — not visually measured]**. Persistence itself works **[MEASURED: CDP run set `ft_theme=dark`, reload
   rendered dark — `baseline/local-home-dark-*.jpg`]**.
4. Tokens: 30 `--ft-*` + 16 `--bs-*` custom properties in `:root` (light) and `[data-bs-theme='dark']`;
   `--bs-focus-ring-color` set in a second `:root` block (`index.css:333`). 11 dark-specific selectors elsewhere.
5. Accent: `theme.js` `applyAccent(hex)` writes `--ft-accent`, `-strong` (16 % darker), `-bright` (22 % lighter),
   `-soft` (14 % alpha), `--ft-on-accent` (`#17130a` if perceived luminance > 0.62, else white) as **inline styles on
   `<html>`**, overriding both themes with the **same values**. "Default" removes them.
   `--bs-primary` / `--bs-link-color` are **not** updated → Bootstrap primary buttons and links stay amber when the
   user picks another accent [SRC].
6. League colours: none exist today (`LEAGUES` has code, name, zones only).
7. Fixed non-accent colours: radar pair (Okabe-Ito amber/blue), form dots, relegation red `#dc2626`, live red.

Accent usage: 83 `var(--ft-accent*)` references in `index.css`, including semantic ones (qualification zone,
`index.css:1745, 1816-1819`) and the standings legend dot (`StandingsTable.jsx:204`).

### 8.1 Accent preset matrix [MEASURED — `contrast.mjs`, WCAG 2.x formula]

| Preset | Hex | Auto text on accent | Text on accent | Accent as text on #fff | Accent as text on dark surface #14241c |
|---|---|---|---|---|---|
| Default (light) | `#b45309` | white* | 5.02 ✔ | 5.02 ✔ | — |
| Default (dark) | `#f0a93a` | `#17130a` | 9.21 ✔ | — | 8.04 ✔ |
| green | `#16a34a` | white | **3.30 ✘** | **3.30 ✘** | 4.91 ✔ |
| blue | `#2563eb` | white | 5.17 ✔ | 5.17 ✔ | **3.13 ✘** |
| violet | `#7c3aed` | white | 5.70 ✔ | 5.70 ✔ | **2.84 ✘** |
| rose | `#e11d48` | white | 4.70 ✔ | 4.70 ✔ | **3.44 ✘** |
| teal | `#0d9488` | white | **3.74 ✘** | **3.74 ✘** | **4.32 ✘** |
| orange | `#ea580c` | white | **3.56 ✘** | **3.56 ✘** | 4.54 ✔ |
| pink | `#db2777` | white | 4.60 ✔ | 4.60 ✔ | **3.52 ✘** |

\* In the default light theme the CSS `--ft-on-accent` is `#17130a` (3.69:1 on `#b45309`); the league active tab uses
`#fff` instead (5.02:1). ✘ = below 4.5:1 for normal text. No preset passes everywhere in both themes; the custom
colour input can produce any value.

## 9. CSS architecture [MEASURED — `css_audit.mjs` on `src/index.css`]

| Metric | Value |
|---|---|
| Lines / comment share | 4,780 / ~27 % (well documented, Vietnamese no-diacritics comments) |
| Rule blocks / `ft-*` classes | 610 / 370 |
| Custom properties defined | 46 (30 `--ft-*`, 16 `--bs-*`) |
| `var(--…)` uses | 438 |
| Hex literals | 143 (70 unique); `rgba()/rgb()` literals 123 |
| `!important` | 8 (low — mostly reduced-motion overrides) |
| `#id` selectors | 0; selectors with ≥ 4 compound parts: 7 |
| Selectors declared in > 1 block | 23 (e.g. `.ft-navbar-row` L393/L772, `.ft-user-avatar` L659/L4342, `.btn` L291/L3046, `:root` L12/L333) |
| `border-radius` values | 17 distinct (50 %×28, 999px×22, 8px×13, 10px×9, 6px×9, 16px×8, 12px×8, var×6, 14px×4 …) |
| `font-size` values | 39 distinct (0.62–2.6 rem + 3 `clamp()`) |
| `box-shadow` | 46 declarations, 25 unique; shadow tokens exist but are under-used |
| `transition` | 32 declarations, 28 unique; durations 0.12–0.45 s plus long loops |
| `@keyframes` / infinite animations | 24 / 12 (aurora 32 s, ticker, LIVE blink ×2, spinners ×2, FUT shine, skeleton shimmer, GIF shimmer, announcement marquee, grace pulse, live pulse) |
| `backdrop-filter` / blur-drop-shadow filters | 10 / 12 |
| Gradients | 25 |
| z-index values | 20 distinct (−1 … 1100) |
| `font-variant-numeric: tabular-nums` | 1 rule (`.ft-num`), applied in 42 JSX places |
| `:focus-visible` rules / `outline: none|0` | 10 / 4 |
| Media queries | 6 reduced-motion, 4×`max 575.98`, 2×`max 767.98`, 1×`max 1199.98`, `min 576/768/992`, hover/pointer queries |
| Undefined variables (used with fallback) | `--ft-surface-2`, `--ft-text-muted` (fallback `#888`, 3.54:1 on white) |
| Inline `style={{}}` in JSX | 127 (MatchReminders 30, Forum 8, MiniLeague 7, CompareTeams 6, App 6) |
| Hex colours in JSX | 13 (AccentPicker presets, 3D scenes, `StandingsTable` legend `#dc2626`) |

Runtime variables written from JS (not "unused"): `--ft-navbar-h`, `--ft-glow-x/y`, `--ft-rx/ry`, `--ft-ind-*`,
`--ft-ticker-*`, `--ft-pts-ratio`, `--ft-radar-color`, `--rx/--ry/--mx/--my` (tilt).

Reduced motion: a global catch-all (`index.css:2547`) shortens all animations/transitions; 5 targeted blocks
disable decorative loops; JS motion checks `prefers-reduced-motion` in `useThreeScene`, `useTilt`, `CountUp`,
navbar glow. Good coverage.

No CSS was classified as unused: class names are built dynamically (`ft-pos-top`, `ft-form-${r}`,
`ft-toast-${type}`, `ft-modal-${size}`, …), so a removal pass needs runtime coverage, not grep.

### 9.1 CSS modernization plan (behavior-preserving)

1. **Keep one global stylesheet for now.** Vite bundles it into one CSS file (300.8 kB incl. Bootstrap, 44.4 kB gzip);
   splitting is not needed for performance.
2. **Add a token section at the top** (theme base, brand, accent, league, reward, semantic, radius, spacing,
   type scale, motion) — additive, then migrate consumers in small batches.
3. **Re-point semantic consumers first** (zones, form, live, danger) to semantic tokens with today's values →
   zero visual change, removes accent coupling.
4. **Then retune values** (palette, radii, type scale) in the token section only.
5. **Merge duplicate selector blocks** only when touching that component (avoid cascade-order surprises).
6. Later (Phase 6, optional): split into `styles/tokens.css`, `styles/base.css`, `styles/components/*.css` imported
   from `index.css` in the same order — a pure move, verified by screenshot diff.

## 10. Design inconsistencies [SRC][VISUAL]

- Primary action colour: amber accent for tabs/links vs green `btn-success` for login/submit/confirm.
- Radii from 2 px to 999 px pills; league tabs are pills, view tabs 9–12 px, cards 12 px.
- Numbers: Oswald + tabular in standings/fixtures, plain body font in scorers/leaderboard.
- Icons: emoji (≈194 pictographs across components, App and i18n strings) instead of a consistent icon set.
- Six separate overlay/dialog implementations.
- Errors: raw technical text; empty states vary (alert colours, emoji, wording).
- Bootstrap primary/link colour not following the user accent while custom components do.

## 11. Responsive findings [MEASURED][VISUAL]

Measured with headless Chrome (CDP device metrics, DPR 1) on the local build (no backend → shell + error state) and
the public site (maintenance screen), light + dark, at 360/390/768/1024/1440/1920:

| Check | Result |
|---|---|
| Horizontal page overflow | none at any width (both sources, both themes) |
| Navbar height | 157 px at 360/390; 51 px at ≥ 768 |
| League tabs | wrap to 2 rows at 390 |
| View tabs | wrap to 2 rows at 390 |
| Content width ≥ 1440 | fixed 960 px |
| Elements < 24 px (shell) | 0 on home; 2 with auth modal open (password-reveal and close buttons) |

Data views (tables at 360 px, sticky team column, prediction rows) could **not** be measured — see §12/§21.

## 12. Accessibility findings

Measured / source-verified:
- **Keyboard:** 21 `role="button"` elements without `tabIndex`/key handlers (list: `CompareTeams:113,120`,
  `FavoritesList:24`, `Forum:378,435,549`, `LiveTicker:91` (tabIndex −1), `MatchList:23`, `Messages:123,156`,
  `MiniLeague:168`, `PredictionsView:151,170`, `Profile:201,221`, `ScorersTable:42`, `SeasonBreak:138`,
  `StandingsTable:144`, `TeamMatches:53`, `TodayMatches:151,193`). [SRC]
- **Contrast** [MEASURED]: see §8.1 and: `.text-secondary` (Bootstrap utility, fixed `#6c757d`, 123 JSX uses)
  3.45:1 on dark surface, 3.99:1 on dark body, 3.25:1 on light body `#c8ddbd`; `--ft-text-muted` fallback 3.54:1;
  Avatar initials min 2.94:1; FormDots D-light 3.29:1, W-dark 3.25:1. Passing: ink on surfaces (15.9 / 15.0),
  accent default as text (5.02 light / 8.04 dark), links on body (4.91).
- **Forms:** unlabelled — standings search, compare selects, prediction score inputs, Mini League inputs,
  ConfirmDialog textarea, GIF search, admin inputs (placeholder only). Auth/password forms are labelled. [SRC]
- **Tables:** no `scope` on `<th>`, no `<caption>`. [SRC]
- **Dialogs:** no focus trap / initial focus / focus return in any overlay; `ReactionsModal` lacks dialog role. [SRC]
- **Live regions:** toasts are polite live region (good); prediction/inline errors are not announced. [SRC]
- **Motion:** reduced-motion well covered (§9); ticker and announcement marquee lack a non-hover pause. [SRC]
- **Language/icons:** `<html lang="vi">` static even when EN is selected [SRC]; emoji-only theme toggle. [SRC]
- **Focus visibility:** 10 `:focus-visible` rules exist; not audited per component at runtime. [ESTIMATE]

Not tested: screen-reader output, zoom 200 %/400 % reflow, touch target sizes on data views.

## 13. Performance findings

- [MEASURED] Production build: `index.js` 415.8 kB (123.3 kB gzip), `three.module` 592.4 kB (151.2 kB gzip,
  Vite >500 kB warning), CSS 300.8 kB (44.4 kB gzip), GLTF/Orbit/meshopt chunks lazy.
- [SRC] `Football3D` in the header triggers `import('three')` on every non-maintenance load (skipped on Save-Data,
  2G, deviceMemory < 4). Render loop pauses when hidden/off-screen/reduced motion (`useThreeScene.js`). `Pitch3D`
  also loads it on Today and Match detail.
- [SRC] Polling inventory: `/maintenance` 60 s; `/matches/range` 120 s (**two independent instances**: ticker and
  standings live markers); `/forum/unread` 180 s + on visibility change (also for guests); `/announcements` 180 s
  (user); `/presence/ping` 60 s (user); `useDmUnread` 90 s; `MatchReminders` 45 s + 180 s; `usePresence` 60 s;
  open-page polls: Forum 20 s, Messages 10 s, DmChat 8 s, RoomChat 15 s (**no hidden-tab check**). All others skip
  hidden tabs.
- [MEASURED] On the public site (maintenance, guest), each cold load issued `/maintenance` plus a one-time burst of
  `/standings/PL`, `/forum/unread` and two `/matches/range` that returned real 503s before the maintenance state was
  known; no further data requests were observed afterwards within each 10–40 s observation window. The double
  `/matches/range` per load is not explained by the ticker alone (cause not isolated; possibly service-worker
  network-first duplication in CDP accounting) — verify in Phase 6.
- [SRC] Expensive render work: low (lists ≤ 20–40 rows). `body::before` aurora is a fixed full-viewport animated
  layer (GPU transform) [ESTIMATE: minor cost on low-end mobile].
- [SRC] Images: crests `loading="lazy"` with width/height (no CLS); avatar lazy with fallback.

## 14. API and data availability [SRC — backend DTOs]

| Visual feature | Data source | Classification |
|---|---|---|
| Standings table (P W D L GF GA GD Pts) | `StandingRow` | SUPPORTED BY EXISTING DATA |
| Form indicators (last 5) | `StandingRow.form` (may be empty early season / per provider) | PARTIALLY SUPPORTED (already hidden when absent) |
| Qualification/relegation zones | `LEAGUES[].zones` (frontend constants) | SUPPORTED |
| Fixtures/results rows, status | `MatchDto` (status, matchday, stage, FT score) | SUPPORTED |
| Live minute / clock | — (status only: LIVE/IN_PLAY/PAUSED) | NOT AVAILABLE |
| Half-time score, venue, referees | `MatchDetailDto` | SUPPORTED (match detail only) |
| Match events timeline (goals, cards, subs) | — | REQUIRES ADDITIONAL DATA (backend + provider tier unverified) |
| Lineups / tactical pitch graphic | — | REQUIRES ADDITIONAL DATA |
| Team crests | crest URLs in all match/standing DTOs | SUPPORTED |
| League logos | `competitionEmblem` only in `MatchDetailDto` | PARTIALLY SUPPORTED (and trademark caution) |
| Team comparison bars | standings fields (`COMPARE_METRICS`) | SUPPORTED |
| Radar chart | 5 axes from standings (`radarMetrics.js`) | SUPPORTED (already implemented) |
| Head-to-head | `/matches/head-to-head` (match list) | SUPPORTED |
| Top scorers: goals, assists, played, nationality | `ScorerDto` | SUPPORTED (penalties not exposed) |
| Goal "progression" over time | — | NOT AVAILABLE (relative bar vs leader is SUPPORTED) |
| Player identifiers | `ScorerDto.playerId`, squad `PlayerDto.id` (football-data ids) | SUPPORTED |
| Player photos | `PlayerDto.photoUrl` only via inactive API-Football | NOT AVAILABLE |
| Shirt numbers | `PlayerDto.jerseyNumber` (null from source) | NOT AVAILABLE |
| Prediction state, x2, history points | `PredictableMatchDto`, `PredictionHistoryDto` | SUPPORTED |
| Prediction probability bars / odds | — | NOT AVAILABLE (must not be invented) |
| Pick distribution | `RoomMatchPicks` (Mini League members only) | PARTIALLY SUPPORTED (room scope only) |
| Leaderboards | `LeaderboardEntryDto`, `LeagueLeaderboardEntry` (incl. exact scores) | SUPPORTED |

## 15. Player image limitations

- No photos: football-data.org has none; `TeamService.withPhotos` (API-Football name/surname match) is inactive.
- Identity fields available for a future mapping: football-data `playerId`, name, nationality, team id/name;
  squad adds position and age. No date of birth or Wikidata id in DTOs.
- `Avatar.jsx` already provides: fixed size, lazy image, broken-image fallback to initials, presence dot. Gaps: no
  loading placeholder, initials contrast (§12), no neutral silhouette option.
- Proposed (Phase 2/3, no data change): `PlayerAvatar` = `Avatar` variant with square/rounded-4 frame, initials or
  neutral SVG silhouette, optional club-crest corner badge; same box with or without image. Phase 7 owns real images.

## 16. Business logic dependencies (do not change in UI phases)

`endpointFor` and all fetch payloads; standings rank/medal/zone rules (`StandingsTable.jsx` helpers); radar
normalization; prediction validation, lock-at-kickoff, 409 handling, x2 rules and error mapping; leaderboard
ranking; Mini League owner/member actions; forum/DM moderation and rate-limit messages; auth flows (login,
register, Google, forgot/reset, token renewal on password change); favorites; presence; push.

## 17. Maintenance mode protection — verified behavior

| Behavior | Location | Verified |
|---|---|---|
| Poll `/maintenance` every **60 s** when tab visible (`cache: 'no-store'`) | `App.jsx:294-307` | SRC (stale "15s" comment corrected in Phase 1, comment-only) |
| Immediate update on admin toggle via `ft-maintenance-changed` | `App.jsx:303-304`, `AdminPanel.jsx:70` | SRC |
| Grace countdown 20 s only if the app was seen live (`sawAppLive`) and role ≠ ADMIN | `App.jsx:314-327` | SRC |
| `blockedByMaintenance` = enabled ∧ role ≠ ADMIN ∧ not in grace | `App.jsx:329-330` | SRC |
| Blocked → whole app replaced by `MaintenanceScreen` (not an overlay) | `App.jsx:609-628` | SRC + VISUAL (prod guest) |
| `setMaintenanceBlocked()` feeds the fetch wrapper | `App.jsx:334`, `api.js:6-9` | SRC |
| Wrapper: for `API_BASE` URLs while blocked, everything except `/maintenance` and `/auth/` gets a synthetic 503 `{"maintenance":true}` without network | `api.js:23-31` | SRC |
| Wrapper: attaches `Authorization: Bearer <ft_token>` to every `API_BASE` request lacking it; other hosts untouched | `api.js:33-41` | SRC |
| Admin login on maintenance screen even with a normal user signed in (modal not gated on `userEmail`) | `App.jsx:616-625` | SRC |
| Hidden entry: 5 taps / 1.5 s on icon | `MaintenanceScreen.jsx:7-31` | SRC |
| `?admin` opens auth modal at load (both branches) | `App.jsx:104-111` | SRC; VISUAL (non-maintenance local) |
| Admin while maintenance: full app + admin bar | `App.jsx:639-641` | SRC |
| Cold-load burst before status known (1 per load, not repeated) | — | MEASURED (prod guest) |

### 17.1 Regression matrix (to execute in Phase 2/8 on a non-production backend)

| # | Role | Maintenance state | Expected |
|---|---|---|---|
| M1 | Guest | inactive | Full app; no admin bar; polls as §13 |
| M2 | Guest | countdown (was live when enabled) | Grace strip counts 20 → 0, then maintenance screen |
| M3 | Guest | active (opened while active) | Maintenance screen immediately; only `/maintenance` hits network after the initial burst |
| M4 | Ordinary user | inactive | Full app with user features |
| M5 | Ordinary user | countdown | Grace strip then maintenance screen; user session kept |
| M6 | Ordinary user | active | Maintenance screen; 5-tap or `?admin` opens login; can sign in as admin over the user session |
| M7 | Administrator | active | Full app + admin bar; data requests carry token and succeed |
| M8 | Admin login during maintenance (from M3/M6) | active | After login as ADMIN, app renders immediately; non-admin login stays blocked |
| M9 | Admin API access during maintenance | active | Public endpoints (standings, matches…) return 200 for admin thanks to token injection |
| M10 | Background requests while blocked | active | No network calls except `/maintenance` (60 s) and `/auth/*`; no repeated 503 in console |
| M11 | Admin toggles off | active → inactive | Blocked clients recover on next 60 s poll; admin sees change at once |

## 18. Regression risks

| Risk | Where | Mitigation |
|---|---|---|
| Breaking maintenance/auth gate while editing header | `App.jsx` | Markup/class edits only; diff review of lines 104-111, 285-334, 609-641, 1125-1133 every phase |
| Global token change shifts semantic colours | `index.css` (83 accent uses) | Re-point semantics first (§9.1) |
| Accent picker regressions | `theme.js`, `AccentPicker.jsx` | Keep storage key/format, keep 5 variable names, keep presets |
| Sticky header offsets | `--ft-navbar-h` | Keep ResizeObserver contract |
| Ticker layout shift | `LiveTicker` measuring | Keep measuring logic; fixed score widths |
| Prediction behavior | `PredictionsView` | No changes to submit/x2 handlers; restyle only |
| Off-season/empty data hides states | all data views | Test with seasons that have data; never fake data |

## 19. Prioritized findings

Verified issues (deduplicated). Status: VERIFIED = SRC/MEASURED/VISUAL evidence; ESTIMATE = needs confirmation.

| ID | P | Screen / component | File:line | Evidence | Impact | Proposed solution | Regression risk | Phase | Status |
|---|---|---|---|---|---|---|---|---|---|
| F-01 | P0 | Header + maintenance gate | `App.jsx:104-111, 285-334, 609-669` | SRC | Header redesign edits the maintenance/auth file | Edit markup/classes only; optional presentational `AppHeader` extraction receiving existing handlers (no state moved) after approval | High | 2 | VERIFIED |
| F-02 | P1 | Docs (CLAUDE.md, skill, App comment) | `App.jsx:286, 301` | SRC | Docs say 15 s; code 60 s → future "fix" could 4× Render traffic | Owner-approved correction of CLAUDE.md + skill to 60 s (code unchanged) | Low | now | VERIFIED |
| F-03 | P1 | Clickable rows/cells (21) | see §12 | SRC | Keyboard users cannot open team/match details | Use `<button>`/links inside cells or add `tabIndex=0` + Enter/Space handlers | Medium | 2–3 | VERIFIED |
| F-04 | P1 | Secondary text (123 uses) | Bootstrap `.text-secondary` | MEASURED 3.45/3.99/3.25 | Low-contrast meta text in dark and on light page bg | Theme-aware `--bs-secondary-rgb` / project muted token | Low | 1 | VERIFIED |
| F-05 | P1 | Standings zones / legend | `index.css:1745,1816-1819`; `StandingsTable.jsx:204,208` | SRC | Zone meaning changes with user accent (rose ≈ relegation) | Semantic `--ft-zone-qualify` / `--ft-zone-relegate` tokens | Low | 1 | VERIFIED |
| F-06 | P1 | Accent presets | `theme.js:40-55` | MEASURED §8.1 | 6 of 7 presets fail contrast in at least one theme | Theme-aware derivation (text-safe accent per theme) keeping stored `ft_accent` | Medium | 1 | VERIFIED |
| F-07 | P1 | Dialogs (6 implementations) | `Modal`, `ConfirmDialog`, `ReactionsModal`, `CoverAddDialog`, `GifPicker`, `Lightbox` | SRC | No focus management; inconsistent Esc/role | One dialog primitive (focus trap, initial focus, return focus); migrate | Medium | 2 | VERIFIED |
| F-08 | P1 | Mobile chrome | `index.css:348`; `App.jsx:659-1033` | MEASURED 157 px; VISUAL | Data starts far below the fold on phones | Compact mobile navbar (non-sticky secondary row), scrollable tab rows | High (App.jsx) | 2 | VERIFIED |
| F-09 | P2 | Header 3D ball | `App.jsx:675`, `useThreeScene.js:43` | MEASURED chunk 151 kB gzip | Extra JS + WebGL on every load for a 26 px logo | Owner decision: SVG ball in header, keep 3D for Today/Match/statue | Low | 1 or 6 | VERIFIED |
| F-10 | P2 | Form controls | §12 list | SRC | Screen-reader users miss purpose of inputs | Visually-hidden labels / `aria-label` | Low | 2–4 | VERIFIED |
| F-11 | P2 | Ticker motion | `LiveTicker.jsx`, `index.css:879-889` | SRC | No pause on touch/keyboard | Pause control / manual scroll mode | Low | 2 | VERIFIED |
| F-12 | P2 | Duplicate `/matches/range` polling | `useLiveMatches.js:27-48` (×2 instances) | SRC; MEASURED 2 req/load | Double requests to Render/Neon | Share one subscription (frontend-only, needs approval — request behavior) | Medium | 6 | VERIFIED |
| F-13 | P2 | Bootstrap primary/link vs user accent | `index.css:98-103`, `theme.js` | SRC | Links/btn-primary stay amber after accent change | Map `--bs-primary`/link to accent tokens | Low | 1 | VERIFIED |
| F-14 | P2 | Avatar initials | `Avatar.jsx:41-44` | MEASURED min 2.94 | Some names unreadable | Clamp lightness/saturation for ≥ 4.5:1 | Low | 2 | VERIFIED |
| F-15 | P2 | FormDots colours | `index.css:1782-1801` | MEASURED 3.29 / 3.25 | Small letters below AA | Retune semantic tokens | Low | 1 | VERIFIED |
| F-16 | P2 | Raw error messages | `App.jsx:239, 1051-1055` | SRC; VISUAL | "Failed to fetch"/"Lỗi 503" shown to users | Error state component with friendly copy + retry | Low | 2 | VERIFIED |
| F-17 | P2 | Emoji iconography | i18n nav labels, App, 96 in components | SRC; VISUAL (flag → "VN") | Generic look; broken flags on Windows | Small inline SVG icon set (no dependency) | Low | 2 | VERIFIED |
| F-18 | P2 | Primary action colour split | `AuthPanel`, `PredictionsView`, `ConfirmDialog` (btn-success) vs accent | SRC; VISUAL | Inconsistent CTA colour | Single primary button token (emerald) | Low | 1–2 | VERIFIED |
| F-19 | P2 | Token sprawl | `index.css` (§9) | MEASURED | 17 radii, 39 font sizes, 25 shadows | Radius/type/shadow tokens | Medium (global) | 1 | VERIFIED |
| F-20 | P2 | Theme pre-paint | `App.jsx:135-140`, `index.html` | SRC | Possible light flash for dark users | Tiny inline pre-paint script (verify with Vite build) | Low | 1 | ESTIMATE |
| F-21 | P2 | Tables semantics | `StandingsTable`, `ScorersTable`, `CompareTeams` | SRC | Weak SR navigation | `scope`, `<caption class="visually-hidden">` | Low | 3 | VERIFIED |
| F-22 | P2 | Glass/glow/gradient effects | 10 backdrop-filter, navbar glow, 25 gradients, aurora | MEASURED | Conflicts with anti-AI rules; noise behind data | Reduce to pitch identity + flat surfaces | Medium | 1–2 | VERIFIED |
| F-23 | P3 | Undefined vars | `index.css:2869-2890` | MEASURED | Fallback colours (3.54:1) | Define tokens | Low | 1 | VERIFIED |
| F-24 | P3 | Hard-coded VI strings | `App.jsx:1045-1047`, `ConfirmDialog.jsx:85,92` | SRC | English UI shows Vietnamese | Move to i18n | Low | 2 | VERIFIED |
| F-25 | P3 | `<html lang>` static | `index.html:2` | SRC | EN content announced as VI | Set `lang` with language toggle (UI-only) | Low | 2 | VERIFIED |
| F-26 | P3 | RoomChat poll ignores hidden tab | `RoomChat.jsx:41` | SRC | Background requests | Hidden-tab guard (needs approval) | Low | 6 | VERIFIED |
| F-27 | P3 | README test count | `README.md` | MEASURED 163 | Outdated docs | Owner updates README | None | — | VERIFIED |
| F-28 | P3 | Cold-load burst during maintenance | `App.jsx` effects before `/maintenance` resolves | MEASURED | ~4 one-time 503s per guest load | Document only; any change alters maintenance behavior → needs approval | High if changed | — | VERIFIED |

Counts: P0 1 · P1 7 · P2 14 · P3 6.

Design suggestions (not defects): broadcast scoreboard blocks; date-grouped fixtures; per-league accent strip;
amber reward styling for medals/points/x2/badges; relative goals bars; mirrored comparison bars; wider data
container (e.g. 1120 px) at ≥ 1440 — owner decision since 960 px framing is intentional.

## 20. Recommended implementation strategy

Token-first, additive, smallest safe steps:
1. Phase 1a — add token layers (no visual change), re-point semantic consumers (F-05, F-15 values unchanged).
2. Phase 1b — contrast fixes that are pure token changes (F-04, F-13, F-23).
3. Phase 1c — palette retune: emerald default accent, amber reward, dark surfaces from the proposed palette; light
   theme per owner decision on background (see DESIGN_SYSTEM open item).
4. Phase 1d — theme-aware accent derivation in `theme.js` (F-06) preserving stored values; league accent tokens.
5. Phase 1e — radius/type/shadow tokens applied to existing classes (F-19), restrained effects (F-22, partial).
Screenshot diff against `docs/ui/baseline/` after each step. Components and App.jsx structure wait for Phase 2.

Open owner decisions (blocking parts of Phase 1): see `DESIGN_SYSTEM.md` §4.3.

## 21. Evidence and limits of this audit

- Build: `cd frontend && npm run build` → exit 0, 3.60 s, 128 modules, warning: chunk > 500 kB (three.module).
- Backend tests: `cd backend && mvn -q -B test` → exit 0; surefire: 163 run, 0 failures, 0 errors, 0 skipped.
  Tests are `@WebMvcTest` slices and Mockito unit tests (`mock(FootballDataClient.class)`); "goi football-data.org"
  log lines come from mocked clients — no network or database used.
- Static analysis scripts (scratchpad, not committed): `css_audit.mjs`, `contrast.mjs`, `cdp_baseline.mjs`.
- Baseline screenshots: `docs/ui/baseline/` (18 JPEGs):
  `local-home-{light,dark}-{360…1920}.jpg` (local build, no backend → shell + error state),
  `local-admin-login-light-{390,1440}.jpg` (`?admin`), `prod-maintenance-guest-{light,dark}-{390,1440}.jpg`
  (public site as anonymous guest, read-only). No credentials, no personal data.
- **Not captured:** any data view with real data (production in maintenance; no local backend/DB credentials used),
  logged-in screens, admin screens, Mini League, community, dark-theme flash, screen-reader behavior.
  These remain NOT TESTED in `VISUAL_QA.md`.

## 22. Phase 1 status update (2026-12-07)

Evidence for every status below is in `VISUAL_QA.md` §10–§13 (rendered contrast, flash probe, maintenance matrix,
request parity). "Resolved" means the measured defect no longer reproduces in the local build; it does not imply
full WCAG conformance.

| ID | Phase 1 status | Notes |
|---|---|---|
| F-01 | OPEN (managed) | Only a `data-league` attribute and one comment line changed in `App.jsx`; maintenance matrix re-run on the new build |
| F-02 | **RESOLVED** | `CLAUDE.md`, skill and `App.jsx:286` comment now say 60 s; interval unchanged |
| F-03 | OPEN | Keyboard row semantics — Phase 2/3 |
| F-04 | **RESOLVED** | `.text-secondary` 3.25 → 5.25 (light), 3.99 → 7.12 (dark) rendered |
| F-05 | **RESOLVED** | Zones use semantic tokens + solid/dashed distinction; rose accent no longer changes zone colour (rendered) |
| F-06 | **RESOLVED** | Theme-aware resolver; all 9 presets + custom edge colours ≥ 4.5:1 (unit + rendered checks) |
| F-07 | OPEN | Dialog consolidation — Phase 2 |
| F-08 | OPEN | Mobile navbar 157 px unchanged — Phase 2 |
| F-09 | OPEN | 3D header ball — Phase 2 (Decision H) |
| F-10, F-11, F-12 | OPEN | Labels, ticker pause, duplicate polling — Phases 2/6 |
| F-13 | **RESOLVED** | Bootstrap primary/link follow accent; `.btn-primary` no longer Bootstrap blue |
| F-14 | OPEN | Avatar initials — Phase 2 |
| F-15 | **RESOLVED** | Form dots: D 3.29 → 7.63 (light), W 3.25 → 5.58 (dark) rendered |
| F-16, F-17, F-18 | OPEN | Error states, emoji icons, CTA colour split (`btn-success`) — Phase 2 |
| F-19 | PARTIAL | Token scales added; `--ft-radius` 12 → 8 px and view-tab/chip/dot radii migrated; other ad-hoc values remain |
| F-20 | **RESOLVED (verified)** | Before: `data-bs-theme=null` + light background at React's first commit for a dark user. After: dark + resolved accent from DOMContentLoaded |
| F-21 | OPEN | Table semantics — Phase 3 |
| F-22 | PARTIAL | Aurora toned down, amber glow removed; navbar glass/glow untouched (Phase 2) |
| F-23 | **RESOLVED** | `--ft-surface-2`, `--ft-text-muted` defined |
| F-24…F-27 | OPEN | Unchanged |
| F-28 | OPEN (documented) | Cold-load burst still present by design; not changed (out of scope) |

New findings from the Phase 1 mock-data baseline (data views were not visible in Phase 0):

| ID | P | Finding | Evidence | Phase |
|---|---|---|---|---|
| F-29 | P1 | Horizontal page overflow at 360/390 px (none at 768/1024+): Top scorers (scrollWidth 417–418), Compare (517), Predictions (596), both themes — diagnosis §23.1. Identical before and after Phase 1 (pre-existing) | CDP metrics, `baseline/phase1-mock/` | 3–4 |
| F-30 | P2 | An invalid `ft_accent` value broke accent rendering (active league tab 1.44:1, NaN colours) | rendered probe, before build | **RESOLVED** in Phase 1 (ignored at read time, storage kept) |
| F-31 | P2 | `.btn-primary` rendered Bootstrap blue `#0d6efd` (session-expired login, Mini League create, statue) because Bootstrap 5.3 hard-codes it | Bootstrap CSS | **RESOLVED** in Phase 1 |
| F-32 | P3 | Nav-button hover/group overlay on the header gradient's light end ≈ 4.0:1 (pre-existing) | computed | 2 |
| F-33 | P1 | After an admin logs in **from the maintenance screen**, the first data load and the live ticker are answered by the fetch wrapper's synthetic 503 ("Không tải được dữ liệu: Loi 503", no ticker) until the view changes. Cause (source): child/earlier effects (`loadViewData` effect `App.jsx:260`, `LiveTicker`, `useForumUnread`) run before the effect that calls `setMaintenanceBlocked(false)` (`App.jsx:334`) in the same commit. Identical on the pre-Phase-1 build | runtime matrix M9 on both builds (P1-MOCK) | **RESOLVED by Hotfix F-33 (2026-12-08)** — §25; both scenarios verified on the local MOCK runtime |

## 23. Owner visual review of Phase 1 (2026-12-07)

The owner reviewed seven Phase 1 MOCK screenshots (light, dark, rose accent, violet accent, Champions League,
desktop/mobile predictions). **Phase 1 visual foundation approved for its intended scope.** To preserve: Stadium Data
UI 2.0, pitch identity, light `#E3EDDF`, dark forest theme, emerald brand, Classic Amber preset, existing user
accent preferences, dynamic league theme, Be Vietnam Pro + Oswald, existing statistics table structure.

Recorded owner findings for later phases (not implemented):

| Phase | Owner finding |
|---|---|
| 2 | Header visually crowded; inconsistent emoji icons; too many pill controls; weak navigation hierarchy/active states; header stripe intensity; replace Three.js header ball with original SVG; broadcast-style live ticker; review LIVE colour independence (ticker live-score fill still uses user accent); underline-based functional tabs; wider desktop content; mobile header height/navigation; light-theme pitch contrast; standardise buttons, cards, tabs, dialogs |
| 3 | Football table hierarchy; compact league context headers; standings presentation; top-scorer and team-comparison responsive issues (F-29); image-independent player presentation |
| 4 | Scoreboard-style prediction screens; fix mobile prediction overflow (F-29) and investigate the compressed page with empty right region; preserve full team identity, exact-score predictions and 3/1 scoring; no probability statistics |

Rule recorded: horizontal overflow must be fixed at its root cause, not hidden (no blanket `overflow-x: hidden`).

### 23.1 Additional responsive diagnosis (Phase 1 verification, MOCK, no fixes)

| Width | Result |
|---|---|
| 1024 px | No overflow in any of 6 views, both themes |
| 360 px | Overflow in Top scorers (scrollWidth 418), Compare (517), Predictions (596), both themes — same three views as 390 px |

Diagnosis at 390 px (CDP, guest):
- **Top scorers:** `table.table` is 464 px wide inside `div.ft-card.table-responsive`; the scroll container does
  not contain it fully (page scrollWidth 417).
- **Compare:** radar `svg > text` axis label extends past the viewport (right edge 396) and the comparison table is
  379 px in a 390 px viewport.
- **Predictions:** `.container` and `documentElement.clientWidth` stay 390 px, but `window.innerWidth` grows to
  **596 px** (mobile emulation zooms the layout viewport out). Fixed elements (`.ft-pitch-backdrop`,
  `.ft-statue-fab`) therefore span 596 px. No element inside `.container` is wider than the viewport, so the
  expanding box is outside the normal flow (positioned, transformed or pseudo element) — **this explains the
  "compressed content + empty right region"** in mobile screenshots. Root element not yet isolated → Phase 4.

## 24. F-33 hotfix investigation (approved for a separate hotfix — NOT implemented)

**Status:** IMPLEMENTED and verified — see §25 (2026-12-08). The analysis below is kept as the pre-implementation record; §25 corrects it where the implementation found more.

### 24.1 Source locations (current `main` working tree)

| Concern | Location |
|---|---|
| Module flag + fetch wrapper (synthetic 503 for everything except `/maintenance`, `/auth/`) | `frontend/src/api.js:6-9`, `api.js:23-31` |
| Hooks that fetch on mount/token change, declared **before** the flag sync | `useForumUnread(token)` `App.jsx:86`; `useDmUnread(token)` `App.jsx:87`; `usePendingPredictions(league, token)` `App.jsx:132` |
| View data load effect, deps `[league, view, token, season]` | `App.jsx:260` (`loadViewData` `App.jsx:230-258`) |
| Maintenance state, grace, `blockedByMaintenance` | `App.jsx:285-330` |
| Flag sync — a **passive** effect | `App.jsx:334` `useEffect(() => { setMaintenanceBlocked(blockedByMaintenance); }, [blockedByMaintenance])` |
| Effects declared after the sync (these work) | announcements `App.jsx:341-350`, favorites `App.jsx:375-378`, presence `App.jsx:536-561` |
| Branch switch (maintenance screen ↔ app) | `App.jsx:609` |
| Child mounted with the app branch that fetches on mount | `LiveTicker` `App.jsx:874` → `useTodayMatches()` `useLiveMatches.js:27-48` (120 s poll) |
| Login success → token/role state | `handleAuthSuccess` `App.jsx:381-406` |

### 24.2 Reproduction (local MOCK backend, never production)

A — admin login during maintenance: maintenance on → signed-in ordinary user loads app (maintenance screen) →
open `?admin` (or 5 taps) → log in as admin → app renders with admin bar but shows "Không tải được dữ liệu: Loi 503",
no ticker, no standings; network shows only `auth/login`, presence, favorites, announcements. Switching view loads
data normally. Identical on the pre-Phase-1 build.

B — recovery after maintenance (newly confirmed): guest opens app while maintenance is on → maintenance screen →
maintenance turned off → after the next 60 s poll (≈ 57 s) the app renders with the stale "Loi 503" error, 0
standings rows, no ticker; **no data request is sent** (only `/maintenance`).

### 24.3 Lifecycles

- **Auth:** `handleAuthSuccess` writes `localStorage` then sets `token`, `role`, … in one batched update →
  one render where `userRole === 'ADMIN'` → `blockedByMaintenance` becomes `false` during render.
- **Maintenance state:** `/maintenance` poll (60 s, visible tab) or `ft-maintenance-changed` → `maintenance` →
  grace (20 s, only if `sawAppLive`) → `blockedByMaintenance` computed in render.
- **Request blocking:** the wrapper reads a **module variable**, updated only by the passive effect at
  `App.jsx:334`, i.e. after the commit in which `blockedByMaintenance` changed.

### 24.4 Root cause (verified)

**Effect-order dependency, plus a missing reload trigger.** Not stale React state and not a network race:

1. In the commit where `blockedByMaintenance` turns `false`, React runs passive effects children-first, then in
   declaration order. `LiveTicker`'s mount effect, `useForumUnread`/`usePendingPredictions` (token changed) and the
   `loadViewData` effect (token changed) all run **before** the effect at `App.jsx:334`, while the module flag is
   still `true` → the wrapper answers them with the synthetic 503 without touching the network. Effects declared
   after line 334 run with the flag already `false` (matches the observed network log exactly).
2. For scenario B the token does not change, so the `loadViewData` effect does not re-run at all; the error stored
   during the blocked period (cold-load 503) persists until the user changes view. The ticker stays empty until its
   next 120 s poll.

### 24.5 Smallest safe proposed correction (for the hotfix, not applied)

1. `App.jsx:334`: `useEffect` → `useLayoutEffect` for the flag sync. Layout effects of a commit run before any
   passive effect of that commit (including children), so every fetch issued by passive effects sees the updated
   flag. No change to `api.js`, the poll, grace logic or rendering conditions.
2. `App.jsx:260`: make the load depend on the gate:
   `useEffect(() => { if (!blockedByMaintenance) loadViewData(); }, [league, view, token, season, blockedByMaintenance]);`
   — one request when the app is unblocked (recovery or admin login, where token and gate change in the same
   render), none while blocked. `blockedByMaintenance` is declared later in the component than line 260, so the
   effect must be moved below line 330 or the derived value computed earlier — a placement detail for the hotfix.

### 24.6 Regression risks

- Ordering change could alter the cold-load burst (F-28) — must be measured: expected unchanged (the flag starts
  `false` until `/maintenance` answers).
- When maintenance turns **on** mid-session, the flag will now be set before passive effects → fewer requests leak
  (desirable) — verify grace strip and blocking unchanged.
- Admin login must produce exactly one standings request (no duplicate from token + gate changing together).
- `usePendingPredictions`/`useForumUnread` keep their own triggers; on recovery they refresh only on their next poll
  (acceptable, document).
- `useLayoutEffect` runs synchronously before paint; the work is a single assignment (no layout cost).

### 24.7 Required retests for the hotfix

Full M1–M11 (`maint_matrix.mjs`, ≈ 7 min) with specific assertions: M8/M9 — after admin login, `GET /api/standings`
with token and the ticker request reach the network, no "Loi 503"; M11 — after recovery, exactly one standings
request + ticker request, no stale error; M10 — still only `/maintenance` while blocked over 66 s; M2/M5 — grace
57–60 s then block after 20 s; cold-load request tally (guest, maintenance on) compared with the current build;
`?admin`, 5-tap, `?token`, `?dm`; frontend build; backend tests untouched.

## 25. Hotfix F-33 — maintenance data loading and recovery (2026-12-08)

Separate from Phase 1 (`b1a0a0a`) and Phase 2 (not started). Base: `main` @ `b1a0a0a`. Changed file:
`frontend/src/App.jsx` only (+32/−4). `api.js`, auth, polling, backend, packages untouched.

### 25.1 Failure scenarios (reproduced on the pre-hotfix build, LOCAL MOCK)

- **A — admin login from the maintenance screen** (over an ordinary user session, 5-tap entry): 13 calls answered by
  the wrapper's synthetic 503 — standings, ticker (`/matches/range`), forum/DM unread, pending predictions and **six
  `MatchReminders` calls** (forum notifications, friend requests/accepted, favourites upcoming, moderation notices,
  champions, recent badges) plus one announcements call. UI: "Không tải được dữ liệu: Loi 503", 0 standings rows,
  no ticker. Only effects declared after the flag sync (presence, favorites, announcements) reached the network.
- **B — recovery when maintenance ends** (guest and ordinary user, real 60 s poll, recovered after ≈ 57 s):
  ticker + `MatchReminders` calls synthetic; **no standings request at all**; stale "Loi 503" visible, 0 rows.

### 25.2 Verified root cause

1. **Effect-order dependency.** The wrapper's module flag was synced by a passive `useEffect`. In the commit where
   `blockedByMaintenance` changes, React runs child passive effects (LiveTicker, MatchReminders mounts) and earlier
   App hooks before that effect, so they ran with the stale flag.
2. **Missing reload trigger.** The view-data effect depended on `[league, view, token, season]`; recovery without a
   token change never re-ran it, leaving the error stored during the blocked period.
3. **(Found during implementation) Transient blocked render when maintenance turns ON.** `setMaintenance({enabled:
   true})` renders once with `graceLeft === null` (the grace effect runs after render), so a live, non-admin user was
   "blocked" for one render: the whole app unmounted and remounted (pre-existing; before the hotfix the remount calls
   were synthetic and the ticker disappeared during grace). With only fixes 1+2, those remount calls and an extra
   standings call reached the backend (guest +3, user +11 requests per maintenance start) and showed "Loi 503"
   during the grace countdown — so the originally proposed correction (§24.5) was **insufficient** on its own.

### 25.3 Correction (exact source changes, `frontend/src/App.jsx`)

| Line(s) | Change |
|---|---|
| 1 | import `useLayoutEffect` |
| 260 | old view-data effect removed (comment points to its new place) |
| 336–338 | `graceStarting` = `maintenance.enabled && role !== ADMIN && graceLeft == null && sawAppLive.current`; `inMaintGrace` also true while `graceStarting` (same conditions as the existing grace effect; countdown length, start condition and blocking after 20 s unchanged) |
| 348 | flag sync `useEffect` → **`useLayoutEffect`** (all layout effects of a commit run before any passive effect) |
| 357–362 | view-data effect moved below the gate: `if (blockedByMaintenance) return; loadViewData();` deps `[league, view, token, season, blockedByMaintenance]` |

No timers, retries, reloads, remounts or new requests were added; `loadViewData` (which clears the old error and shows
genuine backend errors) is unchanged.

### 25.4 Before / after (MOCK runtime, trace with synthetic-vs-network detection)

| Scenario | Before | After |
|---|---|---|
| A admin login | 13 synthetic 503, error, 0 rows, no ticker | 0 synthetic, 1 standings 200, ticker 200, 20 rows, no error |
| B guest recovery | ticker synthetic, standings never requested, stale error | 1 standings 200, ticker 200, 20 rows, no error |
| B user recovery | 10 synthetic, standings never requested, stale error | 1 standings 200, ticker + MatchReminders 200, 20 rows, no error (only synthetic: one presence ping that fired while still blocked — correct) |
| Maintenance turns ON for a live user | remount: 2 (guest) / 10 (user) synthetic calls, ticker lost during grace | **0 calls**, data and ticker stay during grace |
| Admin logs out during maintenance | 2 real requests leaked (standings, forum unread) | 0 |
| Cold load while maintenance is on (backend hits, 3 runs each) | user 19, guest 5 | user 19, guest 5 (identical) |
| Normal startup (browser requests) | guest 6, user 36, admin 36 | identical |

Remaining by design: the cold-load burst before `/maintenance` answers (F-28); duplicate `/matches/range` from
LiveTicker + StandingsTable (F-12); `usePendingPredictions` has no poll, so after a token-less recovery the
"predict" badge refreshes on the next league/token change (pre-existing, not in hotfix scope).
