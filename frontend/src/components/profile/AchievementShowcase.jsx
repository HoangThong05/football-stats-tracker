import { useTranslation } from 'react-i18next'
import { BADGE_META } from '../../constants'
import { formatDate } from '../../i18n/format'
import BadgeEmblem from '../BadgeEmblem'
import EmptyState from '../EmptyState'
import { Icon } from '../icons'

/**
 * Tab Thanh tich: danh hieu Nhat tuan, huy hieu da dat, huy hieu dang huong toi. Chi trinh bay - dieu kien va tien do do
 * backend quyet dinh.
 *
 * @param weeklyWins   so lan Nhat tuan
 * @param champions    [{ weekStart, points }] cac lan gan day; backend cu khong tra ve o ho so nguoi khac
 * @param onSetFeatured (code|null) => void: ghim canh ten. Bo trong = ho so nguoi khac: chi xem huy hieu DA dat
 */
export default function AchievementShowcase({ badges, weeklyWins, champions, onSetFeatured }) {
  const { t, i18n: { language: lang } } = useTranslation()
  const known = (badges || []).filter((b) => BADGE_META[b.code])
  const earned = known.filter((b) => b.earned).sort((a, b) => Number(b.featured) - Number(a.featured))
  const locked = onSetFeatured ? known.filter((b) => !b.earned) : []

  if (!weeklyWins && earned.length === 0 && locked.length === 0) {
    return <EmptyState icon="medal">{t('social:achieve.empty')}</EmptyState>
  }

  return (
    <>
      {weeklyWins > 0 && (
        <section className="ft-psec ft-champ">
          <Icon name="trophy" size={26} className="ft-champ-icon" />
          <div>
            <h4 className="ft-ptitle">{t('social:achieve.weekly_title', { count: weeklyWins })}</h4>
            {champions?.length > 0 ? (
              <ul className="ft-champ-list">
                {champions.map((c) => (
                  <li key={c.weekStart}>
                    {t('social:achieve.week_of', { date: formatDate(c.weekStart, lang) })}
                    <span className="ft-num">{t('social:achieve.week_points', { count: c.points })}</span>
                  </li>
                ))}
              </ul>
            ) : <p className="ft-pnote">{t('social:achieve.weekly_note')}</p>}
          </div>
        </section>
      )}

      {earned.length > 0 && (
        <section className="ft-psec">
          <h4 className="ft-ptitle">
            {t('social:pub.badges')} <span className="ft-pcount ft-num">{onSetFeatured ? `${earned.length}/${known.length}` : earned.length}</span>
          </h4>
          {onSetFeatured && <p className="ft-pnote">{t('predictions:badge.pick_hint')}</p>}
          <ul className="ft-trophies">
            {earned.map((b) => (
              <li key={b.code} className={b.featured ? 'is-featured' : undefined}>
                <BadgeEmblem code={b.code} size={64} />
                <span className="ft-trophy-name">{t(BADGE_META[b.code].titleKey)}</span>
                <span className="ft-pnote">{t(BADGE_META[b.code].descKey)}</span>
                {onSetFeatured ? (
                  <button type="button" className={`ft-badge-pin${b.featured ? ' active' : ''}`} aria-pressed={b.featured}
                    onClick={() => onSetFeatured(b.featured ? null : b.code)}>
                    <Icon name="pin" size={13} />
                    {b.featured ? t('predictions:badge.pinned') : t('predictions:badge.pin')}
                  </button>
                ) : b.featured && <span className="ft-trophy-tag"><Icon name="pin" size={12} /> {t('social:achieve.featured')}</span>}
              </li>
            ))}
          </ul>
        </section>
      )}

      {locked.length > 0 && (
        <section className="ft-psec">
          <h4 className="ft-ptitle">{t('social:achieve.next')}</h4>
          <ul className="ft-targets">
            {locked.map((b) => (
              <li key={b.code}>
                <BadgeEmblem code={b.code} size={36} earned={false} />
                <div>
                  <span className="ft-trophy-name">{t(BADGE_META[b.code].titleKey)}</span>
                  <span className="ft-pnote">{t(BADGE_META[b.code].descKey)}</span>
                  <span className="ft-pline" aria-hidden="true"><span style={{ width: `${Math.min(100, (b.progress / b.target) * 100)}%` }} /></span>
                </div>
                <span className="ft-num">{b.progress}/{b.target}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  )
}
