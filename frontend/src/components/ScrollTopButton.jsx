import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Icon } from './icons'

/**
 * Nut noi "len dau trang", chi hien khi da cuon xuong kha xa. Bam thi cuon muot len dau.
 * Dat cao hon nut cup (StatueDrawer) o goc phai duoi de khong de len nhau.
 */
export default function ScrollTopButton() {
  const { t } = useTranslation()
  const [show, setShow] = useState(false)

  useEffect(() => {
    /*
     * F-38 (Phase 6): chi hien khi da cuon xa (> 600px) VA dang cuon LEN - luc nguoi dung muon quay
     * lai dau trang. Dang doc (cuon xuong) thi an, khong de len bang / o nhap / nut cuoi trang.
     */
    let lastY = window.scrollY
    const onScroll = () => {
      const y = window.scrollY
      if (y <= 600) setShow(false)
      else if (y < lastY - 4) setShow(true)
      else if (y > lastY + 4) setShow(false)
      lastY = y
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    onScroll()
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  if (!show) return null

  return (
    <button
      type="button"
      className="ft-scrolltop"
      aria-label={t('common:scroll.top')}
      title={t('common:scroll.top')}
      onClick={() =>
        window.scrollTo({
          top: 0,
          behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
        })
      }
    >
      <Icon name="arrow-up" size={20} />
    </button>
  )
}
