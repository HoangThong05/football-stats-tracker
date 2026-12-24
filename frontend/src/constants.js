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
  { key: 'standings', nameKey: 'view_standings', icon: 'standings' },
  { key: 'upcoming', nameKey: 'view_upcoming', icon: 'calendar' },
  { key: 'results', nameKey: 'view_results', icon: 'scoreboard' },
  { key: 'scorers', nameKey: 'view_scorers', icon: 'ball' },
  { key: 'compare', nameKey: 'view_compare', icon: 'compare' },
  { key: 'predict', nameKey: 'view_predict', icon: 'target' },
]

// Chi so so sanh. better: 'high' = cao hon thi tot hon, 'low' = thap hon tot hon, null = khong so sanh
export const COMPARE_METRICS = [
  { key: 'position', labelKey: 'compare_metric_position', better: 'low' },
  { key: 'playedGames', labelKey: 'compare_metric_played', better: null },
  { key: 'won', labelKey: 'compare_metric_won', better: 'high' },
  { key: 'draw', labelKey: 'compare_metric_draw', better: null },
  { key: 'lost', labelKey: 'compare_metric_lost', better: 'low' },
  { key: 'goalsFor', labelKey: 'compare_metric_gf', better: 'high' },
  { key: 'goalsAgainst', labelKey: 'compare_metric_ga', better: 'low' },
  { key: 'goalDifference', labelKey: 'compare_metric_gd', better: 'high' },
  { key: 'points', labelKey: 'compare_metric_points', better: 'high' },
]

// Cam xuc kieu Facebook cho bai viet + binh luan. type khop enum backend.
export const REACTIONS = [
  { type: 'LIKE', emoji: '👍', labelKey: 'react_like' },
  { type: 'LOVE', emoji: '❤️', labelKey: 'react_love' },
  { type: 'HAHA', emoji: '😆', labelKey: 'react_haha' },
  { type: 'WOW', emoji: '😮', labelKey: 'react_wow' },
  { type: 'SAD', emoji: '😢', labelKey: 'react_sad' },
  { type: 'ANGRY', emoji: '😡', labelKey: 'react_angry' },
]

export const REACTION_EMOJI = REACTIONS.reduce((m, r) => { m[r.type] = r.emoji; return m }, {})

// Meta hien thi cho tung huy hieu (khop ma o BadgeType backend). Dung chung cho trang
// ho so cua minh (Badges) va ho so cong khai (PublicProfile) - de mot cho, khong lech nhau.
/*
 * Huy hieu thanh tich. `glyph` = ten icon SVG (icons.jsx) ve tren khien huy hieu (BadgeEmblem, Phase 8 Package 3) -
 * thay cho emoji `icon` (giu lai de tuong thich du lieu cu, khong con ve). Dinh nghia / dieu kien mo khoa o backend.
 */
export const BADGE_META = {
  ROOKIE: { icon: '🐣', glyph: 'ball', titleKey: 'badge_rookie_title', descKey: 'badge_rookie_desc' },
  SHARP: { icon: '🎯', glyph: 'target', titleKey: 'badge_sharp_title', descKey: 'badge_sharp_desc' },
  PROPHET: { icon: '🔮', glyph: 'eye', titleKey: 'badge_prophet_title', descKey: 'badge_prophet_desc' },
  ORACLE: { icon: '🧿', glyph: 'star', titleKey: 'badge_oracle_title', descKey: 'badge_oracle_desc' },
  WIN_STREAK: { icon: '🔥', glyph: 'flame', titleKey: 'badge_streak_title', descKey: 'badge_streak_desc' },
  ON_FIRE: { icon: '🌋', glyph: 'sun', titleKey: 'badge_onfire_title', descKey: 'badge_onfire_desc' },
  CENTURION: { icon: '💯', glyph: 'medal', titleKey: 'badge_centurion_title', descKey: 'badge_centurion_desc' },
  WEEKLY_KING: { icon: '👑', glyph: 'trophy', titleKey: 'badge_weeklyking_title', descKey: 'badge_weeklyking_desc' },
}
