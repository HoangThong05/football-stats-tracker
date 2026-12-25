import { useId } from 'react'
import { useTranslation } from 'react-i18next'
import { AGE, PRIVACY, TERMS } from '../legal'

/** Mo tab moi: khong mat nhung gi dang nhap trong form. */
function DocLink({ page, children }) {
  const { t } = useTranslation()
  return (
    <a href={`/${page}`} target="_blank" rel="noopener">
      {children}<span className="visually-hidden"> {t('account:legal.new_tab')}</span>
    </a>
  )
}

/**
 * Hai o xac nhan rieng (18+, Dieu khoan) va loi thong bao Chinh sach quyen rieng tu. Loi thong bao KHONG phai o dong y.
 *
 * @param needed danh sach xac nhan con thieu (status.outstanding)
 * @param value  { terms, age } - luon bat dau bang false
 */
export default function LegalConsent({ needed, value, onChange }) {
  const { t } = useTranslation()
  const uid = useId()
  const box = (key, label, link) => (
    <div className="form-check mb-0">
      <input id={`${uid}-${key}`} className="form-check-input" type="checkbox" required
        checked={value[key]} onChange={(e) => onChange({ ...value, [key]: e.target.checked })} />
      <label className="form-check-label" htmlFor={`${uid}-${key}`}>{label}</label>
      {link}
    </div>
  )
  return (
    <div className="ft-legal" role="group" aria-label={t('account:legal.group')}>
      {needed.includes(AGE) && box('age', t('account:legal.age'))}
      {needed.includes(TERMS) && box('terms', t('account:legal.terms'),
        <div><DocLink page="terms">{t('account:legal.read_terms')}</DocLink></div>)}
      {needed.includes(PRIVACY) && (
        <p className="ft-legal-note">
          {t('account:legal.privacy_note')} <DocLink page="privacy">{t('account:legal.read_privacy')}</DocLink>
        </p>
      )}
    </div>
  )
}
