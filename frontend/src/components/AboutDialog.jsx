import { useTranslation } from '../i18n'
import { LEAGUES } from '../constants'
import { IMAGE_CREDITS } from '../imageCredits'
import Modal from './Modal'

/**
 * Hop thoai Gioi thieu + muc "Ghi cong hinh anh" (Phase 8, owner 2026-12-23).
 *
 * Ghi cong day du cho moi anh Stadium Elite (tac gia, link anh goc, giay phep, thong bao da chinh sua) nam o DAY,
 * khong ghi chu len anh giai dau / nen trang / chan trang. Mo tu nut o chan trang. Tai luoi (khong nam trong bundle chinh).
 */
export default function AboutDialog({ onClose }) {
  const { t } = useTranslation()
  const leagueName = (code) => (code === 'bg' ? t('credits_used_bg') : LEAGUES.find((l) => l.code === code)?.name || code)

  return (
    <Modal onClose={onClose} label={t('about_title')} size="lg">
      <div className="ft-about">
        <h2 className="ft-about-title">{t('about_title')}</h2>
        <p>{t('about_body')}</p>

        <section className="ft-about-credits" aria-labelledby="ft-image-credits">
          <h3 id="ft-image-credits" className="ft-about-subtitle">{t('credits_title')}</h3>
          <p>{t('credits_intro')}</p>
          <ul className="ft-credit-list">
            {IMAGE_CREDITS.map((c) => (
              <li key={c.page} className="ft-credit-item">
                <strong className="ft-credit-subject">{c.subject}</strong>
                <dl className="ft-credit-meta">
                  <div>
                    <dt>{t('credits_author')}</dt>
                    <dd>{c.author}</dd>
                  </div>
                  <div>
                    <dt>{t('credits_license')}</dt>
                    <dd>
                      <a href={c.licenseUrl} target="_blank" rel="noopener noreferrer">{c.license}</a>
                    </dd>
                  </div>
                  <div>
                    <dt>{t('credits_used')}</dt>
                    <dd>{c.usedIn.map(leagueName).join(', ')}</dd>
                  </div>
                </dl>
                <p className="ft-credit-edit">{t(c.edit)}</p>
                <a className="ft-credit-source" href={c.page} target="_blank" rel="noopener noreferrer">
                  {t('credits_source')}
                </a>
              </li>
            ))}
          </ul>
          <p className="ft-about-note">{t('credits_disclaimer')}</p>
          <p className="ft-about-note">{t('credits_players_note')}</p>
        </section>
      </div>
    </Modal>
  )
}
