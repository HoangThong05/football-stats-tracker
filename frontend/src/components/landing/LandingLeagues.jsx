import { useTranslation } from 'react-i18next'
import { LEAGUES } from '../../constants'
import { useSeen } from './Reveal'

const REGION = {
  PL: 'landing:leagues.region_england',
  PD: 'landing:leagues.region_spain',
  BL1: 'landing:leagues.region_germany',
  SA: 'landing:leagues.region_italy',
  FL1: 'landing:leagues.region_france',
  CL: 'landing:leagues.region_europe',
}

// Anh 16:9 rieng cua trang gioi thieu (nguon + giay phep: public/images/landing/CREDITS.md)
const art = (code, w) => `/images/landing/league-${code.toLowerCase()}-${w}.webp`

/** Sau giai dau: anh san van dong (tai luoi), ten giai duoi anh; bam vao mo thang bang xep hang cua giai. Khong goi API. */
export default function LandingLeagues({ onSelect }) {
  const { t } = useTranslation()
  const [ref, shown] = useSeen()

  return (
    <section id="ft-land-leagues" className="ft-land-leagues" aria-labelledby="ft-land-leagues-title" tabIndex={-1}>
      <div className="ft-container">
        <div className="ft-land-head">
          <h2 id="ft-land-leagues-title" className="ft-land-h2">{t('landing:leagues.title')}</h2>
          <p className="ft-land-sub">{t('landing:leagues.lead')}</p>
        </div>
        <ul ref={ref} className={shown ? 'ft-land-grid is-shown' : 'ft-land-grid'}>
          {LEAGUES.map((l, i) => (
            <li key={l.code} style={{ '--i': i }}>
              <button type="button" className="ft-land-league" data-league={l.code} onClick={() => onSelect(l.code)}>
                <span className="ft-land-art" aria-hidden="true">
                  <img
                    src={art(l.code, 640)}
                    srcSet={`${art(l.code, 640)} 640w, ${art(l.code, 1120)} 1120w`}
                    sizes="(min-width: 1200px) 400px, (min-width: 992px) 31vw, 47vw"
                    alt=""
                    width="1120"
                    height="630"
                    loading="lazy"
                    decoding="async"
                  />
                </span>
                <span className="ft-land-league-name">{l.name}</span>
                <span className="ft-land-league-region">{t(REGION[l.code])}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
