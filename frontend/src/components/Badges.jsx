import { BADGE_META } from '../constants'
import { useTranslation } from 'react-i18next'
import BadgeEmblem from './BadgeEmblem'
import { Icon } from './icons'

/**
 * Luoi huy hieu thanh tich (trang ho so va lich su du doan cua minh). Nhan du lieu tu trang cha (controlled)
 * de hero + luoi dung chung mot nguon, va bam "Ghim" cap nhat duoc ca hai.
 *
 * @param badges       danh sach huy hieu (co co earned + featured)
 * @param onSetFeatured (code|null) => void: ghim huy hieu do canh ten, null = bo ghim. Bo trong -> chi xem
 */
export default function Badges({ badges, onSetFeatured }) {
  const { t } = useTranslation()
  if (!badges || badges.length === 0) return null

  const earnedCount = badges.filter((b) => b.earned).length
  // Da dat len truoc (sort on dinh): cum sang o tren, cum muc tieu o duoi
  const ordered = [...badges].sort((a, b) => (b.earned ? 1 : 0) - (a.earned ? 1 : 0))

  return (
    <div className="ft-card p-3 mb-3">
      <div className={`ft-section-title ${onSetFeatured ? 'mb-1' : 'mb-3'}`}>
        <Icon name="medal" size={16} />
        {t('social:profile.badges_title')}{' '}
        <span className="text-secondary ft-num">({earnedCount}/{badges.length})</span>
      </div>
      {onSetFeatured && <p className="text-secondary small mb-3">{t('predictions:badge.pick_hint')}</p>}
      <div className="ft-badge-grid">
        {ordered.map((b) => {
          const meta = BADGE_META[b.code]
          if (!meta) return null
          return <BadgeCard key={b.code} badge={b} meta={meta} t={t} onSetFeatured={onSetFeatured} />
        })}
      </div>
    </div>
  )
}

/*
 * Mot the huy hieu. Phase 8 Package 3: bo hieu ung nghieng 3D theo con tro (quy tac V3: khong hieu ung theo chuot);
 * khien SVG chung (BadgeEmblem) thay emoji. Da dat: vien vang; chua dat: xam + thanh tien do.
 */
function BadgeCard({ badge, meta, t, onSetFeatured }) {
  const pct = Math.min(100, Math.round((badge.progress / badge.target) * 100))

  return (
    <div className={`ft-badge${badge.earned ? ' earned' : ''}${badge.featured ? ' featured' : ''}`}>
      <BadgeEmblem code={badge.code} size={48} earned={badge.earned} className="ft-badge-icon" />
      <div className="ft-badge-body">
        <div className="ft-badge-title">
          {t(meta.titleKey)}
          {badge.earned && (
            <span className="ft-badge-check" title={t('predictions:badge.earned')}>
              <Icon name="check" size={12} title={t('predictions:badge.earned')} />
            </span>
          )}
        </div>
        <div className="ft-badge-desc">{t(meta.descKey)}</div>

        {/* Da dat thi bo thanh tien do "x/y" cho gon; chua dat moi hien de biet con bao xa */}
        {!badge.earned ? (
          <>
            <div className="ft-badge-progress-track">
              <div className="ft-badge-progress-fill" style={{ width: `${pct}%` }} />
            </div>
            <div className="ft-badge-desc ft-num">
              {badge.progress}/{badge.target}
            </div>
          </>
        ) : (
          onSetFeatured && (
            <button
              type="button"
              className={`ft-badge-pin${badge.featured ? ' active' : ''}`}
              aria-pressed={badge.featured}
              onClick={() => onSetFeatured(badge.featured ? null : badge.code)}
            >
              <Icon name="pin" size={13} />
              {badge.featured ? t('predictions:badge.pinned') : t('predictions:badge.pin')}
            </button>
          )
        )}
      </div>
    </div>
  )
}
