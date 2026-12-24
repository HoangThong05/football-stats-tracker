import { useEffect, useState } from 'react'
import { API_BASE, authHeaders } from '../api'
import { useTranslation } from '../i18n'
import { Icon } from './icons'
import ErrorState from './ErrorState'
import Loading from './Loading'
import AdminPanel from './AdminPanel'

export default function AdminUsers({ token, onBack, currentEmail }) {
  const { t, lang } = useTranslation()
  const [users, setUsers] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [changingId, setChangingId] = useState(null)
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('ALL') // ALL | USER | ADMIN | LOCKED
  const [tab, setTab] = useState('overview') // overview | users | moderation | comms

  useEffect(() => {
    setLoading(true)
    setError(null)

    fetch(`${API_BASE}/admin/users`, { headers: authHeaders(token) })
      .then((res) => {
        if (!res.ok) throw new Error(`Loi ${res.status}`)
        return res.json()
      })
      .then((data) => setUsers(data))
      .catch((err) => setError(err))
      .finally(() => setLoading(false))
  }, [token])

  /*
   * Backend con chan mot lan nua (khong tu ha quyen minh, khong ha admin cuoi cung).
   * Kiem tra o day chi de an nut cho do nham - khong duoc coi day la lop bao ve.
   */
  const serverErrors = {
    cannot_demote_self: t('admin_err_self'),
    cannot_disable_self: t('admin_err_disable_self'),
    last_admin: t('admin_err_last_admin'),
  }

  /** Dung chung cho ca doi vai tro lan khoa/mo - hai loi goi chi khac duong dan va body. */
  const patchUser = (user, path, body) => {
    setChangingId(user.id)
    setError(null)

    fetch(`${API_BASE}/admin/users/${user.id}/${path}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', ...authHeaders(token) },
      body: JSON.stringify(body),
    })
      .then(async (res) => {
        const data = await res.json().catch(() => ({}))
        if (!res.ok) throw Object.assign(new Error(data.message || `Loi ${res.status}`), { status: res.status })
        return data
      })
      .then((updated) => setUsers((list) => list.map((u) => (u.id === updated.id ? updated : u))))
      .catch((err) => setError(err))
      .finally(() => setChangingId(null))
  }

  const changeRole = (user) =>
    patchUser(user, 'role', { role: user.role === 'ADMIN' ? 'USER' : 'ADMIN' })

  const toggleEnabled = (user) => patchUser(user, 'enabled', { enabled: !user.enabled })

  const filtered = users.filter((u) => {
    if (query && !u.email.toLowerCase().includes(query.trim().toLowerCase())) return false
    if (filter === 'ADMIN' && u.role !== 'ADMIN') return false
    if (filter === 'USER' && u.role !== 'USER') return false
    if (filter === 'LOCKED' && u.enabled) return false
    return true
  })

  const TABS = [
    { key: 'overview', label: t('admin_tab_overview') },
    { key: 'users', label: t('admin_tab_users') },
    { key: 'moderation', label: t('admin_tab_moderation') },
    { key: 'comms', label: t('admin_tab_comms') },
  ]

  return (
    <div className="ft-fade ft-admin-page">
      <button className="btn btn-link ps-0 mb-3" onClick={onBack}>
        {t('back')}
      </button>

      <h3 className="ft-page-title"><Icon name="admin" size={20} />{t('admin_title')}</h3>

      <div className="ft-admin-tabs mb-3">
        {TABS.map((tb) => (
          <button key={tb.key} type="button"
            className={`btn btn-sm ${tab === tb.key ? 'active' : ''}`}
            onClick={() => setTab(tb.key)}>
            {tb.label}
          </button>
        ))}
      </div>

      {tab === 'overview' && <AdminPanel token={token} section="overview" />}
      {tab === 'moderation' && <AdminPanel token={token} section="moderation" />}
      {tab === 'comms' && <AdminPanel token={token} section="comms" />}

      {tab === 'users' && loading && <Loading />}
      {tab === 'users' && error && (
        <ErrorState error={error} known={serverErrors} />
      )}

      {tab === 'users' && !loading && !error && (
        <>
        <div className="d-flex flex-wrap gap-2 align-items-center mb-3">
          <input
            type="search"
            className="form-control"
            style={{ maxWidth: 280 }}
            placeholder={t('admin_search_placeholder')} aria-label={t('admin_search_placeholder')}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <select className="form-select" style={{ maxWidth: 200 }}
            value={filter} onChange={(e) => setFilter(e.target.value)}>
            <option value="ALL">{t('admin_filter_all')}</option>
            <option value="USER">{t('admin_filter_user')}</option>
            <option value="ADMIN">{t('admin_filter_admin')}</option>
            <option value="LOCKED">{t('admin_filter_locked')}</option>
          </select>
          <span className="text-secondary small ms-auto">
            {filtered.length}/{users.length}
          </span>
        </div>
        <div className="ft-card table-responsive">
          <table className="table table-hover align-middle">
            <caption className="visually-hidden">{t('admin_title')}</caption>
            <thead>
              <tr>
                <th scope="col">{t('admin_col_id')}</th>
                <th scope="col">{t('admin_col_email')}</th>
                <th scope="col">{t('admin_col_role')}</th>
                <th scope="col">{t('admin_col_created')}</th>
                <th scope="col" className="text-end">{t('admin_col_action')}</th>
              </tr>
            </thead>
            <tbody className="ft-stagger">
              {filtered.map((u) => {
                const isSelf = u.email === currentEmail
                return (
                  <tr key={u.id} className={u.enabled ? undefined : 'ft-admin-row-disabled'}>
                    <td>{u.id}</td>
                    <td className="fw-medium">
                      {u.email}
                      {isSelf && <span className="text-secondary small ms-2">({t('lb_you')})</span>}
                    </td>
                    <td>
                      <span className={u.role === 'ADMIN' ? 'badge text-bg-danger' : 'badge text-bg-secondary'}>
                        {u.role}
                      </span>
                      {!u.enabled && (
                        <span className="badge text-bg-warning ms-1">{t('admin_locked')}</span>
                      )}
                    </td>
                    <td className="text-secondary small">
                      {new Date(u.createdAt).toLocaleString(lang === 'en' ? 'en-GB' : 'vi-VN')}
                    </td>
                    <td className="text-end">
                      {/* Chinh minh thi khong hien nut nao - ha quyen hay khoa minh deu la tu chan minh */}
                      {!isSelf && (
                        <div className="d-inline-flex gap-1">
                          <button
                            className="btn btn-sm btn-outline-secondary"
                            onClick={() => changeRole(u)}
                            disabled={changingId != null}
                          >
                            {u.role === 'ADMIN' ? t('admin_demote') : t('admin_promote')}
                          </button>
                          <button
                            className={`btn btn-sm ${u.enabled ? 'btn-outline-danger' : 'btn-outline-success'}`}
                            onClick={() => toggleEnabled(u)}
                            disabled={changingId != null}
                          >
                            {u.enabled ? t('admin_lock') : t('admin_unlock')}
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        </>
      )}
    </div>
  )
}
