import { useEffect, useState } from 'react'
import { API_BASE } from '../api'
import { useTranslation } from 'react-i18next'
import { Icon } from './icons'
import MatchRow from './MatchRow'

/** 5 tran gan nhat giua 2 doi. perspectiveTeamId (tuy chon) dung de to mau W/D/L. */
export default function HeadToHead({ teamAId, teamBId, perspectiveTeamId }) {
  const { t } = useTranslation()
  const [matches, setMatches] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  useEffect(() => {
    if (!teamAId || !teamBId || teamAId === teamBId) {
      setMatches(null)
      return
    }
    setLoading(true)
    setError(null)

    fetch(`${API_BASE}/matches/head-to-head?teamA=${teamAId}&teamB=${teamBId}`)
      .then((res) => {
        if (!res.ok) throw new Error(`Loi ${res.status}`)
        return res.json()
      })
      .then((data) => setMatches(data))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false))
  }, [teamAId, teamBId])

  if (!teamAId || !teamBId || teamAId === teamBId) return null
  if (loading) return <div className="text-secondary small mt-3">{t('football:h2h.loading')}</div>
  if (error || !matches) return null

  const ref = perspectiveTeamId ?? teamAId
  /*
   * Ket qua tung tran nhin tu doi `ref` (doi ben trai o trang So sanh). Chi dem tren dung cac
   * tran dang hien (toi da 5 tran backend tra ve) - khong phai thong ke toan lich su.
   */
  const outcomes = matches.map((m) => {
    const refIsHome = m.homeTeamId === ref
    const refScore = refIsHome ? m.homeScore : m.awayScore
    const oppScore = refIsHome ? m.awayScore : m.homeScore
    if (refScore == null || oppScore == null) return null
    return refScore > oppScore ? 'W' : refScore < oppScore ? 'L' : 'D'
  })
  const count = (r) => outcomes.filter((o) => o === r).length

  const decided = outcomes.filter(Boolean).length || 1

  return (
    <div className="ft-card mt-3 ft-h2h">
      <div className="ft-section-title ft-h2h-head">
        <Icon name="history" size={16} />
        {t('football:h2h.title')}
      </div>
      {matches.length === 0 ? (
        <div className="text-secondary small px-3 pb-3">{t('football:h2h.empty')}</div>
      ) : (
        <>
          <div className="ft-h2h-summary" aria-label={t('football:h2h.summary_label')}>
            <div className="ft-h2h-counts">
              <span className="ft-h2h-count is-w"><b>{count('W')}</b> {t('football:standings.form_win')}</span>
              <span className="ft-h2h-count is-d"><b>{count('D')}</b> {t('football:standings.form_draw')}</span>
              <span className="ft-h2h-count is-l"><b>{count('L')}</b> {t('football:standings.form_loss')}</span>
            </div>
            {/* Ty le W / D / L tren cac tran dang hien (cung so lieu voi so dem ben tren) */}
            <span className="ft-h2h-bar" aria-hidden="true">
              {['W', 'D', 'L'].map((r) =>
                count(r) > 0 ? (
                  <span key={r} className={`is-${r.toLowerCase()}`} style={{ flexGrow: count(r) / decided }} />
                ) : null,
              )}
            </span>
            <span className="ft-h2h-note">{t('football:h2h.summary_note', { count: matches.length })}</span>
          </div>
          <ul className="ft-mgroup-list ft-h2h-list ft-stagger">
            {matches.map((m, i) => (
              <li key={m.id}>
                <MatchRow match={m} showDate="year" hide={['ft']} outcome={outcomes[i]} />
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  )
}
