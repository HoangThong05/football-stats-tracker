import { shortTeamName } from '../utils'
import { useTranslation } from '../i18n'
import EmptyState from './EmptyState'
import { StatusChip, statusKind } from './MatchStatus'

/** Khoa ngay theo GIO MAY nguoi dung (khong phai UTC) de nhom dung "ngay da" ho thay. */
function dayKey(utcDate) {
  const d = new Date(utcDate)
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`
}

/**
 * Lich thi dau / Ket qua theo kieu bang dien truyen hinh (Phase 3).
 *
 * - Nhom theo NGAY (gio may nguoi dung), giu nguyen thu tu backend tra ve; tieu de nhom ghi
 *   them vong dau neu co (matchday).
 * - Moi tran la mot <button> that (ban phim mo duoc), van goi onSelectMatch nhu cu.
 * - O giua: ty so (tab Ket qua) hoac gio da (tab Lich) bang so Oswald, be rong co dinh.
 * - Chip trang thai dung chung voi thanh ty so (MatchStatus). Trang thai "binh thuong" cua
 *   tab thi an cho do nhieu: tab Ket qua khong ghi "KT" cho tung tran, tab Lich khong ghi
 *   "chua da"; chi hien khi khac thuong (dang da, nghi, hoan, huy...).
 *
 * Khong bia phut thi dau / su kien - nguon du lieu goi mien phi khong co.
 */
export default function MatchList({ matches, showScore, onSelectMatch }) {
  const { t, lang } = useTranslation()
  const locale = lang === 'en' ? 'en-GB' : 'vi-VN'

  if (matches.length === 0) {
    return <EmptyState icon="calendar">{t('matches_empty')}</EmptyState>
  }

  const groups = []
  const byKey = new Map()
  for (const m of matches) {
    const key = dayKey(m.utcDate)
    let g = byKey.get(key)
    if (!g) {
      g = { key, date: new Date(m.utcDate), items: [] }
      byKey.set(key, g)
      groups.push(g)
    }
    g.items.push(m)
  }

  const timeOf = (utcDate) =>
    new Date(utcDate).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' })

  const matchdayText = (items) => {
    const days = [...new Set(items.map((m) => m.matchday).filter((d) => d != null))].sort((a, b) => a - b)
    if (days.length === 0) return null
    const range = days.length === 1 ? days[0] : `${days[0]}–${days[days.length - 1]}`
    return `${t('matchday_label')} ${range}`
  }

  return (
    <div className="ft-fx-groups ft-stagger">
      {groups.map((g) => {
        const md = matchdayText(g.items)
        return (
          <section key={g.key} className="ft-fx-group">
            <h3 className="ft-fx-group-head">
              <span className="ft-fx-group-date">
                {g.date.toLocaleDateString(locale, { weekday: 'long', day: '2-digit', month: '2-digit' })}
              </span>
              {md && <span className="ft-fx-group-md">{md}</span>}
            </h3>
            <ul className="ft-fx-rows">
              {g.items.map((m) => {
                const kind = statusKind(m.status)
                const hasScore = m.homeScore != null && m.awayScore != null
                const scoreShown = (showScore || kind === 'live' || kind === 'break') && hasScore
                return (
                  <li key={m.id}>
                    <button
                      type="button"
                      className={`ft-fx-row is-${kind}`}
                      onClick={() => onSelectMatch(m.id)}
                    >
                      <span className="ft-fx-team ft-fx-home">
                        <span className="ft-fx-name" title={m.homeTeam}>
                          {shortTeamName(m.homeTeam)}
                        </span>
                        {m.homeCrest && <img src={m.homeCrest} alt="" width="24" height="24" loading="lazy" />}
                      </span>

                      {scoreShown ? (
                        <span className="ft-fx-score">
                          <span>{m.homeScore}</span>
                          <span className="ft-fx-score-sep" aria-hidden="true">–</span>
                          <span>{m.awayScore}</span>
                        </span>
                      ) : (
                        <span className="ft-fx-score is-kickoff">
                          <span className="visually-hidden">{t('match_kickoff_at')} </span>
                          {timeOf(m.utcDate)}
                        </span>
                      )}

                      <span className="ft-fx-team ft-fx-away">
                        {m.awayCrest && <img src={m.awayCrest} alt="" width="24" height="24" loading="lazy" />}
                        <span className="ft-fx-name" title={m.awayTeam}>
                          {shortTeamName(m.awayTeam)}
                        </span>
                      </span>

                      <span className="ft-fx-meta">
                        {scoreShown && kind === 'ft' && <span className="ft-fx-time">{timeOf(m.utcDate)}</span>}
                        <StatusChip status={m.status} hide={showScore ? ['ft', 'scheduled'] : ['scheduled']} />
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          </section>
        )
      })}
    </div>
  )
}
