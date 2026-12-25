import { useRef } from 'react'
import { useTranslation } from 'react-i18next'
import FootballMark from './FootballMark'
import { Icon } from './icons'
import InfoLink from './InfoLink'
import { INFO_PAGES, isLegalPage } from '../infoPages'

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
export default function MaintenanceScreen({ message, onLogin, onOpenInfo }) {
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
    /* Bang toi co dinh o ca hai theme (nhu header / ticker): data-bs-theme de token doc bo mau toi */
    <main className="ft-maint" data-bs-theme="dark">
      <div className="ft-maint-card">
        <div className="ft-maint-brand">
          <FootballMark size={26} />
          <span>{t('common:app.name')}</span>
        </div>
        {/* Khong con con tro/tooltip: nhin nhu bieu tuong trang tri, nguoi thuong khong biet
            la bam duoc. Admin go du TAPS_NEEDED lan moi mo dang nhap. */}
        <div className="ft-maint-icon" onClick={onIconTap} aria-hidden="true">
          <Icon name="wrench" size={34} />
        </div>
        <h1 className="ft-maint-title">{t('system:maint.title')}</h1>
        <p className="ft-maint-msg">{message || t('system:maint.default_msg')}</p>
        {/* Bon trang phap ly doc duoc ca khi bao tri (infoPages.js) */}
        <nav className="ft-maint-legal" aria-label={t('common:footer.group_legal')}>
          {INFO_PAGES.filter((p) => isLegalPage(p.key)).map((p) => (
            <InfoLink key={p.key} page={p.key} onOpen={onOpenInfo}>{t(p.labelKey)}</InfoLink>
          ))}
        </nav>
      </div>
    </main>
  )
}
