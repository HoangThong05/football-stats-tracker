import { useTranslation } from 'react-i18next'
import EmptyState from './EmptyState'
import MatchRow from './MatchRow'
import { formatDate } from '../i18n/format'

/** Khoa ngay theo GIO MAY nguoi dung (khong phai UTC) de nhom dung "ngay da" ho thay. */
function dayKey(utcDate) {
  const d = new Date(utcDate)
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`
}

/**
 * Lich thi dau / Ket qua (Phase 3 -> Phase 8 Package 2: the tran doi xung dung chung MatchRow).
 *
 * - Nhom theo NGAY (gio may nguoi dung), giu nguyen thu tu backend tra ve. Tieu de ngay: o so ngay + thu / thang,
 *   vong dau (matchday) ben phai neu co.
 * - Moi tran la mot <button> that, van goi onSelectMatch nhu cu. Ty so (tab Ket qua) hoac gio da (tab Lich) o giua.
 * - Trang thai "binh thuong" cua tab thi an cho do nhieu: tab Ket qua khong ghi "KT" cho tung tran (ghi gio da
 *   thay vao), tab Lich khong ghi "chua da"; chi hien khi khac thuong (dang da, nghi, hoan, huy...).
 *
 * Khong bia phut thi dau / su kien - nguon du lieu goi mien phi khong co.
 */
export default function MatchList({ matches, showScore, onSelectMatch }) {
  const { t, i18n: { language: lang } } = useTranslation()

  if (matches.length === 0) {
    return <EmptyState icon="calendar">{t('football:matches.empty')}</EmptyState>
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

  const matchdayText = (items) => {
    const days = [...new Set(items.map((m) => m.matchday).filter((d) => d != null))].sort((a, b) => a - b)
    if (days.length === 0) return null
    const range = days.length === 1 ? days[0] : `${days[0]}–${days[days.length - 1]}`
    return `${t('football:matchday.label')} ${range}`
  }

  return (
    <div className="ft-fx-groups ft-stagger">
      {groups.map((g) => {
        const md = matchdayText(g.items)
        return (
          <section key={g.key} className="ft-mgroup ft-fx-group">
            <h3 className="ft-mgroup-head ft-fx-group-head">
              <span className="ft-fx-day ft-num" aria-hidden="true">{g.date.getDate()}</span>
              <span className="ft-fx-date">
                <span className="ft-fx-weekday">{formatDate(g.date, lang, { weekday: 'long' })}</span>
                <span className="ft-fx-full ft-num">
                  {formatDate(g.date, lang, { day: '2-digit', month: '2-digit', year: 'numeric' })}
                </span>
              </span>
              {md && <span className="ft-mgroup-aside">{md}</span>}
            </h3>
            <ul className="ft-mgroup-list">
              {g.items.map((m) => (
                <li key={m.id}>
                  <MatchRow
                    match={m}
                    showScore={showScore}
                    hide={showScore ? ['ft', 'scheduled'] : ['scheduled']}
                    ftTime={showScore}
                    onSelect={onSelectMatch}
                  />
                </li>
              ))}
            </ul>
          </section>
        )
      })}
    </div>
  )
}
