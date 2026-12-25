import { useEffect, useRef, useState } from 'react'

/** true tu lan DAU phan tu toi gan khung nhin (rootMargin), roi thoi theo doi. */
export function useSeen(rootMargin = '0px 0px -8% 0px') {
  const ref = useRef(null)
  const [seen, setSeen] = useState(() => typeof IntersectionObserver === 'undefined')
  useEffect(() => {
    if (seen || !ref.current) return undefined
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) setSeen(true)
    }, { rootMargin })
    io.observe(ref.current)
    return () => io.disconnect()
  }, [seen, rootMargin])
  return [ref, seen]
}

/**
 * Hien MOT lan khi cuon toi (opacity + transform, landing-sections.css). from = huong di vao: 'up' | 'left' | 'right'.
 * Chuyen dong rieng cua component ben trong (buc vinh danh, Top 3...) cung doi toi luc nay moi chay.
 */
export default function Reveal({ from = 'up', className = '', children, ...rest }) {
  const [ref, seen] = useSeen()
  return (
    <div ref={ref} className={`ft-land-reveal is-from-${from}${seen ? ' is-shown' : ''} ${className}`} {...rest}>
      {children}
    </div>
  )
}

/** Chi dung noi dung nang (anh cau thu, anh giai) khi sap cuon toi; className phai giu san chieu cao -> khong xo lech trang. */
export function NearView({ className, children }) {
  const [ref, near] = useSeen('600px 0px')
  return <div ref={ref} className={className}>{near ? children : null}</div>
}
