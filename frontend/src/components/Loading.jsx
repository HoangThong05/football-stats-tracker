import { useTranslation } from '../i18n'

/**
 * Khung xuong trong luc tai. Hinh dang theo noi dung sap hien de trang khong nhay khi du lieu ve:
 *   lines (mac dinh) - danh sach / the chung
 *   table            - bang vua pha luoi: hang tieu de + hang so lieu
 *   standings        - dai ten giai + o tim + bang
 *   matches          - nhan nhom + hang tran (nha | ty so | khach)
 */
export default function Loading({ rows, variant = 'lines' }) {
  const { t } = useTranslation()
  const n = rows ?? { lines: 6, matches: 6 }[variant] ?? 10
  const list = Array.from({ length: n })

  if (variant === 'lines') {
    return (
      <div className="ft-card p-3" aria-busy="true">
        <span className="visually-hidden">{t('loading')}</span>
        <div className="d-flex flex-column gap-2 ft-skel">
          {list.map((_, i) => <div key={i} className="ft-skeleton-row" />)}
        </div>
      </div>
    )
  }

  if (variant === 'matches') {
    return (
      <div aria-busy="true">
        <span className="visually-hidden">{t('loading')}</span>
        <div className="ft-skel" aria-hidden="true">
          <span className="ft-skel-bar ft-skel-label" />
          <div className="ft-card">
            {list.map((_, i) => (
              <div key={i} className="ft-skel-match">
                <span className="ft-skel-bar" />
                <span className="ft-skel-bar" />
                <span className="ft-skel-bar" />
              </div>
            ))}
          </div>
        </div>
      </div>
    )
  }

  // ft-skel-season: man hinh nay se co o chon mua -> .ft-view-bar giu san cho cho no (F-64, tabs.css)
  return (
    <div className="ft-skel-season" aria-busy="true">
      <span className="visually-hidden">{t('loading')}</span>
      <div className="ft-skel" aria-hidden="true">
        {variant === 'standings' && (
          <>
            <div className="ft-card ft-skel-strip"><span className="ft-skel-bar" /></div>
            <div className="ft-card ft-skel-search" />
          </>
        )}
        <div className={`ft-card${variant === 'table' ? ' ft-skel-tall' : ''}`}>
          <div className="ft-skel-head" />
          {list.map((_, i) => (
            <div key={i} className="ft-skel-tr">
              <span className="ft-skel-dot" />
              <span className="ft-skel-bar" />
              <span className="ft-skel-bar" />
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
