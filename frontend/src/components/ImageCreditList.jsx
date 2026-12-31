import { useTranslation } from 'react-i18next'
import { IMAGE_CREDITS } from '../imageCredits'

/** Danh sach ghi cong anh Wikimedia Commons: dung chung cho hop thoai Gioi thieu va trang /credits. */
export default function ImageCreditList() {
  const { t } = useTranslation()
  const usedName = (code) => {
    if (code === 'bg') return t('system:credits.used_bg')
    if (code === 'hero') return t('system:credits.used_hero')
    return t('system:credits.used_landing')
  }

  return (
    <ul className="ft-credit-list">
      {IMAGE_CREDITS.map((c) => (
        <li key={c.page} className="ft-credit-item">
          <strong className="ft-credit-subject">{t(c.subject.key, c.subject.values)}</strong>
          <dl className="ft-credit-meta">
            <div>
              <dt>{t('system:credits.author')}</dt>
              <dd>{c.author}</dd>
            </div>
            <div>
              <dt>{t('system:credits.license')}</dt>
              <dd>
                <a href={c.licenseUrl} target="_blank" rel="noopener noreferrer">{c.license}</a>
              </dd>
            </div>
            <div>
              <dt>{t('system:credits.used')}</dt>
              <dd>{c.usedIn.map(usedName).join(', ')}</dd>
            </div>
          </dl>
          <p className="ft-credit-edit">{t(c.edit)}</p>
          <a className="ft-credit-source" href={c.page} target="_blank" rel="noopener noreferrer">
            {c.page.includes('flickr.com') ? t('system:credits.source_flickr') : t('system:credits.source')}
          </a>
        </li>
      ))}
    </ul>
  )
}
