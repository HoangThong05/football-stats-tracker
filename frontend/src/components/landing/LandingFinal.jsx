import { useTranslation } from 'react-i18next'
import { LEAGUES } from '../../constants'
import { STADIUM } from '../../stadiumArt'
import Reveal from './Reveal'

/** Ket: khau hieu thuong hieu tren san dem, sau vet sang mau giai quet len mot lan. */
export default function LandingFinal({ signedIn, onEnter, onEnterIntent, onRegister }) {
  const { t } = useTranslation()
  return (
    <section className="ft-land-final" data-bs-theme="dark" aria-labelledby="ft-land-final-title">
      <img className="ft-land-final-bg" src={STADIUM.desktop} alt="" loading="lazy" decoding="async" />
      <Reveal className="ft-container ft-land-final-body">
        <span className="ft-land-beams" aria-hidden="true">
          {LEAGUES.map((l, i) => <i key={l.code} data-league={l.code} style={{ '--i': i }} />)}
        </span>
        <h2 id="ft-land-final-title" className="ft-land-title">
          <span>{t('common:footer.slogan_l1')}</span>{' '}
          <span>{t('common:footer.slogan_l2')}</span>
        </h2>
        <p className="ft-land-lead">{signedIn ? t('landing:final.text_signed') : t('landing:final.text')}</p>
        <div className="ft-land-actions">
          <button type="button" className="ft-land-cta" onClick={onEnter} onPointerEnter={onEnterIntent} onFocus={onEnterIntent}>{t('landing:hero.enter')}</button>
          {!signedIn && (
            <button type="button" className="ft-land-cta is-quiet" onClick={onRegister}>{t('landing:hero.register')}</button>
          )}
        </div>
      </Reveal>
    </section>
  )
}
