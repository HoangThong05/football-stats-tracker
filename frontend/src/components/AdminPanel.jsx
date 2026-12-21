import { useCallback, useEffect, useState } from 'react'
import { API_BASE, authHeaders } from '../api'
import { explainError, responseError } from '../errors'
import { useTranslation } from '../i18n'
import { Icon } from './icons'
import { confirmDialog } from './ConfirmDialog'
import Avatar from './Avatar'

/**
 * Bang dieu khien van hanh cho ADMIN: so lieu tong quan, han muc API con lai,
 * nut xoa cache va nut dong bo tran ngay.
 *
 * Han muc la thu dang chu y nhat: goi mien phi cua football-data.org chi cho 10 request
 * moi phut. Vuot qua thi API tra 429 - da tung lam vo tab Lich thi dau. Truoc day con so
 * nay chi nam trong log, gio nhin thay truoc khi cham tran.
 */

/** Con it hon nguong nay thi to do canh bao. */
const LOW_QUOTA = 3

export default function AdminPanel({ token, section = 'overview' }) {
  const { t, lang } = useTranslation()
  const [stats, setStats] = useState(null)
  const [busy, setBusy] = useState(null) // 'cache' | 'sync' | null
  const [message, setMessage] = useState(null)
  const [reports, setReports] = useState([])
  const [bc, setBc] = useState({ title: '', body: '' })
  const [bcBusy, setBcBusy] = useState(false)
  const [maint, setMaint] = useState({ enabled: false, message: '' })
  const [maintBusy, setMaintBusy] = useState(false)
  const [maintSaved, setMaintSaved] = useState(false)

  const loadStats = useCallback(() => {
    fetch(`${API_BASE}/admin/stats`, { headers: authHeaders(token) })
      .then((res) => (res.ok ? res.json() : null))
      .then(setStats)
      .catch(() => setStats(null))
  }, [token])

  const loadReports = useCallback(() => {
    fetch(`${API_BASE}/admin/reports`, { headers: authHeaders(token) })
      .then((res) => (res.ok ? res.json() : []))
      .then((d) => setReports(Array.isArray(d) ? d : []))
      .catch(() => setReports([]))
  }, [token])

  useEffect(loadStats, [loadStats])
  useEffect(loadReports, [loadReports])
  useEffect(() => {
    fetch(`${API_BASE}/maintenance`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => { if (d) setMaint({ enabled: !!d.enabled, message: d.message || '' }) })
      .catch(() => {})
  }, [])

  const saveMaint = async (next) => {
    setMaintBusy(true)
    setMaintSaved(false)
    try {
      const res = await fetch(`${API_BASE}/admin/maintenance`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', ...authHeaders(token) },
        body: JSON.stringify(next),
      })
      const d = await res.json().catch(() => ({}))
      if (res.ok) {
        const saved = { enabled: !!d.enabled, message: d.message || '' }
        setMaint(saved)
        setMaintSaved(true)
        setTimeout(() => setMaintSaved(false), 2500)
        // Bao App cap nhat NGAY (banner do / chan) khong doi poll
        window.dispatchEvent(new CustomEvent('ft-maintenance-changed', { detail: saved }))
      }
    } finally {
      setMaintBusy(false)
    }
  }

  const sendBroadcast = async () => {
    const title = bc.title.trim()
    const body = bc.body.trim()
    if (!title || !body) return
    setBcBusy(true)
    setMessage(null)
    try {
      const res = await fetch(`${API_BASE}/admin/broadcast`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeaders(token) },
        body: JSON.stringify({ title, body }),
      })
      if (!res.ok) throw await responseError(res)
      const data = await res.json().catch(() => ({}))
      setMessage({ type: 'ok', text: t('admin_bc_sent').replace('{n}', data.sent ?? 0) })
      setBc({ title: '', body: '' })
    } catch (e) {
      setMessage({ type: 'err', text: explainError(e, t) })
    } finally {
      setBcBusy(false)
    }
  }

  const removeReported = async (postId) => {
    const reason = await confirmDialog({
      title: t('admin_report_remove'),
      message: t('forum_delete_reason_prompt'),
      input: true,
      placeholder: t('forum_delete_reason_prompt'),
      confirmText: t('forum_delete'),
      danger: true,
    })
    if (reason === null) return
    await fetch(`${API_BASE}/forum/posts/${postId}?reason=${encodeURIComponent(reason)}`, {
      method: 'DELETE', headers: authHeaders(token),
    }).catch(() => {})
    loadReports()
  }

  const dismissReported = async (postId) => {
    await fetch(`${API_BASE}/admin/reports/${postId}`, {
      method: 'DELETE', headers: authHeaders(token),
    }).catch(() => {})
    loadReports()
  }

  const refreshSquads = async () => {
    setBusy('squads')
    setMessage(null)
    try {
      const res = await fetch(`${API_BASE}/admin/refresh-squads`, {
        method: 'POST', headers: authHeaders(token),
      })
      const d = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(`Loi ${res.status}`)
      setMessage({ type: (d.teams ?? 0) > 0 ? 'ok' : 'err',
        text: t('admin_refresh_squads_done').replace('{n}', d.teams ?? 0) })
      loadStats()
    } catch (e) {
      setMessage({ type: 'err', text: explainError(e, t) })
    } finally {
      setBusy(null)
    }
  }

  const runAction = (key, path, successKey) => {
    setBusy(key)
    setMessage(null)

    fetch(`${API_BASE}${path}`, { method: 'POST', headers: authHeaders(token) })
      .then((res) => {
        if (!res.ok) throw new Error(`Loi ${res.status}`)
        setMessage({ type: 'ok', text: t(successKey) })
        // Han muc thay doi sau khi dong bo -> lay lai so lieu
        loadStats()
      })
      .catch((err) => setMessage({ type: 'err', text: explainError(err, t) }))
      .finally(() => setBusy(null))
  }

  const quotaLow = stats && stats.quotaRemaining != null && stats.quotaRemaining <= LOW_QUOTA
  const quotaSeen = stats && stats.quotaSeenAt
    ? new Date(stats.quotaSeenAt).toLocaleTimeString(lang === 'en' ? 'en-GB' : 'vi-VN', {
        hour: '2-digit',
        minute: '2-digit',
      })
    : null

  return (
    <>
    {section === 'overview' && stats && (
    <div className="ft-card p-3 mb-3">
      <div className="ft-card-title"><Icon name="gear" size={17} /> {t('admin_ops_title')}</div>

      <div className="ft-admin-stats">
        <Stat label={t('admin_stat_users')} value={stats.users} />
        <Stat label={t('admin_stat_admins')} value={stats.admins} />
        <Stat label={t('admin_stat_predictions')} value={stats.predictions} />
        <Stat label={t('admin_stat_leagues')} value={stats.miniLeagues} />
        <Stat label={t('admin_stat_matches')} value={stats.syncedMatches} />
        <Stat
          label={t('admin_stat_quota')}
          value={stats.quotaRemaining ?? '—'}
          hint={quotaSeen ? `${t('admin_quota_at')} ${quotaSeen}` : t('admin_quota_never')}
          danger={quotaLow}
        />
      </div>

      <div className="d-flex flex-wrap gap-2 mt-3">
        <button
          className="btn btn-sm btn-outline-secondary"
          onClick={() => runAction('cache', '/admin/cache/clear', 'admin_cache_cleared')}
          disabled={busy != null}
        >
          {busy === 'cache' ? t('auth_submitting') : t('admin_clear_cache')}
        </button>

        <button
          className="btn btn-sm btn-outline-secondary"
          onClick={() => runAction('sync', '/admin/sync-matches', 'admin_synced')}
          disabled={busy != null}
        >
          {busy === 'sync' ? t('auth_submitting') : t('admin_sync_now')}
        </button>

        <button
          className="btn btn-sm btn-outline-secondary"
          onClick={refreshSquads}
          disabled={busy != null}
        >
          {busy === 'squads' ? t('auth_submitting') : t('admin_refresh_squads')}
        </button>
      </div>

      {message && (
        <div className={`alert py-2 mt-2 mb-0 ${message.type === 'ok' ? 'alert-success' : 'alert-danger'}`}>
          {message.text}
        </div>
      )}

      <p className="ft-legend text-secondary mb-0 mt-2">{t('admin_ops_note')}</p>
    </div>
    )}

    {/* Hang doi bao cao bai viet */}
    {section === 'moderation' && (
    <div className="ft-card p-3 mb-3">
      <div className="ft-card-title">
        <Icon name="flag" size={17} /> {t('admin_reports_title')}
        {reports.length > 0 && <span className="badge text-bg-danger ms-2">{reports.length}</span>}
      </div>
      {reports.length === 0 ? (
        <p className="text-secondary small mb-0">{t('admin_reports_empty')}</p>
      ) : (
        <ul className="list-group list-group-flush">
          {reports.map((r) => (
            <li key={r.postId} className="list-group-item px-0">
              <div className="d-flex align-items-center gap-2 mb-1">
                <Avatar name={r.authorName} src={r.authorAvatar} size={28} />
                <span className="fw-medium">{r.authorName}</span>
                <span className="badge text-bg-danger ms-1">
                  {r.reportCount} {t('admin_report_count')}
                </span>
              </div>
              {r.excerpt && <div className="small mb-1" style={{ overflowWrap: 'anywhere' }}>{r.excerpt}</div>}
              {r.reasons.length > 0 && (
                <div className="small text-secondary mb-2">
                  {t('admin_report_reasons')}: {r.reasons.join(' · ')}
                </div>
              )}
              <div className="d-flex gap-2">
                <button className="btn btn-sm btn-outline-danger" onClick={() => removeReported(r.postId)}>
                  {t('admin_report_remove')}
                </button>
                <button className="btn btn-sm btn-outline-secondary" onClick={() => dismissReported(r.postId)}>
                  {t('admin_report_dismiss')}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
    )}

    {/* Gui thong bao toan he thong */}
    {section === 'comms' && (
    <>
    <div className="ft-card p-3 mb-3">
      <div className="ft-card-title"><Icon name="megaphone" size={17} /> {t('admin_bc_title')}</div>
      {message && (
        <div className={`alert py-2 mb-2 ${message.type === 'ok' ? 'alert-success' : 'alert-danger'}`}>
          {message.text}
        </div>
      )}
      <input
        className="form-control mb-2"
        maxLength={120}
        placeholder={t('admin_bc_title_ph')}
        value={bc.title}
        onChange={(e) => setBc((v) => ({ ...v, title: e.target.value }))}
      />
      <textarea
        className="form-control mb-2"
        rows={3}
        maxLength={1000}
        placeholder={t('admin_bc_body_ph')}
        value={bc.body}
        onChange={(e) => setBc((v) => ({ ...v, body: e.target.value }))}
      />
      <button className="btn btn-sm btn-primary" aria-busy={bcBusy}
        disabled={bcBusy || !bc.title.trim() || !bc.body.trim()} onClick={sendBroadcast}>
        {bcBusy ? t('auth_submitting') : t('admin_bc_send')}
      </button>
      <p className="ft-legend text-secondary mb-0 mt-2">{t('admin_bc_note')}</p>
    </div>

    {/* Che do bao tri */}
    <div className="ft-card p-3 mb-3">
      <div className="d-flex align-items-center gap-2 mb-2">
        <span className="ft-card-title mb-0"><Icon name="wrench" size={17} /> {t('maint_admin_title')}</span>
        <div className="form-check form-switch ms-auto mb-0">
          <input className="form-check-input" type="checkbox" role="switch"
            style={{ cursor: 'pointer' }} aria-label={t('maint_admin_title')}
            checked={maint.enabled} disabled={maintBusy}
            onChange={() => saveMaint({ enabled: !maint.enabled, message: maint.message })} />
        </div>
      </div>
      <div className={`small mb-2 ${maint.enabled ? 'text-danger fw-semibold' : 'text-secondary'}`}>
        {maint.enabled ? t('maint_admin_on') : t('maint_admin_off')}
      </div>
      <textarea
        className="form-control mb-2"
        rows={2}
        maxLength={500}
        placeholder={t('maint_admin_placeholder')}
        value={maint.message}
        onChange={(e) => setMaint((m) => ({ ...m, message: e.target.value }))}
      />
      <div className="d-flex align-items-center gap-2">
        <button className="btn btn-sm btn-outline-secondary" disabled={maintBusy}
          onClick={() => saveMaint({ enabled: maint.enabled, message: maint.message })}>
          {maintBusy ? t('auth_submitting') : t('maint_admin_save_msg')}
        </button>
        {maintSaved && <span className="text-success small fw-semibold"><Icon name="check" size={15} className="ft-icon-inline" /> {t('maint_admin_saved')}</span>}
      </div>
      <p className="ft-legend text-secondary mb-0 mt-2">{t('maint_admin_note')}</p>
    </div>
    </>
    )}
    </>
  )
}

function Stat({ label, value, hint, danger }) {
  return (
    <div className={`ft-admin-stat${danger ? ' ft-admin-stat-danger' : ''}`}>
      <div className="ft-admin-stat-value ft-num">{value}</div>
      <div className="ft-admin-stat-label">{label}</div>
      {hint && <div className="ft-admin-stat-hint">{hint}</div>}
    </div>
  )
}
