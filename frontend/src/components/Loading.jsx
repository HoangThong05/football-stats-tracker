import { useTranslation } from 'react-i18next'
import LeagueArt, { LeagueTrophy } from './LeagueArt'

/**
 * Khung xuong trong luc tai. Hinh dang theo noi dung sap hien de trang khong nhay khi du lieu ve:
 *   lines (mac dinh) - danh sach / the chung
 *   table            - bang vua pha luoi: hang tieu de + hang so lieu
 *   standings        - khoi tom tat giai + o tim + bang. Phase 8: truyen `league` thi khoi tom tat hien NGAY
 *                      huy hieu + ten giai (biet truoc, khong can du lieu) - chi phan so lieu cho tai.
 *   matches          - nhan nhom + hang tran (nha | ty so | khach)
 */
export default function Loading({ rows, variant = 'lines', league, art = false }) {
  const { t } = useTranslation()
  const n = rows ?? { lines: 6, matches: 6 }[variant] ?? 10
  const list = Array.from({ length: n })

  if (variant === 'lines') {
    return (
      <div className="ft-card p-3" aria-busy="true">
        <span className="visually-hidden">{t('common:loading.default')}</span>
        <div className="d-flex flex-column gap-2 ft-skel">
          {list.map((_, i) => <div key={i} className="ft-skeleton-row" />)}
        </div>
      </div>
    )
  }

  if (variant === 'matches') {
    return (
      <div aria-busy="true">
        <span className="visually-hidden">{t('common:loading.default')}</span>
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
      <span className="visually-hidden">{t('common:loading.default')}</span>
      <div className="ft-skel" aria-hidden="true">
        {variant === 'standings' && (
          <>
            {league ? (
              <div className="ft-league-hero ft-skel-strip ft-skel-hero" data-league={league.code} data-bs-theme="dark">
                {art && <LeagueArt code={league.code} />}
                <span className="ft-league-hero-emblem">{league.short}</span>
                <div className="ft-league-hero-main">
                  <div className="ft-league-hero-title">
                    <span className="ft-league-hero-name">{league.name}</span>
                    <LeagueTrophy code={league.code} />
                  </div>
                  <span className="ft-skel-bar ft-skel-meta" />
                </div>
                <span className="ft-skel-leader" />
              </div>
            ) : (
              <div className="ft-card ft-skel-strip"><span className="ft-skel-bar" /></div>
            )}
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
