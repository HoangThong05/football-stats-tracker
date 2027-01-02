import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { formatNumber } from '../../i18n/format'
import { MIN_RATE } from '../../predictionAnalytics'
import { nextMilestone, reachedMilestone } from '../../streaks'
import { toast } from '../../ui/toast'
import EmptyState from '../EmptyState'

// Moc cao nhat da an mung tren may nay -> khong mung lai cung mot moc moi lan mo ho so.
const CELEBRATED_KEY = 'ft_streak_celebrated'

/** Chuoi cham mot moc MOI (diem da cham tu may chu): toast mot lan + so chuoi sang len. */
function useStreakCelebration(on, current) {
  const { t } = useTranslation()
  const [lit, setLit] = useState(false)
  useEffect(() => {
    const reached = on ? reachedMilestone(current) : 0
    if (!reached) return
    let prev = 0
    try { prev = parseInt(localStorage.getItem(CELEBRATED_KEY) || '0', 10) || 0 } catch { /* che do rieng tu */ }
    if (reached <= prev) return
    try { localStorage.setItem(CELEBRATED_KEY, String(reached)) } catch { /* che do rieng tu */ }
    setLit(true)
    toast.success(t('predictions:streak.toast', { m: reached }))
  }, [on, current, t])
  return lit
}

/** Vong mong: cung vang = trung ti so, cung teal = dung ket qua, phan con lai = sai. */
function Ring({ recent, label }) {
  const { settled, exact, outcome } = recent
  const gap = exact > 0 && outcome > 0 ? 1.2 : 0
  const arc = (count) => Math.max(0, (count / settled) * 100 - gap)
  return (
    <svg className="ft-pring" viewBox="0 0 120 120" role="img" aria-label={label}>
      <circle className="ft-pring-track" cx="60" cy="60" r="55" />
      <g className="ft-pring-arcs">
        {exact > 0 && (
          <circle className="ft-pring-exact" cx="60" cy="60" r="55" pathLength="100" strokeDasharray={`${arc(exact)} 100`} />
        )}
        {outcome > 0 && (
          <circle className="ft-pring-outcome" cx="60" cy="60" r="55" pathLength="100"
            strokeDasharray={`${arc(outcome)} 100`} strokeDashoffset={-(exact / settled) * 100} />
        )}
      </g>
    </svg>
  )
}

/**
 * Phong do 10 du doan da cham gan nhat + chuoi dung. Dung chung cho ho so cua minh va ho so nguoi khac.
 * @param celebrate ho so cua minh: dat moc chuoi moi thi bao mot lan
 */
export default function PerformanceOverview({ summary, celebrate = false }) {
  const { t, i18n: { language: lang } } = useTranslation()
  const { recent, currentStreak: current, longestStreak: longest } = summary
  const lit = useStreakCelebration(celebrate, current)

  if (recent.settled === 0) {
    return <EmptyState icon="target">{t('predictions:perf.empty')}</EmptyState>
  }

  const correct = recent.exact + recent.outcome
  const fraction = `${correct}/${recent.settled}`
  const showRate = recent.settled >= MIN_RATE
  const next = nextMilestone(current)

  return (
    <>
      <div className="ft-perf">
        <div className="ft-perf-ring">
          <Ring recent={recent} label={t('predictions:perf.ring_label', { hit: correct, n: recent.settled })} />
          <div className="ft-perf-center" aria-hidden="true">
            <span className="ft-perf-rate ft-num">
              {showRate ? <>{Math.round((correct / recent.settled) * 100)}<small>%</small></> : fraction}
            </span>
            <span className="ft-perf-caption">{showRate ? t('predictions:perf.correct_of', { frac: fraction }) : t('predictions:perf.correct')}</span>
          </div>
        </div>

        <div className="ft-perf-body">
          <h4 className="ft-ptitle">{t('predictions:perf.title')}</h4>
          <p className="ft-pnote">{t('predictions:perf.subtitle', { count: recent.settled })}</p>
          <dl className="ft-perf-list">
            <div><dt className="is-exact">{t('predictions:perf.exact')}</dt><dd className="ft-num">{recent.exact}</dd></div>
            <div><dt className="is-outcome">{t('predictions:perf.outcome')}</dt><dd className="ft-num">{recent.outcome}</dd></div>
            <div><dt className="is-wrong">{t('predictions:perf.wrong')}</dt><dd className="ft-num">{recent.wrong}</dd></div>
            <div className="is-total">
              <dt>{t('predictions:perf.avg_base')}</dt>
              <dd className="ft-num">{formatNumber(recent.basePoints / recent.settled, lang, { minimumFractionDigits: 1, maximumFractionDigits: 1 })}</dd>
            </div>
          </dl>
        </div>
      </div>

      <div className="ft-pstreak" role="group" aria-label={t('predictions:streak.title')} title={t('predictions:streak.hint')}>
        <div className={`ft-pstreak-num${lit ? ' is-lit' : ''}`}>
          <span className="ft-num">{current}</span>{t('predictions:streak.current')}
        </div>
        <div className="ft-pstreak-track">
          {next && <div className="ft-pline"><span style={{ width: `${(current / next) * 100}%` }} /></div>}
          <span className="ft-pnote">
            {current === 0 ? t('predictions:streak.none')
              : next ? t('predictions:streak.next', { count: next - current, m: next }) : t('predictions:streak.maxed')}
          </span>
        </div>
        <div className="ft-pstreak-num">
          <span className="ft-num">{longest}</span>{t('predictions:streak.best')}
        </div>
      </div>
    </>
  )
}
