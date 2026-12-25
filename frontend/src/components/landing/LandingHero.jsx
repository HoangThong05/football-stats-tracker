import { useTranslation } from 'react-i18next'
import { ART_MOBILE_MEDIA, STADIUM } from '../../stadiumArt'

const BASE = '/images/landing'
const NARROW = '(max-width: 991.98px)'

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
 * Hero dien anh. Cac lop tu sau ra truoc: san van dong (mo nhe - do sau truong anh) -> quang den pha sau lung ->
 * bong do theo dang nguoi -> tia nuoc (hoa "lighten") -> bong do tren mat san -> cau thu + bong (mat na, dac) -> suong gan -> chu.
 * Chuyen dong: mot lan luc vao trang, chi opacity / transform; khong theo con tro, khong lap.
 */
export default function LandingHero({ signedIn, onEnter, onRegister }) {
  const { t } = useTranslation()
  return (
    <section className="ft-land-hero" data-bs-theme="dark" aria-labelledby="ft-land-title">
      <div className="ft-land-scene" aria-hidden="true">
        <picture className="ft-land-stadium">
          <source media={ART_MOBILE_MEDIA} srcSet={STADIUM.mobile} />
          <img src={STADIUM.desktop} alt="" decoding="async" />
        </picture>
        <div className="ft-land-backlight" />
        <div className="ft-land-figure">
          <div className="ft-land-cast"><div /></div>
          <KeyVisual layer="spray" />
          <div className="ft-land-shadow" />
          <KeyVisual layer="body" />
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
          <button type="button" className="ft-land-cta" onClick={() => onEnter()}>{t('landing:hero.enter')}</button>
          {!signedIn && (
            <button type="button" className="ft-land-cta is-quiet" onClick={onRegister}>{t('landing:hero.register')}</button>
          )}
        </div>
        {!signedIn && <p className="ft-land-note">{t('landing:hero.note')}</p>}
      </div>
    </section>
  )
}
