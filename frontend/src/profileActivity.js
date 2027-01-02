import { stripMentions } from './mentions'
import { shortTeamName } from './utils'
import { STREAK_MILESTONES } from './streaks'

/*
 * Dong hoat dong tren ho so. CHI dung du lieu co ngay that: khong co ngay thi khong dua vao, khong doan.
 *
 * Cot moc ca nhan suy ra tu cac du doan DA CHAM, ngay = gio bong lan cua tran lam dat moc. Du doan dang cho khong bao gio
 * co mat o day (settledRows da loc).
 */
const SETTLED_MARKS = [10, 25, 50, 100, 250, 500, 1000]
// Chuoi 5 va 10 da la huy hieu (Chuoi thang, Ruc chay) -> khong ke hai lan
const STREAK_MARKS = STREAK_MILESTONES.filter((m) => m !== 5 && m !== 10)

/** @param rows du doan da cham, cu -> moi */
function milestones(rows) {
  const events = []
  let exactSeen = false
  let run = 0
  let best = 0
  rows.forEach((r, i) => {
    const add = (type, count) => events.push({
      type, count, at: r.utcDate, match: `${shortTeamName(r.homeTeam)} – ${shortTeamName(r.awayTeam)}`,
    })
    if (i === 0) add('firstSettled')
    if (SETTLED_MARKS.includes(i + 1)) add('settled', i + 1)
    if (!exactSeen && (r.points === 3 || r.points === 6)) {
      exactSeen = true
      add('firstExact')
    }
    run = r.points > 0 ? run + 1 : 0
    if (run > best) {
      best = run
      if (STREAK_MARKS.includes(run)) add('streak', run)
    }
  })
  return events
}

/** @returns su kien moi -> cu: { type, at, count?, match?, code?, weekStart?, post? } */
export function buildActivity({ settled = [], champions = [], badges = [], posts = [], joinedAt }) {
  return [
    ...milestones(settled),
    ...champions.map((c) => ({ type: 'weekly', at: c.awardedAt || c.weekStart, count: c.points, weekStart: c.weekStart })),
    // Chua dat hoac backend cu: khong co ngay -> khong dua vao
    ...badges.filter((b) => b.earnedAt).map((b) => ({ type: 'badge', at: b.earnedAt, code: b.code })),
    ...posts.map((p) => ({ type: 'post', at: p.createdAt, post: { ...p, content: stripMentions(p.content) } })),
    ...(joinedAt ? [{ type: 'joined', at: joinedAt }] : []),
  ].reverse().sort((a, b) => new Date(b.at) - new Date(a.at))
}
