import { computeStreaks } from './streaks'

/*
 * So lieu du doan tren ho so. summarize() gop danh sach du doan DA CHAM thanh so dem: ho so cua minh gop o day tu
 * /predictions/mine, ho so nguoi khac thi backend gop san (PredictionAnalytics.java, cung dinh nghia, cung bo du lieu thu
 * prediction-analytics-cases.json). Moi ti le va diem radar tinh tu cac so dem do, nen hai loai ho so khong the lech nhau.
 *
 * "Dung" = co diem. Diem goc = 3 / 1 / 0, truoc x2. Diem nhan = diem goc + phan thuong x2.
 */
const RECENT = 10
const GROUP_SIZE = 5
const GROUP_STEADY = 3
const MAX_GROUPS = 10
export const MIN_SETTLED = 20 // du mau de ve radar
export const MIN_X2 = 5
export const MIN_RATE = 5 // it hon thi chi ghi "2/3", khong ghi phan tram
/** Ti le trung ti so ung voi 100 tren truc. La LUA CHON THIET KE, khong phai trung binh do duoc cua cong dong. */
export const EXACT_BENCHMARK = 0.25

const basePoints = (points) => (points === 6 || points === 2 ? points / 2 : points)

function tally(rows) {
  const t = { settled: rows.length, correct: 0, exact: 0, basePoints: 0 }
  for (const row of rows) {
    const base = basePoints(row.points)
    t.basePoints += base
    if (base > 0) t.correct += 1
    if (base === 3) t.exact += 1
  }
  return t
}

/**
 * @param rows [{ points, doubled, competition }] DA CHAM, cu -> moi. Backend cu chua tra doubled / competition thi x2 /
 *             competitions = null (khong biet), khong doan.
 */
export function summarize(rows) {
  const all = tally(rows)
  const last = tally(rows.slice(-RECENT))
  const awardedPoints = rows.reduce((sum, r) => sum + r.points, 0)
  const streaks = computeStreaks(rows.map((r) => r.points))

  let x2 = null
  if (rows.every((r) => typeof r.doubled === 'boolean')) {
    const { settled, correct } = tally(rows.filter((r) => r.doubled))
    x2 = { settled, correct }
  }

  let competitions = null
  if (rows.every((r) => r.competition)) {
    competitions = [...new Set(rows.map((r) => r.competition))]
      .map((competition) => ({ competition, ...tally(rows.filter((r) => r.competition === competition)) }))
      .sort((a, b) => b.settled - a.settled || (a.competition < b.competition ? -1 : 1))
  }

  // Chia tu du doan dau tien: cum da du khong doi khi co them du doan. Cum cuoi chua du 5 thi bo.
  const complete = Math.floor(rows.length / GROUP_SIZE)
  const groups = { total: Math.min(complete, MAX_GROUPS), steady: 0 }
  for (let g = complete - groups.total; g < complete; g += 1) {
    if (tally(rows.slice(g * GROUP_SIZE, (g + 1) * GROUP_SIZE)).correct >= GROUP_STEADY) groups.steady += 1
  }

  return {
    ...all,
    awardedPoints,
    bonusPoints: awardedPoints - all.basePoints,
    recent: {
      settled: last.settled,
      exact: last.exact,
      outcome: last.correct - last.exact,
      wrong: last.settled - last.correct,
      basePoints: last.basePoints,
    },
    x2,
    groups,
    currentStreak: streaks.current,
    longestStreak: streaks.longest,
    competitions,
  }
}

/** Dong /predictions/mine (moi -> cu, ca dang cho) -> du doan da cham, cu -> moi; cung gio thi theo id tran nhu backend. */
export function settledRows(history) {
  return history
    .filter((h) => h.points != null)
    .sort((a, b) => new Date(a.utcDate) - new Date(b.utcDate) || a.matchId - b.matchId)
}

const part = (hit, of) => ({ hit, of, value: of > 0 ? (hit / of) * 100 : null })

/**
 * Nam truc radar, moi truc { key, value, hit, of }: value 0..100, hoac null = chua du du lieu (KHONG phai 0).
 */
export function abilityAxes(s) {
  const enough = s.settled >= MIN_SETTLED
  const exact = part(s.exact, s.settled)
  const axes = [
    { key: 'accuracy', ...part(s.correct, s.settled) },
    { key: 'exact', ...exact, value: Math.min(100, exact.value / EXACT_BENCHMARK) },
    { key: 'form', ...part(s.recent.exact + s.recent.outcome, s.recent.settled) },
    { key: 'x2', ...part(s.x2?.correct ?? 0, s.x2?.settled ?? 0) },
    { key: 'consistency', ...part(s.groups.steady, s.groups.total) },
  ]
  return axes.map((a) => ((a.key === 'x2' ? a.of >= MIN_X2 : enough) ? a : { ...a, value: null }))
}
