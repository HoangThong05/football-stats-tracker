import { useState } from 'react'
import { API_BASE, authHeaders } from '../api'
import { explainError, responseError } from '../errors'
import { useTranslation } from 'react-i18next'
import { Icon } from './icons'

/**
 * Doi mat khau khi dang dang nhap.
 *
 * Doi xong backend vo hieu MOI token da phat - ke ca token cua chinh tab nay - roi
 * tra ve token moi. Phai giao token do cho App qua onTokenRenewed, khong thi nguoi
 * vua doi mat khau se bi dang xuat ngay tai cho.
 *
 * Chi hoi "mat khau hien tai" khi CA HAI dieu sau dung:
 *   - tai khoan da tung tu dat mat khau (hasPassword)
 *   - phien nay dang nhap bang mat khau, khong phai bang nut Google (!viaGoogle)
 *
 * Thieu ve viaGoogle la sai o cho: mot tai khoan dang ky bang email tu lau, nay dang
 * nhap bang nut Google, van bi doi mat khau ma nguoi dung khong he go lan nao trong
 * phien do - va rat co the khong con nho.
 */
export default function ChangePassword({ token, hasPassword, viaGoogle, onTokenRenewed }) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [show, setShow] = useState(false)
  const [error, setError] = useState(null)
  const [done, setDone] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  const hoiMatKhauCu = hasPassword && !viaGoogle

  const errMap = {
    wrong_current_password: t('account:pw.wrong_current'),
    password_too_short: t('account:pw.too_short'),
    rate_limited: t('account:auth.rate_limited'),
  }

  const reset = () => {
    setCurrentPassword('')
    setNewPassword('')
    setConfirmPassword('')
    setError(null)
    setShow(false)
  }

  const submit = async (e) => {
    e.preventDefault()
    setError(null)

    if (newPassword !== confirmPassword) {
      setError(t('account:auth.password_mismatch'))
      return
    }

    setSubmitting(true)
    try {
      const res = await fetch(`${API_BASE}/auth/change-password`, {
        method: 'POST',
        headers: { ...authHeaders(token), 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword, newPassword }),
      })
      if (!res.ok) throw await responseError(res)
      const data = await res.json()
      onTokenRenewed(data.token, data.email, data.role, data.hasPassword, data.viaGoogle)
      reset()
      setOpen(false)
      setDone(true)
    } catch (err) {
      setError(explainError(err, t, errMap))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="ft-account-row">
      <div className="d-flex align-items-center gap-3">
        <div className="flex-grow-1" style={{ minWidth: 0 }}>
          <div className="small fw-medium">
            <Icon name="lock" size={15} className="me-1 ft-icon-inline" />
            {hoiMatKhauCu ? t('account:pw.title') : t('account:pw.title_set')}
          </div>
          {/* Cau giai thich dai chi hien khi mo ra - gap lai thi no chiem cho vo ich */}
          {!open && (
            <div className="text-secondary small text-truncate">
              {hoiMatKhauCu ? t('account:pw.row_hint') : t('account:pw.row_hint_google')}
            </div>
          )}
        </div>
        <button type="button" className="btn btn-sm btn-outline-secondary flex-shrink-0"
          onClick={() => { setOpen((v) => !v); setDone(false); reset() }}>
          {open ? t('account:pw.cancel') : t('account:pw.open')}
        </button>
      </div>

      {done && !open && (
        <div className="text-success small mt-2">{t('account:pw.done')}</div>
      )}

      {open && (
        <form onSubmit={submit} className="d-flex flex-column gap-3 mt-3">
          <p className="text-secondary small mb-0">
            {hoiMatKhauCu ? t('account:pw.subtitle') : t('account:pw.subtitle_set')}
          </p>
          {hoiMatKhauCu && (
            <div>
              <label className="form-label small fw-medium">{t('account:pw.current')}</label>
              <input type={show ? 'text' : 'password'} className="form-control"
                value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)}
                required autoFocus />
            </div>
          )}

          <div>
            <label className="form-label small fw-medium">{t('account:pw.new')}</label>
            <div className="input-group">
              <input type={show ? 'text' : 'password'} className="form-control"
                placeholder={t('account:auth.password_placeholder_register')}
                value={newPassword} onChange={(e) => setNewPassword(e.target.value)}
                required minLength={6} autoFocus={!hoiMatKhauCu} />
              <button type="button" className="btn btn-outline-secondary ft-auth-eye"
                aria-label={show ? t('common:hide.password') : t('common:show.password')} aria-pressed={show}
                onClick={() => setShow((v) => !v)}>
                <Icon name={show ? 'eye-off' : 'eye'} size={18} />
              </button>
            </div>
          </div>

          <div>
            <label className="form-label small fw-medium">{t('account:auth.confirm_password_label')}</label>
            <input type={show ? 'text' : 'password'} className="form-control"
              placeholder={t('account:auth.confirm_placeholder')}
              value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)}
              required minLength={6} />
          </div>

          {error && <div className="alert alert-danger py-2 mb-0 small" role="alert">{error}</div>}

          <p className="text-secondary small mb-0">{t('account:pw.logout_note')}</p>

          <button type="submit" className="btn btn-primary" disabled={submitting} aria-busy={submitting}>
            {submitting ? t('account:auth.submitting') : t('account:pw.submit')}
          </button>
        </form>
      )}
    </div>
  )
}
