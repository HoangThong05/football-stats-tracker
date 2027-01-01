import { useRef } from 'react'
import { useTranslation } from 'react-i18next'
import usePageMeta from '../../usePageMeta'
import SiteFooter from '../SiteFooter'
import LandingAnalytics from './LandingAnalytics'
import LandingArena from './LandingArena'
import LandingCommunity from './LandingCommunity'
import LandingFinal from './LandingFinal'
import LandingHero from './LandingHero'
import LandingLeagues from './LandingLeagues'
import LandingMiniLeague from './LandingMiniLeague'
import LandingNav from './LandingNav'

/**
 * Trang gioi thieu (LP-02 + LP-03): hero, sau giai dau, phan tich, du doan, Mini League, cong dong, loi moi cuoi trang.
 * App.jsx chi render SAU cong bao tri.
 * Thuan giao dien: khong goi backend, khong dong ho; moi nut goi lai handler cua App.
 */
export default function Landing({ banner, scrolled, signedIn, display, onEnter, onLogin, onRegister, onSelectLeague, onSelectTeam, onAbout, onOpenInfo }) {
  const { t } = useTranslation()
  // /welcome va / la cung mot trang doi voi cong cu tim kiem
  usePageMeta({ description: t('landing:hero.lead'), path: '/' })

  const kickRef = useRef(null) // chuyen canh cu sut do LandingHero giu
  const enterWithKick = () => kickRef.current.enter()
  const loadKick = () => kickRef.current?.load()

  const goTo = (section) => {
    const el = document.getElementById(`ft-land-${section}`)
    if (!el) return
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    el.scrollIntoView({ behavior: calm ? 'auto' : 'smooth' })
    el.focus({ preventScroll: true })
  }

  return (
    <div className="ft-land">
      <LandingNav banner={banner} scrolled={scrolled} signedIn={signedIn} display={display} onSection={goTo} onEnter={enterWithKick} onEnterIntent={loadKick} onLogin={onLogin} />
      <main>
        <LandingHero signedIn={signedIn} onEnter={onEnter} onRegister={onRegister} kickRef={kickRef} />
        <LandingLeagues onSelect={onSelectLeague} />
        <LandingAnalytics onOpenLeague={onSelectLeague} onSelectTeam={onSelectTeam} />
        <LandingArena onOpen={() => onEnter('predict')} />
        <LandingMiniLeague onOpen={() => onEnter('miniLeague')} />
        <LandingCommunity onOpen={() => onEnter('forum')} />
        <LandingFinal signedIn={signedIn} onEnter={enterWithKick} onEnterIntent={loadKick} onRegister={onRegister} />
      </main>
      <SiteFooter onEnter={onEnter} onOpenInfo={onOpenInfo} onAbout={onAbout} note={t('landing:end.ai_note')} />
    </div>
  )
}
