import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ART_MOBILE_MEDIA, STADIUM } from '../../stadiumArt'
import HeroWater from './HeroWater'

const BASE = '/images/landing'
const NARROW = '(max-width: 991.98px)'
const REDUCED = '(prefers-reduced-motion: reduce)'
const KICK_DELAY_MS = 600 // tai video sau khi lop nuoc da chay -> khong tranh bang thong / CPU
const KICK_LATEST_MS = 6000 // lop nuoc WebGL khong chay (may yeu, khong co WebGL2) -> van tai video

/** Anh chinh (nguon + quyen su dung: public/images/landing/CREDITS.md). Hai lan ve cung MOT file -> chi tai mot lan. */
function KeyVisual({ layer }) {
  return (
    <picture className={`ft-land-key is-${layer}`}>
      <source media={NARROW} srcSet={`${BASE}/hero-key-mobile-880.webp`} width="880" height="939" />
      <img
        src={`${BASE}/hero-key-1236.webp`}
        srcSet={`${BASE}/hero-key-1236.webp 1236w, ${BASE}/hero-key-1978.webp 1978w`}
        sizes="(min-width: 1200px) 1100px, 82vw"
        width="1236" height="939" alt="" decoding="async" fetchpriority="high"
      />
    </picture>
  )
}

/**
 * Nut "Vao ung dung" (hero, goc tren phai - LandingNav, cuoi trang - LandingFinal): phat chuyen canh cu sut (kickTransition.js) roi moi goi onEnter.
 * Giam chuyen dong, tiet kiem du lieu, video chua tai xong hoac khong phat duoc -> goi onEnter ngay. Moi lan bam chi vao app mot lan.
 */
function useKick(onEnter, figureRef, live, slogan) {
  const [kicking, setKicking] = useState(false)
  const enterRef = useRef(onEnter)
  const state = useRef({ busy: false, loading: false, kick: null, play: null, cancel: null, gone: false })
  useEffect(() => {
    enterRef.current = onEnter
  })

  const load = useCallback(() => {
    const s = state.current
    if (s.loading || window.matchMedia(REDUCED).matches || navigator.connection?.saveData) return
    s.loading = true
    import('./kickTransition').then(async (m) => {
      const kick = await m.loadKick(window.matchMedia(NARROW).matches)
      if (s.gone || s.busy) kick.release()
      else Object.assign(s, { kick, play: m.playKick })
    }).catch(() => {}) // khong tai duoc -> nut van vao thang app
  }, [])

  useEffect(() => {
    const s = state.current
    s.gone = false
    let timer = 0
    const later = () => { timer = setTimeout(load, KICK_LATEST_MS) }
    if (document.readyState === 'complete') later()
    else window.addEventListener('load', later, { once: true })
    return () => {
      s.gone = true
      window.removeEventListener('load', later)
      clearTimeout(timer)
      if (s.cancel) s.cancel() // da vao app thi khong lam gi: lop phu tu mo di
      else s.kick?.release()
      Object.assign(s, { busy: false, loading: false, kick: null, cancel: null })
    }
  }, [load])

  useEffect(() => {
    if (!live) return undefined
    const timer = setTimeout(load, KICK_DELAY_MS)
    return () => clearTimeout(timer)
  }, [live, load])

  const enter = () => {
    const s = state.current
    if (s.busy) return
    s.busy = true
    if (!s.kick || !figureRef.current || window.matchMedia(REDUCED).matches) {
      enterRef.current()
      return
    }
    setKicking(true)
    s.cancel = s.play(s.kick, {
      figure: figureRef.current,
      narrow: window.matchMedia(NARROW).matches,
      slogan,
      onArrive: () => enterRef.current(),
    })
  }
  return { kicking, enter, load }
}

/**
 * Hero dien anh. Cac lop tu sau ra truoc: san van dong (mo nhe - do sau truong anh) -> quang den pha sau lung ->
 * bong do theo dang nguoi -> tia nuoc (hoa "lighten") -> nuoc dong tach tu chinh anh (HeroWater) -> bong do tren mat san -> cau thu + bong (mat na, dac) -> suong gan -> chu.
 * Chuyen dong: mot lan luc vao trang, chi opacity / transform; khong theo con tro. Lap lien tuc duy nhat: HeroWater.
 */
export default function LandingHero({ signedIn, onEnter, onRegister, kickRef }) {
  const { t } = useTranslation()
  // 'static' = anh goc · 'arming' = lop nuoc dong hien chong len · 'live' = da thay han lop nuoc tinh (HeroWater)
  const [water, setWater] = useState('static')
  const figureRef = useRef(null)
  const { kicking, enter, load } = useKick(onEnter, figureRef, water === 'live', t('landing:hero.entrance_slogan'))
  // Thanh dieu huong va nut cuoi trang dung chung mot lan phat (chung khoa chong bam lap)
  useEffect(() => {
    kickRef.current = { enter, load }
  })
  return (
    <section className={`ft-land-hero${kicking ? ' is-kicking' : ''}`} data-bs-theme="dark" aria-labelledby="ft-land-title">
      <div className="ft-land-scene" aria-hidden="true">
        <picture className="ft-land-stadium">
          <source media={ART_MOBILE_MEDIA} srcSet={STADIUM.mobile} />
          <img src={STADIUM.desktop} alt="" decoding="async" />
        </picture>
        <div className="ft-land-backlight" />
        <div ref={figureRef} className={`ft-land-figure is-water-${water}`}>
          <div className="ft-land-cast"><div /></div>
          <KeyVisual layer="spray" />
          <HeroWater onPhase={setWater} />
          <div className="ft-land-shadow" />
          <KeyVisual layer="body" />
          {/* Cung anh, mat na sat nguoi hon: khong con dai nuoc tinh quanh chan */}
          {water !== 'static' && <KeyVisual layer="tight" />}
        </div>
        <div className="ft-land-grade" />
      </div>

      <div className="ft-container ft-land-hero-body">
        <h1 id="ft-land-title" className="ft-land-title">
          <span>{t('landing:hero.title_l1')}</span>{' '}
          <span>{t('landing:hero.title_l2')}</span>
        </h1>
        <p className="ft-land-lead">{t('landing:hero.lead')}</p>
        <div className="ft-land-actions">
          <button type="button" className="ft-land-cta" onClick={enter} onPointerEnter={load} onFocus={load}>{t('landing:hero.enter')}</button>
          {!signedIn && (
            <button type="button" className="ft-land-cta is-quiet" onClick={onRegister}>{t('landing:hero.register')}</button>
          )}
        </div>
        {!signedIn && <p className="ft-land-note">{t('landing:hero.note')}</p>}
      </div>
    </section>
  )
}
