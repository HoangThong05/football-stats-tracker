import { useTranslation } from 'react-i18next'
import ImageCreditList from './ImageCreditList'
import Modal from './Modal'

/**
 * Hop thoai Gioi thieu + muc "Ghi cong hinh anh" (Phase 8, owner 2026-12-23).
 *
 * Ghi cong day du cho moi anh Stadium Elite (tac gia, link anh goc, giay phep, thong bao da chinh sua) nam o DAY,
 * khong ghi chu len anh giai dau / nen trang / chan trang. Mo tu nut o chan trang. Tai luoi (khong nam trong bundle chinh).
 */
export default function AboutDialog({ onClose }) {
  const { t } = useTranslation()

  return (
    <Modal onClose={onClose} label={t('system:about.title')} size="lg">
      <div className="ft-about">
        <h2 className="ft-about-title">{t('system:about.title')}</h2>
        <p>{t('system:about.body')}</p>

        <section className="ft-about-credits" aria-labelledby="ft-image-credits">
          <h3 id="ft-image-credits" className="ft-about-subtitle">{t('system:credits.title')}</h3>
          <p>{t('system:credits.ai_league')}</p>
          <p>{t('system:credits.ai_stadium')}</p>
          <p>{t('system:credits.trophy_fl1')}</p>
          <p>{t('system:credits.intro')}</p>
          <ImageCreditList />
          <p className="ft-about-note">{t('system:credits.disclaimer')}</p>
          <p className="ft-about-note">{t('system:credits.players_note')}</p>
        </section>
      </div>
    </Modal>
  )
}
