import { useEffect, useState } from 'react'
import { API_BASE } from '../api'
import { useTranslation } from 'react-i18next'
import MatchRow from './MatchRow'

/**
 * Tran da xong / sap da cua mot doi (Phase 8 Package 2: hang tran dung chung MatchRow).
 *
 * Doc tu database qua /api/teams/{id}/matches nen khong ton han muc API.
 * Hong hoac chua co du lieu thi khong hien gi - day la phan bo tro, khong duoc
 * lam vo trang doi bong. Phong do = ket qua cac tran gan day DANG HIEN (tinh tu ty so), khong phai so lieu moi.
 */
export default function TeamMatches({ teamId, teamName, onSelectMatch, onSettled }) {
  const { t } = useTranslation()
  const [data, setData] = useState({ recent: [], upcoming: [] })

  useEffect(() => {
    let cancelled = false
    setData({ recent: [], upcoming: [] })
    fetch(`${API_BASE}/teams/${teamId}/matches`)
      .then((res) => (res.ok ? res.json() : { recent: [], upcoming: [] }))
      .then((d) => {
        // F-37 (Phase 6): thieu truong / sai dang -> coi nhu khong co tran (khong lam vo trang doi)
        if (!cancelled) {
          setData({
            recent: Array.isArray(d?.recent) ? d.recent : [],
            upcoming: Array.isArray(d?.upcoming) ? d.upcoming : [],
          })
        }
      })
      .catch(() => {})
      // Bao trang doi biet da xong (co tran / rong / loi deu tinh) - trang doi hien mot lan, khong nhay bo cuc
      .finally(() => !cancelled && onSettled?.())
    return () => {
      cancelled = true
    }
  }, [teamId])

  /** Thang/hoa/thua DUOI GOC NHIN cua doi dang xem, khong phai cua doi chu nha. */
  const outcomeOf = (m) => {
    if (m.homeScore == null || m.awayScore == null) return null
    const isHome = m.homeTeamId === teamId
    const mine = isHome ? m.homeScore : m.awayScore
    const theirs = isHome ? m.awayScore : m.homeScore
    if (mine > theirs) return 'W'
    if (mine < theirs) return 'L'
    return 'D'
  }

  if (data.recent.length === 0 && data.upcoming.length === 0) {
    return null
  }

  const formLetter = (o) => t(`football:standings.form_${o === 'W' ? 'win' : o === 'D' ? 'draw' : 'loss'}`)
  // Phong do doc tu cu -> moi (giong cot Phong do cua bang xep hang), khong phu thuoc thu tu backend tra ve
  const recentOutcomes = [...data.recent]
    .sort((a, b) => new Date(a.utcDate) - new Date(b.utcDate))
    .map(outcomeOf)
    .filter(Boolean)

  const block = (title, matches, recent) =>
    matches.length > 0 && (
      <section className={`ft-mgroup ft-team-block${recent ? ' has-side' : ''}`}>
        <h3 className="ft-mgroup-head">
          <span className="ft-team-block-title">{title}</span>
          {recent && recentOutcomes.length > 0 && (
            <span className="ft-mgroup-aside ft-team-form" aria-label={t('football:standings.col_form')}>
              {recentOutcomes.map((o, i) => (
                <span key={i} className={`ft-form-dot ft-form-${o.toLowerCase()}`} title={formLetter(o)}>
                  {formLetter(o).charAt(0)}
                </span>
              ))}
            </span>
          )}
        </h3>
        <ul className="ft-mgroup-list">
          {matches.map((m) => (
            <li key={m.id}>
              <MatchRow
                match={m}
                showDate
                hide={['scheduled', 'ft']}
                outcome={recent ? outcomeOf(m) : null}
                onSelect={onSelectMatch}
              />
            </li>
          ))}
        </ul>
      </section>
    )

  return (
    <div className="ft-team-matches" aria-label={teamName}>
      {block(t('football:team.upcoming_title'), data.upcoming, false)}
      {block(t('football:team.recent_title'), data.recent, true)}
    </div>
  )
}
