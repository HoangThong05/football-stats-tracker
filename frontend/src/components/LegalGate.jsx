import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { API_BASE, authHeaders } from '../api'
import { explainError, responseError } from '../errors'
import { AGE, PRIVACY, fetchLegalStatus, legalPayload, legalVersionsMatch } from '../legal'
import { toast } from '../ui/toast'
import { Icon } from './icons'
import LegalConsent from './LegalConsent'
import Modal from './Modal'

/**
 * Tai khoan da co con thieu xac nhan: hop thoai mot lan, dong lai thi con dai nhac (van doc, xoa noi dung, bao cao duoc).
 * May chu moi la noi chan thao tac ghi (LegalGateFilter). Hoi may chu MOT lan moi phien dang nhap, khong hoi lap lai.
 */
export default function LegalGate({ token, onLogout }) {
  const { t } = useTranslation()
  const [status, setStatus] = useState(null)
  const [open, setOpen] = useState(true)
  const [value, setValue] = useState({ terms: false, age: false })
  const [error, setError] = useState(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let cancelled = false
    // Loi mang / may chu cu chua co endpoint: khong hoi; may chu van tu chan neu can
    fetchLegalStatus(token).then((s) => { if (!cancelled) setStatus(s) }).catch(() => {})
    return () => { cancelled = true }
  }, [token])

  if (!status?.required || status.outstanding.length === 0) return null

  const onlyPrivacy = status.outstanding.every((k) => k === PRIVACY)
  const submit = async (e) => {
    e.preventDefault()
    if (saving) return
    setError(null)
    if (!legalVersionsMatch(status)) { setError(t('errors:api.legal_version_mismatch')); return }
    setSaving(true)
    try {
      const res = await fetch(`${API_BASE}/auth/legal/accept`, {
        method: 'POST',
        headers: { ...authHeaders(token), 'Content-Type': 'application/json' },
        body: JSON.stringify(legalPayload(status, value)),
      })
      if (!res.ok) throw await responseError(res)
      setStatus(await res.json())
      toast.success(t('account:legal.saved'))
    } catch (err) {
      setError(explainError(err, t))
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <div className="ft-legal-bar" role="status">
        <Icon name="alert" size={17} />
        <span>{t('account:legal.bar')}</span>
        <button type="button" className="btn btn-sm btn-primary" onClick={() => setOpen(true)}>{t('account:legal.review')}</button>
      </div>
      {open && (
        <Modal onClose={() => setOpen(false)} label={t('account:legal.gate_title')} size="md">
          <div className="ft-card ft-auth">
            <div className="ft-auth-head" data-bs-theme="dark">
              <div className="ft-auth-icon"><Icon name="lock" size={24} /></div>
              <h2 className="ft-auth-title">{t('account:legal.gate_title')}</h2>
              <p className="ft-auth-sub">{t(onlyPrivacy ? 'account:legal.gate_privacy' : 'account:legal.gate_lead')}</p>
            </div>
            <form onSubmit={submit} className="d-flex flex-column gap-3">
              <LegalConsent needed={status.outstanding} value={value} onChange={setValue} />
              {error && <div className="alert alert-danger ft-auth-alert" role="alert">{error}</div>}
              <button type="submit" className="btn btn-primary ft-auth-submit" disabled={saving} aria-busy={saving}>
                {saving ? t('account:auth.submitting') : t(onlyPrivacy ? 'account:legal.understood' : 'account:legal.confirm')}
              </button>
            </form>
            {status.outstanding.includes(AGE) && <p className="ft-auth-sub mt-3 mb-0">{t('account:legal.under_18')}</p>}
            <div className="ft-auth-foot d-flex justify-content-center flex-wrap gap-3">
              <button type="button" className="btn btn-link ft-auth-link" onClick={() => setOpen(false)}>{t('account:legal.later')}</button>
              <button type="button" className="btn btn-link ft-auth-link" onClick={onLogout}>{t('account:legal.logout')}</button>
            </div>
          </div>
        </Modal>
      )}
    </>
  )
}
