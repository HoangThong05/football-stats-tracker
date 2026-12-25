import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { entryFromHistory, pushEntry, showHomeUrl, tagHistory } from '../../entry'
import { infoPageFromPath, isLegalPage } from '../../infoPages'
import useTheme from '../../useTheme'
import BootScreen from '../BootScreen'

// Tai hong (mat mang, ban deploy moi doi ten file) -> vao app nhu truoc
const InfoPage = lazy(() => import('./InfoPage').catch(() => ({ default: Unavailable })))
const AboutDialog = lazy(() => import('../AboutDialog'))

function Unavailable({ onEnter }) {
  useEffect(() => {
    onEnter()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return null
}

/**
 * /terms, /privacy, /guidelines, /disclaimer khi mo thang bang URL (xem Root.jsx). KHONG goi backend.
 * onLeave({ entry, page }): sang man khac -> App khoi dong va tu qua cong bao tri.
 */
export default function LegalShell({ onLeave }) {
  const { i18n } = useTranslation()
  const [page, setPage] = useState(infoPageFromPath)
  const [theme, setTheme] = useTheme()
  const [showAbout, setShowAbout] = useState(false)
  const lang = i18n.language
  const setLang = (next) => i18n.changeLanguage(typeof next === 'function' ? next(lang) : next)
  const toTop = () => window.scrollTo({ top: 0, behavior: 'instant' })

  const leave = (entry, { info, page: target } = {}) => {
    pushEntry(entry, info)
    toTop()
    onLeave({ entry, page: target })
  }

  const goHome = () => {
    pushEntry('app')
    showHomeUrl()
    toTop()
    onLeave({ entry: 'app', page: 'standings' })
  }

  const openInfo = (next) => {
    if (next === page) toTop()
    else if (isLegalPage(next)) {
      pushEntry('info', next)
      setPage(next)
    } else leave('info', { info: next })
  }

  useEffect(() => {
    tagHistory('info')
    const onPop = (e) => {
      const next = infoPageFromPath()
      if (isLegalPage(next)) setPage(next)
      else {
        toTop()
        onLeave({ entry: entryFromHistory(e.state) })
      }
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [onLeave])

  // Sang trang phap ly khac: bat dau tu dau trang. Lan dau thi de trinh duyet / #muc tu cuon.
  const shownPage = useRef(page)
  useLayoutEffect(() => {
    if (shownPage.current === page) return
    shownPage.current = page
    toTop()
  }, [page])

  return (
    <>
      <Suspense fallback={<BootScreen />}>
        <InfoPage
          page={page}
          display={{ lang, setLang, theme, setTheme }}
          onEnter={(target) => leave('app', { page: target })}
          onHome={goHome}
          onOpenInfo={openInfo}
          onOpenLanding={() => leave('landing')}
          onAbout={() => setShowAbout(true)}
        />
      </Suspense>
      {showAbout && (
        <Suspense fallback={null}>
          <AboutDialog onClose={() => setShowAbout(false)} />
        </Suspense>
      )}
    </>
  )
}
