import { useRef } from 'react'
import { useTranslation } from '../i18n'

// Loi vao kin dao cho admin: phai GO lien tiep du so lan vao bieu tuong trong cua so thoi gian
// ngan thi form dang nhap moi hien. Nguoi thuong bam 1-2 lan khong thay gi -> man hinh nhin
// dung la dang bao tri, khong lo nut dang nhap.
const TAPS_NEEDED = 5
const TAP_WINDOW_MS = 1500

/**
 * Man hinh phu kin khi he thong dang BAO TRI - chan nguoi dung thuong dung app.
 * Admin da dang nhap thi khong thay man nay (App tu bo qua khi vai tro ADMIN). Admin bi
 * dang xuat co the vao lai bang cach go bi mat vao bieu tuong (xem tren).
 */
export default function MaintenanceScreen({ message, onLogin }) {
  const { t } = useTranslation()
  const taps = useRef(0)
  const timer = useRef(null)

  const onIconTap = () => {
    if (!onLogin) return // khong co loi dang nhap (vd dang la nguoi dung thuong da dang nhap)
    taps.current += 1
    clearTimeout(timer.current)
    // Khong go tiep trong TAP_WINDOW_MS -> dem lai tu dau
    timer.current = setTimeout(() => { taps.current = 0 }, TAP_WINDOW_MS)
    if (taps.current >= TAPS_NEEDED) {
      taps.current = 0
      clearTimeout(timer.current)
      onLogin()
    }
  }

  return (
    <div className="ft-maint">
      <div className="ft-maint-card">
        {/* Khong con con tro/tooltip: nhin nhu bieu tuong trang tri, nguoi thuong khong biet
            la bam duoc. Admin go du TAPS_NEEDED lan moi mo dang nhap. */}
        <div className="ft-maint-icon" onClick={onIconTap} aria-hidden="true">🛠️</div>
        <h1 className="ft-maint-title">{t('maint_title')}</h1>
        <p className="ft-maint-msg">{message || t('maint_default_msg')}</p>
      </div>
    </div>
  )
}
