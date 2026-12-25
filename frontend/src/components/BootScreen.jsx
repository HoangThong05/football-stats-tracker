import { useTranslation } from 'react-i18next'

/**
 * Man cho cua trang gioi thieu: noi tiep splash trong index.html (cung mau, cung vong xoay) cho den khi biet trang thai
 * bao tri. Khong lo noi dung trang gioi thieu truoc cong bao tri, khong tai anh, khong goi request nao.
 */
export default function BootScreen() {
  const { t } = useTranslation()
  return (
    <main className="ft-boot" role="status">
      <svg width="54" height="54" viewBox="0 0 50 50" aria-hidden="true">
        <circle cx="25" cy="25" r="20" fill="none" stroke="rgba(255,255,255,0.16)" strokeWidth="5" />
        <path d="M25 5 a20 20 0 0 1 20 20" fill="none" stroke="#22D3C5" strokeWidth="5" strokeLinecap="round" />
      </svg>
      <span>{t('common:loading.slow')}</span>
    </main>
  )
}
