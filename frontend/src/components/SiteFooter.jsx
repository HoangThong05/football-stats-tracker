import { useTranslation } from 'react-i18next'
import { INFO_GROUPS, SUPPORT_EMAIL } from '../infoPages'
import AuthorMark from './AuthorMark'
import FootballMark from './FootballMark'
import { Icon } from './icons'
import InfoLink from './InfoLink'
import SocialLinks from './SocialLinks'

/* Man hinh trong ung dung: khong co URL rieng -> nut, goi handler enterAppAt cua App */
const PRODUCT = [
  { page: 'standings', labelKey: 'common:footer.standings' },
  { page: 'today', labelKey: 'common:nav.today' },
  { page: 'predict', labelKey: 'common:footer.predict' },
  { page: 'leaderboard', labelKey: 'common:nav.leaderboard' },
  { page: 'miniLeague', labelKey: 'common:nav.mini_league' },
  { page: 'forum', labelKey: 'common:nav.forum' },
]

/**
 * Chan trang chung (LP-04): trang gioi thieu, ung dung va cac trang thong tin. Luon toi o ca hai theme, nhu header.
 * Khong goi backend. onStatue / onOpenLanding / note chi co o noi can.
 */
export default function SiteFooter({ current, onEnter, onOpenInfo, onOpenLanding, onAbout, onStatue, note }) {
  const { t } = useTranslation()
  const name = t('common:footer.name')
  return (
    <footer className="ft-footer" data-bs-theme="dark" aria-label={t('common:footer.label')}>
      <div className="ft-container">
        <div className="ft-footer-top">
          <div className="ft-footer-brand">
            <div className="ft-footer-logo">
              <FootballMark size={34} />
              <span>{t('common:app.name_l1')} <b>{t('common:app.name_l2')}</b></span>
            </div>
            <p className="ft-footer-slogan">
              <span>{t('common:footer.slogan_l1')}</span>{' '}
              <span>{t('common:footer.slogan_l2')}</span>
            </p>
            <p className="ft-footer-tagline">{t('common:footer.tagline')}</p>
            <a className="ft-footer-mail" href={`mailto:${SUPPORT_EMAIL}`}><Icon name="mail" size={17} />{SUPPORT_EMAIL}</a>
          </div>

          <div className="ft-footer-links">
            <nav aria-label={t('common:footer.group_product')}>
              <h2>{t('common:footer.group_product')}</h2>
              <ul>
                {PRODUCT.map((p) => (
                  <li key={p.page}><button type="button" onClick={() => onEnter(p.page)}>{t(p.labelKey)}</button></li>
                ))}
              </ul>
            </nav>
            {INFO_GROUPS.map((g) => (
              <nav key={g.titleKey} aria-label={t(g.titleKey)}>
                <h2>{t(g.titleKey)}</h2>
                <ul>
                  {g.pages.map((p) => (
                    <li key={p.key}>
                      <InfoLink page={p.key} onOpen={onOpenInfo} aria-current={p.key === current ? 'page' : undefined}>{t(p.labelKey)}</InfoLink>
                    </li>
                  ))}
                </ul>
              </nav>
            ))}
          </div>

          <div className="ft-footer-author">
            <AuthorMark name={name} />
            <div>
              <strong>{name}</strong>
              <span>{t('common:footer.role')}</span>
            </div>
            <p>{t('common:footer.author_intro')}</p>
            <InfoLink className="ft-footer-more" page="author" onOpen={onOpenInfo}>
              {t('common:footer.author_more')}<Icon name="chevron-right" size={16} />
            </InfoLink>
            <SocialLinks />
          </div>
        </div>

        <div className="ft-footer-end">
          <div className="ft-footer-legal">
            <p>© {new Date().getFullYear()} {t('common:app.name')}</p>
            <p>{t('common:footer.independent')}</p>
          </div>
          <div className="ft-footer-tools">
            {/* F-38: man hinh < 1400px mo tuong 3D tu day (nut noi chi hien khi co le trong) */}
            {onStatue && (
              <button type="button" className="ft-footer-statue" aria-haspopup="dialog" onClick={onStatue}>{t('football:statue.open')}</button>
            )}
            {/* Ghi cong anh (CC BY / CC BY-SA): hop thoai mo nhanh, ban day du o /credits */}
            <button type="button" aria-haspopup="dialog" onClick={onAbout}>{t('system:about.open')}</button>
            {onOpenLanding && <button type="button" onClick={onOpenLanding}>{t('landing:nav.reopen')}</button>}
          </div>
          {note && <p className="ft-footer-note">{note}</p>}
        </div>
      </div>
    </footer>
  )
}
