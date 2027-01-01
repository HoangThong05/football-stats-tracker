import { useLayoutEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { PRIVACY } from '../legal'
import { Icon } from './icons'

const SLIDE = { duration: 280, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'both' }

/**
 * Dai thong bao truot ra tu mep duoi dau trang, noi dung phia duoi truot theo. Dai nam trong dong chay cua trang (khong che gi);
 * phan bi day xuong duoc bu bang transform ngay trong khung hinh do nen khong giat (khong tinh layout shift).
 * Tra ve danh sach animation; rong = hien / an ngay (giam chuyen dong, hoac canh CR7 dang phu man hinh).
 */
function slide(el, entering) {
  if (!el.animate || matchMedia('(prefers-reduced-motion: reduce)').matches || document.querySelector('.ft-kick')) return []
  const up = `translateY(-${el.offsetHeight}px)`
  const order = (from, to) => (entering ? [from, to] : [to, from])
  const list = [el.animate(order(
    { transform: up, clipPath: 'inset(100% 0 0 0)', opacity: 0 },
    { transform: 'none', clipPath: 'inset(0)', opacity: 1 },
  ), SLIDE)]
  for (let next = el.nextElementSibling; next; next = next.nextElementSibling) {
    if (getComputedStyle(next).position === 'fixed') continue
    list.push(next.animate(order({ transform: up }, { transform: 'none' }), SLIDE))
  }
  return list
}

/** Nhac xac nhan Dieu khoan / 18+. Khong chan gi: may chu chan thao tac ghi, hop thoai la LegalGate. */
export default function LegalBanner({ show, outstanding, onReview, onDismiss }) {
  const { t } = useTranslation()
  const ref = useRef(null)
  const [mounted, setMounted] = useState(show)
  if (show && !mounted) setMounted(true)

  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return undefined
    const root = document.documentElement
    let alive = true
    const moves = slide(el, show)
    const settle = () => {
      if (!alive) return
      if (show) { moves.forEach((a) => a.cancel()); return }
      // Nut vua bam sap bien mat: dua focus ve nut tai khoan (noi con muc "Xem lai dieu khoan")
      if (el.contains(document.activeElement)) document.querySelector('.ft-user-btn')?.focus({ preventScroll: true })
      setMounted(false)
    }
    if (!show) root.style.overflowAnchor = 'none' // trinh duyet khong tu bu cuon lan nua
    if (moves.length) moves[0].finished.then(settle, () => {})
    else settle()
    return () => {
      alive = false
      moves.forEach((a) => a.cancel())
      root.style.overflowAnchor = ''
    }
  }, [show, mounted])

  if (!mounted) return null
  const onlyPrivacy = outstanding?.length > 0 && outstanding.every((k) => k === PRIVACY)

  return (
    <section ref={ref} className={show ? 'ft-legal-bar' : 'ft-legal-bar is-leaving'} aria-labelledby="ft-legal-bar-title">
      <div className="ft-container ft-legal-bar-row">
        <span className="ft-legal-bar-icon"><Icon name="shield-check" size={20} /></span>
        <div className="ft-legal-bar-text" role="status">
          <strong id="ft-legal-bar-title">{t(onlyPrivacy ? 'account:legal.bar_title_privacy' : 'account:legal.bar_title')}</strong>
          <span>{t('account:legal.bar')}</span>
        </div>
        <div className="ft-legal-bar-actions">
          <button type="button" className="btn btn-sm btn-primary" onClick={onReview}>{t('account:legal.review')}</button>
          <button type="button" className="btn btn-sm ft-legal-bar-later" onClick={onDismiss}>{t('account:legal.later')}</button>
        </div>
        <button type="button" className="ft-legal-bar-x" onClick={onDismiss}
          aria-label={t('account:legal.dismiss')} title={t('account:legal.dismiss')}>
          <Icon name="close" size={16} />
        </button>
      </div>
    </section>
  )
}
