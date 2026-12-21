import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from '../i18n'
import { toast } from '../ui/toast'
import { computeStreaks, nextMilestone, reachedMilestone } from '../streaks'
import { Icon } from './icons'

// Moc cao nhat da an mung tren may nay -> khong mung lai cung mot moc moi lan mo ho so.
const CELEBRATED_KEY = 'ft_streak_celebrated'

/**
 * The "Chuoi du doan dung" tren trang Ho so.
 *
 * @param points diem cac du doan DA CHAM, xep CU -> MOI (ho so cong khai: pointsTimeline; ho so cua minh:
 *               lay tu /predictions/mine ma trang Ho so da tai). Mang phai giu nguyen tham chieu giua cac lan ve.
 *
 * Tinh toan hoan toan o client tu du lieu da co -> khong them truy van/polling nao,
 * khong dung them compute cua DB. celebrate=true (ho so cua minh) thi ban phao giay +
 * toast khi chuoi cham mot moc MOI.
 */
export default function StreakCard({ points: series, celebrate = false }) {
  const { t } = useTranslation()
  const { current, longest } = useMemo(() => computeStreaks(series || []), [series])

  const [burst, setBurst] = useState(false)
  const timerRef = useRef(null)
  useEffect(() => {
    if (!celebrate || !series) return undefined
    const reached = reachedMilestone(current)
    if (!reached) return undefined
    let prev = 0
    try { prev = parseInt(localStorage.getItem(CELEBRATED_KEY) || '0', 10) || 0 } catch { /* che do rieng tu */ }
    if (reached > prev) {
      try { localStorage.setItem(CELEBRATED_KEY, String(reached)) } catch { /* che do rieng tu */ }
      setBurst(true)
      toast.success(t('streak_toast').replace('{m}', reached))
      clearTimeout(timerRef.current)
      timerRef.current = setTimeout(() => setBurst(false), 2200)
    }
    return () => clearTimeout(timerRef.current)
  }, [celebrate, series, current, t])

  // Chua tai xong, hoac chua co du doan da cham nao -> khong hien (tranh the trong tron)
  if (!series || series.length === 0) return null

  const next = nextMilestone(current)
  const base = reachedMilestone(current)
  const pct = next ? Math.round(((current - base) / (next - base)) * 100) : 100

  return (
    <div className={`ft-card p-3 mb-3 ft-streak-card${burst ? ' ft-streak-pop' : ''}`}>
      {burst && (
        <div className="ft-confetti" aria-hidden="true">
          {Array.from({ length: 28 }).map((_, i) => (
            <span
              key={i}
              className="ft-confetti-bit"
              style={{
                left: `${Math.random() * 100}%`,
                animationDelay: `${Math.random() * 0.4}s`,
                fontSize: `${12 + Math.random() * 14}px`,
              }}
            >
              {['⚽', '🔥', '🎉', '✨'][i % 4]}
            </span>
          ))}
        </div>
      )}

      <div className="ft-section-title mb-2">
        <Icon name="flame" size={16} />
        {t('streak_title')}
      </div>

      <div className="ft-streak-pair">
        <div className={`ft-streak-cell${current > 0 ? ' is-on' : ''}`}>
          <span className="ft-num ft-streak-num">
            <Icon name="flame" size={22} className="ft-streak-flame" />
            {current}
          </span>
          <span className="ft-streak-label">{t('streak_current')}</span>
        </div>
        <div className="ft-streak-cell">
          <span className="ft-num ft-streak-num">
            <Icon name="trophy" size={20} className="ft-streak-flame" />
            {longest}
          </span>
          <span className="ft-streak-label">{t('streak_best')}</span>
        </div>
      </div>

      {current === 0 ? (
        <div className="text-secondary small mt-2">{t('streak_none')}</div>
      ) : next ? (
        <div className="mt-2">
          <div className="ft-streak-bar"><span style={{ width: `${pct}%` }} /></div>
          <div className="text-secondary small mt-1">
            {t('streak_next')
              .replace('{n}', next - current)
              .replace('{unit}', t('streak_matches'))
              .replace('{m}', next)}
          </div>
        </div>
      ) : (
        <div className="text-secondary small mt-2">{t('streak_maxed')}</div>
      )}

      <div className="ft-streak-hint">{t('streak_hint')}</div>
    </div>
  )
}
