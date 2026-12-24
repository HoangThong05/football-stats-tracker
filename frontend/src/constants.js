// zones: to mau vi tri tren BXH (top = suat du cup chau Au / vong sau, bottom = nguy hiem/xuong hang)
// short: ky hieu 2 chu trong huy hieu mau giai (Phase 8) - chi de hien thi, khong phai logo giai
export const LEAGUES = [
  { code: 'PL', short: 'PL', name: 'Premier League', zones: { top: 4, bottom: 3 } },
  { code: 'PD', short: 'LL', name: 'La Liga', zones: { top: 4, bottom: 3 } },
  { code: 'BL1', short: 'BL', name: 'Bundesliga', zones: { top: 4, bottom: 3 } },
  { code: 'SA', short: 'SA', name: 'Serie A', zones: { top: 4, bottom: 3 } },
  { code: 'FL1', short: 'L1', name: 'Ligue 1', zones: { top: 4, bottom: 3 } },
  // League phase CL: top 8 vao thang vong 1/8, tu 25 tro xuong bi loai
  { code: 'CL', short: 'CL', name: 'Champions League', zones: { top: 8, bottom: 12 } },
]

// icon: ten trong components/icons.jsx (tab muc du lieu, Phase 8)
export const VIEWS = [
  { key: 'standings', nameKey: 'football:view.standings', icon: 'standings' },
  { key: 'upcoming', nameKey: 'football:view.upcoming', icon: 'calendar' },
  { key: 'results', nameKey: 'football:view.results', icon: 'scoreboard' },
  { key: 'scorers', nameKey: 'football:view.scorers', icon: 'ball' },
  { key: 'compare', nameKey: 'football:view.compare', icon: 'compare' },
  { key: 'predict', nameKey: 'football:view.predict', icon: 'target' },
]

// Chi so so sanh. better: 'high' = cao hon thi tot hon, 'low' = thap hon tot hon, null = khong so sanh
export const COMPARE_METRICS = [
  { key: 'position', labelKey: 'football:compare.metric_position', better: 'low' },
  { key: 'playedGames', labelKey: 'football:compare.metric_played', better: null },
  { key: 'won', labelKey: 'football:compare.metric_won', better: 'high' },
  { key: 'draw', labelKey: 'football:compare.metric_draw', better: null },
  { key: 'lost', labelKey: 'football:compare.metric_lost', better: 'low' },
  { key: 'goalsFor', labelKey: 'football:compare.metric_gf', better: 'high' },
  { key: 'goalsAgainst', labelKey: 'football:compare.metric_ga', better: 'low' },
  { key: 'goalDifference', labelKey: 'football:compare.metric_gd', better: 'high' },
  { key: 'points', labelKey: 'football:compare.metric_points', better: 'high' },
]

// Cam xuc kieu Facebook cho bai viet + binh luan. type khop enum backend.
export const REACTIONS = [
  { type: 'LIKE', emoji: '👍', labelKey: 'community:react.like' },
  { type: 'LOVE', emoji: '❤️', labelKey: 'community:react.love' },
  { type: 'HAHA', emoji: '😆', labelKey: 'community:react.haha' },
  { type: 'WOW', emoji: '😮', labelKey: 'community:react.wow' },
  { type: 'SAD', emoji: '😢', labelKey: 'community:react.sad' },
  { type: 'ANGRY', emoji: '😡', labelKey: 'community:react.angry' },
]

export const REACTION_EMOJI = REACTIONS.reduce((m, r) => { m[r.type] = r.emoji; return m }, {})

// Meta hien thi cho tung huy hieu (khop ma o BadgeType backend). Dung chung cho trang
// ho so cua minh (Badges) va ho so cong khai (PublicProfile) - de mot cho, khong lech nhau.
/*
 * Huy hieu thanh tich. `glyph` = ten icon SVG (icons.jsx) ve tren khien huy hieu (BadgeEmblem, Phase 8 Package 3) -
 * thay cho emoji `icon` (giu lai de tuong thich du lieu cu, khong con ve). Dinh nghia / dieu kien mo khoa o backend.
 */
export const BADGE_META = {
  ROOKIE: { icon: '🐣', glyph: 'ball', titleKey: 'predictions:badge.rookie_title', descKey: 'predictions:badge.rookie_desc' },
  SHARP: { icon: '🎯', glyph: 'target', titleKey: 'predictions:badge.sharp_title', descKey: 'predictions:badge.sharp_desc' },
  PROPHET: { icon: '🔮', glyph: 'eye', titleKey: 'predictions:badge.prophet_title', descKey: 'predictions:badge.prophet_desc' },
  ORACLE: { icon: '🧿', glyph: 'star', titleKey: 'predictions:badge.oracle_title', descKey: 'predictions:badge.oracle_desc' },
  WIN_STREAK: { icon: '🔥', glyph: 'flame', titleKey: 'predictions:badge.streak_title', descKey: 'predictions:badge.streak_desc' },
  ON_FIRE: { icon: '🌋', glyph: 'sun', titleKey: 'predictions:badge.onfire_title', descKey: 'predictions:badge.onfire_desc' },
  CENTURION: { icon: '💯', glyph: 'medal', titleKey: 'predictions:badge.centurion_title', descKey: 'predictions:badge.centurion_desc' },
  WEEKLY_KING: { icon: '👑', glyph: 'trophy', titleKey: 'predictions:badge.weeklyking_title', descKey: 'predictions:badge.weeklyking_desc' },
}
