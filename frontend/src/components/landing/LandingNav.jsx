import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { handleMenuKeys } from '../../ui/menuKeys'
import DisplayControls from '../DisplayControls'
import FootballMark from '../FootballMark'
import { Icon } from '../icons'

/** Dieu huong trang gioi thieu: trong suot tren hero, thanh dai toi khi cuon. Man hep: lien ket nam trong menu.
    banner: dai bao tri, nam TRONG thanh dinh de day hang thuong hieu xuong thay vi de len no. */
export default function LandingNav({ banner, scrolled, signedIn, display, onSection, onEnter, onEnterIntent, onLogin }) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const triggerRef = useRef(null)
  const panelRef = useRef(null)

  // id phan = "ft-land-<key>" (Landing.jsx cuon toi)
  const links = [
    { key: 'leagues', icon: 'trophy', label: t('landing:nav.leagues') },
    { key: 'analytics', icon: 'standings', label: t('landing:nav.analytics') },
    { key: 'arena', icon: 'target', label: t('landing:nav.predict') },
    { key: 'mini', icon: 'shield', label: t('landing:nav.mini_league') },
    { key: 'community', icon: 'community', label: t('landing:nav.community') },
  ]

  return (
    <header className={scrolled ? 'ft-land-nav is-scrolled' : 'ft-land-nav'} data-bs-theme="dark">
      {banner}
      <div className="ft-container ft-land-nav-row">
        <div className="ft-navbar-brand">
          <span className="ft-ball"><FootballMark size={30} /></span>
          <div className="ft-brand">
            <span className="ft-brand-l1">{t('common:app.name_l1')}</span>{' '}
            <span className="ft-brand-l2">{t('common:app.name_l2')}</span>
          </div>
        </div>

        <nav className="ft-land-links" aria-label={t('common:nav.main_label')}>
          {links.map((l) => (
            <button key={l.key} type="button" className="ft-land-link" onClick={() => onSection(l.key)}>{l.label}</button>
          ))}
        </nav>

        <div className="ft-navbar-tools">
          <DisplayControls {...display} />
          <button type="button" className="ft-login-btn" onClick={signedIn ? onEnter : onLogin}
            onPointerEnter={signedIn ? onEnterIntent : undefined} onFocus={signedIn ? onEnterIntent : undefined}>
            <Icon name={signedIn ? 'ball' : 'user'} size={17} />
            <span>{signedIn ? t('landing:nav.open_app') : t('common:nav.login')}</span>
          </button>
          <div
            className="ft-land-menu ft-user-menu"
            tabIndex={-1}
            onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false) }}
            onKeyDown={(e) => handleMenuKeys(e, { open, close: () => setOpen(false), trigger: triggerRef.current, panel: panelRef.current })}
          >
            <button ref={triggerRef} type="button" className="ft-hbtn" aria-label={t('landing:nav.menu')} title={t('landing:nav.menu')}
              aria-expanded={open} aria-controls="ft-land-menu" onClick={() => setOpen((v) => !v)}>
              <Icon name={open ? 'close' : 'menu'} />
            </button>
            {open && (
              <nav ref={panelRef} id="ft-land-menu" className="ft-user-menu-panel ft-fade" aria-label={t('common:nav.main_label')}>
                {links.map((l) => (
                  <button key={l.key} type="button" className="ft-user-menu-item" onClick={() => { setOpen(false); onSection(l.key) }}>
                    <Icon name={l.icon} size={17} />
                    <span>{l.label}</span>
                  </button>
                ))}
              </nav>
            )}
          </div>
        </div>
      </div>
    </header>
  )
}
