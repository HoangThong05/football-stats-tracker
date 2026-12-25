import { useTranslation } from 'react-i18next'
import { LEAGUES } from '../constants'
import { IMAGE_CREDITS } from '../imageCredits'

/** Danh sach ghi cong anh Wikimedia Commons: dung chung cho hop thoai Gioi thieu va trang /credits. */
export default function ImageCreditList() {
  const { t } = useTranslation()
  // Ten rieng giu nguyen; ten quoc gia (teamKey) dich theo ngon ngu dang chon
  const subjectOf = ({ key, values }) => t(key, { ...values, team: values.teamKey ? t(values.teamKey) : values.team })
  const leagueName = (code) => {
    if (code === 'bg') return t('system:credits.used_bg')
    if (code === 'landing') return t('system:credits.used_landing')
    return LEAGUES.find((l) => l.code === code)?.name || code
  }

  return (
    <ul className="ft-credit-list">
      {IMAGE_CREDITS.map((c) => (
        <li key={c.page} className="ft-credit-item">
          <strong className="ft-credit-subject">{subjectOf(c.subject)}</strong>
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
              <dd>{c.usedIn.map(leagueName).join(', ')}</dd>
            </div>
          </dl>
          <p className="ft-credit-edit">{t(c.edit)}</p>
          <a className="ft-credit-source" href={c.page} target="_blank" rel="noopener noreferrer">
            {t('system:credits.source')}
          </a>
        </li>
      ))}
    </ul>
  )
}
