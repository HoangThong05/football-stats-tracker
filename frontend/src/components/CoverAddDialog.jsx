import { useTranslation } from '../i18n'
import { useDialogA11y } from '../useDialogA11y'
import { Icon } from './icons'

/**
 * Hop chon anh bia kieu Discord: 2 o - "Tai len anh" va "Chon GIF".
 * Chi mo khi Giphy da bat (co key); chua co GIF thi CoverUpload mo thang hop chon file.
 */
export default function CoverAddDialog({ title, onUpload, onGif, onClose }) {
  const { t } = useTranslation()
  const ref = useDialogA11y({ onClose })
  return (
    <div className="ft-gif-overlay" onClick={onClose}>
      <div ref={ref} className="ft-cover-dialog ft-dialog-in" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true"
        aria-label={title || t('cover_pick_title')}>
        <div className="ft-cover-dialog-head">
          <span className="fw-bold">{title || t('cover_pick_title')}</span>
          <button type="button" className="ft-gif-close" aria-label={t('modal_close')} onClick={onClose}>
            <Icon name="close" size={16} />
          </button>
        </div>

        <div className="ft-cover-dialog-cards">
          <button type="button" className="ft-cover-card" onClick={onUpload}>
            <span className="ft-cover-card-icon"><Icon name="image" size={30} /></span>
            <span>{t('cover_pick_upload')}</span>
          </button>
          <button type="button" className="ft-cover-card" onClick={onGif}>
            <span className="ft-cover-card-badge" aria-hidden="true">GIF</span>
            <span>{t('cover_pick_gif')}</span>
          </button>
        </div>

        <p className="ft-cover-dialog-note">{t('cover_pick_note')}</p>
      </div>
    </div>
  )
}
