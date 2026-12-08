import { useEffect, useState } from 'react'
import { API_BASE } from '../api'
import { formatKickoff, shortTeamName } from '../utils'
import { useTranslation } from '../i18n'
import { Icon } from './icons'

/** 5 tran gan nhat giua 2 doi. perspectiveTeamId (tuy chon) dung de to mau W/D/L. */
export default function HeadToHead({ teamAId, teamBId, perspectiveTeamId }) {
  const { t, lang } = useTranslation()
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
  if (loading) return <div className="text-secondary small mt-3">{t('h2h_loading')}</div>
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
  const letter = { W: t('standings_form_win'), D: t('standings_form_draw'), L: t('standings_form_loss') }

  return (
    <div className="ft-card p-3 mt-3 ft-h2h">
      <div className="ft-section-title">
        <Icon name="history" size={16} />
        {t('h2h_title')}
      </div>
      {matches.length === 0 ? (
        <div className="text-secondary small">{t('h2h_empty')}</div>
      ) : (
        <>
          <div className="ft-h2h-summary" aria-label={t('h2h_summary_label')}>
            <span className="ft-h2h-count is-w"><b>{count('W')}</b> {t('standings_form_win')}</span>
            <span className="ft-h2h-count is-d"><b>{count('D')}</b> {t('standings_form_draw')}</span>
            <span className="ft-h2h-count is-l"><b>{count('L')}</b> {t('standings_form_loss')}</span>
            <span className="ft-h2h-note">{t('h2h_summary_note').replace('{n}', matches.length)}</span>
          </div>
          <ul className="ft-h2h-list ft-stagger">
            {matches.map((m, i) => {
              const o = outcomes[i]
              return (
                <li key={m.id} className="ft-h2h-row">
                  <span className="ft-h2h-date">{formatKickoff(m.utcDate, lang, { includeYear: true })}</span>
                  <span className="ft-h2h-team ft-h2h-home" title={m.homeTeam}>{shortTeamName(m.homeTeam)}</span>
                  <span className="ft-h2h-score">
                    {m.homeScore} – {m.awayScore}
                  </span>
                  <span className="ft-h2h-team ft-h2h-away" title={m.awayTeam}>{shortTeamName(m.awayTeam)}</span>
                  {o ? (
                    <span className={`ft-form-dot ft-form-${o.toLowerCase()}`} title={letter[o]}>
                      {letter[o].charAt(0)}
                    </span>
                  ) : (
                    <span />
                  )}
                </li>
              )
            })}
          </ul>
        </>
      )}
    </div>
  )
}
