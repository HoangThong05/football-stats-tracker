import { useEffect, useState } from 'react'
import { API_BASE, authHeaders } from '../api'
import { useTranslation } from 'react-i18next'
import { Icon } from './icons'
import ErrorState from './ErrorState'
import Loading from './Loading'
import AdminPanel from './AdminPanel'
import { formatDateTime } from '../i18n/format'

export default function AdminUsers({ token, onBack, currentEmail }) {
  const { t, i18n: { language: lang } } = useTranslation()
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
    cannot_demote_self: t('admin:admin.err_self'),
    cannot_disable_self: t('admin:admin.err_disable_self'),
    last_admin: t('admin:admin.err_last_admin'),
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
    { key: 'overview', label: t('admin:admin.tab_overview') },
    { key: 'users', label: t('admin:admin.tab_users') },
    { key: 'moderation', label: t('admin:admin.tab_moderation') },
    { key: 'comms', label: t('admin:admin.tab_comms') },
  ]

  return (
    <div className="ft-fade ft-admin-page">
      <button className="btn btn-link ps-0 mb-3" onClick={onBack}>
        {t('common:back.default')}
      </button>

      <h3 className="ft-page-title"><Icon name="admin" size={20} />{t('admin:admin.title')}</h3>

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
            placeholder={t('admin:admin.search_placeholder')} aria-label={t('admin:admin.search_placeholder')}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <select className="form-select" style={{ maxWidth: 200 }}
            value={filter} onChange={(e) => setFilter(e.target.value)}>
            <option value="ALL">{t('admin:admin.filter_all')}</option>
            <option value="USER">{t('admin:admin.filter_user')}</option>
            <option value="ADMIN">{t('admin:admin.filter_admin')}</option>
            <option value="LOCKED">{t('admin:admin.filter_locked')}</option>
          </select>
          <span className="text-secondary small ms-auto">
            {filtered.length}/{users.length}
          </span>
        </div>
        <div className="ft-card table-responsive">
          <table className="table table-hover align-middle">
            <caption className="visually-hidden">{t('admin:admin.title')}</caption>
            <thead>
              <tr>
                <th scope="col">{t('admin:admin.col_id')}</th>
                <th scope="col">{t('admin:admin.col_email')}</th>
                <th scope="col">{t('admin:admin.col_role')}</th>
                <th scope="col">{t('admin:admin.col_created')}</th>
                <th scope="col" className="text-end">{t('admin:admin.col_action')}</th>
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
                      {isSelf && <span className="text-secondary small ms-2">({t('predictions:lb.you')})</span>}
                    </td>
                    <td>
                      <span className={u.role === 'ADMIN' ? 'badge text-bg-danger' : 'badge text-bg-secondary'}>
                        {t(u.role === 'ADMIN' ? 'admin:role.admin' : 'admin:role.user')}
                      </span>
                      {!u.enabled && (
                        <span className="badge text-bg-warning ms-1">{t('admin:admin.locked')}</span>
                      )}
                    </td>
                    <td className="text-secondary small">
                      {formatDateTime(new Date(u.createdAt), lang)}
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
                            {u.role === 'ADMIN' ? t('admin:admin.demote') : t('admin:admin.promote')}
                          </button>
                          <button
                            className={`btn btn-sm ${u.enabled ? 'btn-outline-danger' : 'btn-outline-success'}`}
                            onClick={() => toggleEnabled(u)}
                            disabled={changingId != null}
                          >
                            {u.enabled ? t('admin:admin.lock') : t('admin:admin.unlock')}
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
