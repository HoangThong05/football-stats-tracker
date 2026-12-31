import { useEffect, useRef, useState } from 'react'

const NARROW = '(max-width: 991.98px)'
const REDUCED = '(prefers-reduced-motion: reduce)'
/** Hero vao xong (landing.css: tia nuoc 380 + 1000 ms) roi moi thay lop nuoc -> khong chong hai chuyen canh */
const ENTRANCE_MS = 1450

function useMedia(query) {
  const [on, setOn] = useState(() => window.matchMedia(query).matches)
  useEffect(() => {
    const mq = window.matchMedia(query)
    const sync = () => setOn(mq.matches)
    sync()
    mq.addEventListener('change', sync)
    return () => mq.removeEventListener('change', sync)
  }, [query])
  return on
}

const wait = (ms) => new Promise((done) => setTimeout(done, ms))

/** Sau khi trang tai xong va trinh duyet ranh: khong tranh bang thong / CPU voi anh hero va nut vao app */
async function whenIdle() {
  if (document.readyState !== 'complete') await new Promise((done) => window.addEventListener('load', done, { once: true }))
  await new Promise((done) => (window.requestIdleCallback ? window.requestIdleCallback(done, { timeout: 1200 }) : setTimeout(done, 200)))
}

/**
 * "San van dong song" (CR7 Cinematic Entrance, goi A): nuoc CO SAN trong anh hero chuyen dong (heroWaterGl.js, WebGL2).
 *
 * - Anh tinh hien ngay nhu cu; phan nay tai sau, loi / cham thi hero van nguyen ven.
 * - Khong co WebGL2, tai hong hoac ve cham -> HeroDroplets (canvas 2D). Giam chuyen dong -> chi anh tinh, khong tai gi.
 * - onPhase: LandingHero doi lop tinh / dong. Roi trang: dung ve, tra lai bo nho GPU.
 */
export default function HeroWater({ onPhase }) {
  const boxRef = useRef(null)
  const still = useMedia(REDUCED)
  const narrow = useMedia(NARROW)
  const [failed, setFailed] = useState(false)
  const [Droplets, setDroplets] = useState(null)

  useEffect(() => {
    if (still || failed) return undefined
    const box = boxRef.current
    let gone = false
    let water = null
    const giveUp = () => {
      if (gone) return
      gone = true
      water?.destroy()
      onPhase('static')
      setFailed(true)
    }
    const run = async () => {
      const entrance = wait(ENTRANCE_MS)
      await whenIdle()
      if (gone) return
      const { createWater } = await import('./heroWaterGl')
      if (gone) return
      const made = await createWater(box, narrow, giveUp)
      if (gone) return made.destroy()
      water = made
      await entrance
      if (gone) return
      onPhase('arming')
      await wait(700)
      if (gone) return
      onPhase('live')
      water.flow()
    }
    run().catch(giveUp)
    return () => {
      gone = true
      water?.destroy()
      onPhase('static')
    }
  }, [still, narrow, failed, onPhase])

  useEffect(() => {
    if (still || !failed || Droplets) return
    import('./HeroDroplets').then((m) => setDroplets(() => m.default)).catch(() => {}) // khong tai duoc -> giu anh tinh
  }, [still, failed, Droplets])

  if (still) return null
  if (failed) return Droplets && <Droplets />
  return <div ref={boxRef} className="ft-land-live" />
}
