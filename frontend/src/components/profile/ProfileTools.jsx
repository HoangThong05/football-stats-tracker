import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Icon } from '../icons'
import PlayerCardDialog from './PlayerCardDialog'
import ShareProfileDialog from './ShareProfileDialog'

/**
 * Hai nut The nguoi choi + Chia se, chung cho ho so cua minh va ho so nguoi khac.
 *
 * @param card du lieu the (xem PlayerCardDialog); null = chua tai xong; bo trong = khong co the (quan tri vien)
 */
export default function ProfileTools({ userId, name, avatarUrl, card }) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(null)
  const close = () => setOpen(null)

  return (
    <>
      {card !== undefined && (
        <button type="button" className="btn btn-sm btn-outline-secondary ft-gcard-btn" disabled={!card} onClick={() => setOpen('card')}>
          <Icon name="card" size={16} /> {t('social:card.title')}
        </button>
      )}
      {userId != null && (
        <button type="button" className="btn btn-sm btn-outline-secondary" aria-label={t('social:share.title')} onClick={() => setOpen('share')}>
          <Icon name="share" size={16} /> {t('social:share.button')}
        </button>
      )}
      {open === 'card' && <PlayerCardDialog name={name} avatarUrl={avatarUrl} {...card} onClose={close} />}
      {open === 'share' && <ShareProfileDialog userId={userId} name={name} onClose={close} />}
    </>
  )
}
