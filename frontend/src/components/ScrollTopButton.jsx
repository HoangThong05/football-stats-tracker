import { useEffect, useState } from 'react'
import { useTranslation } from '../i18n'
import { Icon } from './icons'

/**
 * Nut noi "len dau trang", chi hien khi da cuon xuong kha xa. Bam thi cuon muot len dau.
 * Dat cao hon nut cup (StatueDrawer) o goc phai duoi de khong de len nhau.
 */
export default function ScrollTopButton() {
  const { t } = useTranslation()
  const [show, setShow] = useState(false)

  useEffect(() => {
    const onScroll = () => setShow(window.scrollY > 600)
    window.addEventListener('scroll', onScroll, { passive: true })
    onScroll()
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  if (!show) return null

  return (
    <button
      type="button"
      className="ft-scrolltop"
      aria-label={t('scroll_top')}
      title={t('scroll_top')}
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
