import { isVideoUrl } from '../utils'
import { useTranslation } from 'react-i18next'
import { useDialogA11y } from '../useDialogA11y'
import { Icon } from './icons'

/**
 * Xem anh/video phong to toan man hinh. Bam nen den hoac ✕ hoac Esc de dong.
 * Bam vao chinh anh/video thi khong dong (de con thao tac video).
 */
export default function Lightbox({ url, onClose }) {
  const { t } = useTranslation()
  // Esc, khoa cuon nen, giu focus va tra focus: hook dung chung (mo chong hop thoai khac van dung)
  const ref = useDialogA11y({ open: !!url, onClose })

  if (!url) return null

  return (
    <div ref={ref} className="ft-lightbox" onClick={onClose} role="dialog" aria-modal="true" aria-label={t('common:lightbox.label')}>
      <button type="button" className="ft-lightbox-close" aria-label={t('common:modal.close')} onClick={onClose}>
        <Icon name="close" size={22} />
      </button>
      {isVideoUrl(url) ? (
        <video
          src={url}
          controls
          autoPlay
          className="ft-lightbox-media"
          onClick={(e) => e.stopPropagation()}
        />
      ) : (
        <img src={url} alt="" className="ft-lightbox-media" onClick={(e) => e.stopPropagation()} />
      )}
    </div>
  )
}
