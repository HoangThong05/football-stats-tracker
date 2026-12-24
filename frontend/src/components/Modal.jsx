import { useTranslation } from 'react-i18next'
import { useDialogA11y } from '../useDialogA11y'
import { Icon } from './icons'

/**
 * Hop thoai phu len trang: nen mo, bam ra ngoai hoac nhan Esc de dong.
 *
 * Gom mot cho vi app co nhieu hop thoai (dang nhap, tuong 3D). Esc, khoa cuon nen, giu
 * focus ben trong va tra focus khi dong deu do useDialogA11y lo - dung chung voi cac lop
 * phu khac nen mo chong nhau van dung.
 *
 * Focus dau tien: o nhap dau tien neu co (vd email dang nhap), khong thi nut dau tien.
 *
 * @param {string} label ten hop thoai cho trinh doc man hinh
 * @param {'md'|'lg'} size do rong toi da
 */
export default function Modal({ onClose, label, size = 'md', children }) {
  const { t } = useTranslation()
  const panelRef = useDialogA11y({
    onClose,
    initialFocus: 'input:not([type="hidden"]), select, textarea',
  })

  return (
    <div className="ft-modal" role="dialog" aria-modal="true" aria-label={label}>
      <div className="ft-modal-backdrop" onClick={onClose} />

      <div ref={panelRef} className={`ft-modal-panel ft-modal-${size} ft-dialog-in`}>
        <button
          type="button"
          className="ft-modal-close"
          onClick={onClose}
          aria-label={t('common:modal.close')}
          title={t('common:modal.close')}
        >
          <Icon name="close" size={18} />
        </button>

        {children}
      </div>
    </div>
  )
}
