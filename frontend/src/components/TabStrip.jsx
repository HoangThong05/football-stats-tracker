import { useLayoutEffect, useRef } from 'react'

/**
 * Hang tab cuon ngang duoc (giai dau, muc du lieu).
 *
 * Man hinh hep: tab nam tren MOT hang, vuot ngang de xem het thay vi xuong 2-3 hang.
 * Tab dang chon luon duoc keo vao tam nhin (vd chon "Champions League" o cuoi hang) -
 * chi cuon NGANG trong chinh hang tab, khong lam trang cuon doc.
 *
 * `innerRef` cho phep noi them ref ben ngoai (useSlidingIndicator cua tab giai / tab muc du lieu).
 * Thuoc tinh khac (vd data-league) duoc gan thang len khung tab.
 */
export default function TabStrip({ className, activeKey, label, innerRef, children, ...rest }) {
  const localRef = useRef(null)

  const setRef = (el) => {
    localRef.current = el
    if (typeof innerRef === 'function') innerRef(el)
    else if (innerRef) innerRef.current = el
  }

  useLayoutEffect(() => {
    const el = localRef.current
    const active = el?.querySelector('.active')
    if (!el || !active || el.scrollWidth <= el.clientWidth) return
    const left = active.offsetLeft
    const right = left + active.offsetWidth
    const pad = 24
    if (left - pad < el.scrollLeft) el.scrollLeft = Math.max(0, left - pad)
    else if (right + pad > el.scrollLeft + el.clientWidth) el.scrollLeft = right + pad - el.clientWidth
  }, [activeKey])

  return (
    <div ref={setRef} className={className} role="group" aria-label={label} {...rest}>
      {children}
    </div>
  )
}
