import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { isGoingBack } from '../../scroll'
import { useSlidingIndicator } from '../../useSlidingIndicator'
import { Icon } from '../icons'

const TABS = [
  { key: 'overview', icon: 'user', labelKey: 'social:tabs.overview' },
  { key: 'stats', icon: 'target', labelKey: 'social:tabs.stats' },
  { key: 'achievements', icon: 'medal', labelKey: 'social:tabs.achievements' },
  { key: 'activity', icon: 'history', labelKey: 'social:tabs.activity' },
  { key: 'friends', icon: 'community', labelKey: 'social:tabs.friends' },
]
const lastTab = new Map() // ho so -> tab luc roi di

/** Mo ho so thi bat dau o Tong quan; bam "Quay lai" ve ho so thi dung tab cu, de do cuon da nho con dung cho. */
export function useProfileTab(profileKey) {
  const [tab, setTab] = useState(() => (isGoingBack() && lastTab.get(profileKey)) || 'overview')
  return [tab, (next) => {
    lastTab.set(profileKey, next)
    setTab(next)
  }]
}

/** Thanh 5 tab cua ho so. Mui ten / Home / End chuyen tab (mau tablist cua WAI-ARIA). */
export default function ProfileTabs({ tab, onChange }) {
  const { t, i18n: { language } } = useTranslation()
  const ref = useSlidingIndicator(`${tab}-${language}`)

  const onKeyDown = (e) => {
    const i = TABS.findIndex((x) => x.key === tab)
    const next = { ArrowRight: i + 1, ArrowLeft: i - 1 + TABS.length, Home: 0, End: TABS.length - 1 }[e.key]
    if (next == null) return
    e.preventDefault()
    const { key } = TABS[next % TABS.length]
    onChange(key)
    document.getElementById(`ft-ptab-${key}`)?.focus()
  }

  return (
    <div ref={ref} className="ft-view-tabs ft-profile-tabs" role="tablist" aria-label={t('social:tabs.label')} onKeyDown={onKeyDown}>
      {TABS.map((x) => (
        <button
          key={x.key}
          id={`ft-ptab-${x.key}`}
          type="button"
          role="tab"
          aria-selected={x.key === tab}
          aria-controls="ft-ppanel"
          tabIndex={x.key === tab ? 0 : -1}
          className={`ft-vtab${x.key === tab ? ' active' : ''}`}
          onClick={() => onChange(x.key)}
        >
          <Icon name={x.icon} size={17} />
          {t(x.labelKey)}
        </button>
      ))}
    </div>
  )
}

export function ProfilePanel({ tab, children }) {
  return (
    <div key={tab} id="ft-ppanel" className="ft-card ft-ppanel" role="tabpanel" aria-labelledby={`ft-ptab-${tab}`}>
      {children}
    </div>
  )
}
