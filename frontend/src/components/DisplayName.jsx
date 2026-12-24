import { useState } from 'react'
import { API_BASE, authHeaders } from '../api'
import { explainError, responseError } from '../errors'
import { useTranslation } from 'react-i18next'

/**
 * Doi ten hien thi.
 *
 * Ten nay la thu NGUOI KHAC nhin thay o bang xep hang du doan (trang cong khai) va trong
 * phong Mini League. Truoc day cac cho do hien email day du cua tung nguoi choi.
 */
export default function DisplayName({ token, displayName, onSaved }) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const [value, setValue] = useState(displayName || '')
  const [error, setError] = useState(null)
  const [done, setDone] = useState(false)
  const [saving, setSaving] = useState(false)

  const errMap = {
    display_name_length: t('social:name.err_length'),
    display_name_invalid: t('social:name.err_invalid'),
    rate_limited: t('account:auth.rate_limited'),
  }

  const save = async (e) => {
    e.preventDefault()
    setError(null)
    setDone(false)
    setSaving(true)
    try {
      const res = await fetch(`${API_BASE}/auth/display-name`, {
        method: 'POST',
        headers: { ...authHeaders(token), 'Content-Type': 'application/json' },
        body: JSON.stringify({ displayName: value }),
      })
      if (!res.ok) throw await responseError(res)
      const data = await res.json()
      onSaved(data.displayName)
      setDone(true)
      setOpen(false)
    } catch (err) {
      setError(explainError(err, t, errMap))
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="ft-account-row">
      <div className="d-flex align-items-center gap-3">
        <div className="flex-grow-1" style={{ minWidth: 0 }}>
          <div className="small fw-medium">{t('social:name.title')}</div>
          <div className="text-secondary small text-truncate">
            {displayName || t('social:name.not_set')}
          </div>
        </div>
        <button type="button" className="btn btn-sm btn-outline-secondary flex-shrink-0"
          onClick={() => { setOpen((v) => !v); setDone(false) }}>
          {open ? t('account:pw.cancel') : t('account:pw.open')}
        </button>
      </div>

      {!open && done && (
        <div className="text-success small mt-2">{t('social:name.done')}</div>
      )}

      {open && (
      <>
      <p className="text-secondary small mb-2 mt-2">{t('social:name.subtitle')}</p>

      <form onSubmit={save} className="d-flex gap-2 flex-wrap align-items-start">
        <input
          className="form-control"
          style={{ maxWidth: 260 }}
          value={value}
          onChange={(e) => { setValue(e.target.value); setDone(false) }}
          minLength={2}
          maxLength={30}
          required
        />
        <button className="btn btn-primary" aria-busy={saving} disabled={saving || value.trim() === (displayName || '')}>
          {saving ? t('account:auth.submitting') : t('social:name.save')}
        </button>
      </form>

      {error && <div className="alert alert-danger py-2 small mb-0 mt-2" role="alert">{error}</div>}
      {done && <div className="alert alert-success py-2 small mb-0 mt-2">{t('social:name.done')}</div>}
      </>
      )}
    </div>
  )
}
