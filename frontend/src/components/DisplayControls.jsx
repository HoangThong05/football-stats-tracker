import { useId, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Icon } from './icons'
import { handleMenuKeys } from '../ui/menuKeys'

/**
 * Ngon ngu + sang/toi tren header.
 *
 * Man hinh rong: hai nut icon nam thang tren thanh. Dien thoai: gom vao MOT nut "..."
 * mo bang tuy chon, de hang header dinh tren cung con ~56px ma khong mat chuc nang nao.
 * Hai ban cung ton tai trong DOM, CSS chi cho hien mot ban theo be rong man hinh
 * (ban bi an la display:none -> khong nhan focus, trinh doc man hinh bo qua).
 *
 * Khong giu trang thai ngon ngu/giao dien: chi goi lai setter cua App nhu nut cu.
 */
export default function DisplayControls({ lang, setLang, theme, setTheme }) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const triggerRef = useRef(null)
  const panelRef = useRef(null)
  const panelId = `ft-display-${useId().replace(/:/g, '')}`

  const toggleLang = () => setLang((l) => (l === 'vi' ? 'en' : 'vi'))
  const toggleTheme = () => setTheme((th) => (th === 'dark' ? 'light' : 'dark'))
  const langName = t(lang === 'vi' ? 'common:lang.name_vi' : 'common:lang.name_en')

  return (
    <>
      <div className="ft-display-inline">
        <button
          type="button"
          className="ft-hbtn ft-hbtn-text"
          data-ft-action="lang"
          onClick={toggleLang}
          title={t('common:lang.toggle_title')}
          aria-label={`${t('common:lang.toggle_title')} (${langName})`}
        >
          <Icon name="globe" />
          <span>{lang === 'vi' ? 'VI' : 'EN'}</span>
        </button>
        <button
          type="button"
          className="ft-hbtn"
          data-ft-action="theme"
          onClick={toggleTheme}
          title={t('common:theme.toggle_title')}
          aria-label={t('common:theme.toggle_title')}
        >
          <Icon name={theme === 'dark' ? 'sun' : 'moon'} />
        </button>
      </div>

      <div
        className="ft-display-more ft-user-menu"
        tabIndex={-1}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false)
        }}
        onKeyDown={(e) =>
          handleMenuKeys(e, { open, close: () => setOpen(false), trigger: triggerRef.current, panel: panelRef.current })
        }
      >
        <button
          ref={triggerRef}
          type="button"
          className="ft-hbtn"
          aria-label={t('common:display.menu')}
          title={t('common:display.menu')}
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => setOpen((v) => !v)}
        >
          <Icon name="more" />
        </button>
        {open && (
          <div ref={panelRef} id={panelId} className="ft-user-menu-panel ft-display-panel ft-fade">
            <div className="ft-display-row" role="group" aria-label={t('common:lang.label')}>
              <span className="ft-display-row-label">
                <Icon name="globe" size={16} />
                {t('common:lang.label')}
              </span>
              <span className="ft-seg">
                {[['vi', 'VI'], ['en', 'EN']].map(([code, label]) => (
                  <button key={code} type="button" className="ft-seg-btn" aria-pressed={lang === code}
                    onClick={() => setLang(code)}>
                    {label}
                  </button>
                ))}
              </span>
            </div>
            <div className="ft-display-row" role="group" aria-label={t('common:theme.label')}>
              <span className="ft-display-row-label">
                <Icon name={theme === 'dark' ? 'moon' : 'sun'} size={16} />
                {t('common:theme.label')}
              </span>
              <span className="ft-seg">
                {[['light', t('common:theme.light')], ['dark', t('common:theme.dark')]].map(([code, label]) => (
                  <button key={code} type="button" className="ft-seg-btn" aria-pressed={theme === code}
                    onClick={() => setTheme(code)}>
                    {label}
                  </button>
                ))}
              </span>
            </div>
          </div>
        )}
      </div>
    </>
  )
}
