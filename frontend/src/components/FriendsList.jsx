import { useCallback, useEffect, useState } from 'react'
import { API_BASE, authHeaders } from '../api'
import { useTranslation } from 'react-i18next'
import { relativeTime } from '../utils'
import Avatar from './Avatar'
import EmptyState from './EmptyState'
import Loading from './Loading'
import { Icon } from './icons'
import { usePresence, presenceTag } from '../usePresence'

/**
 * Tab Ban be cua ho so minh: loi moi dang cho o tren (can tra loi), danh sach ban o duoi, kem trang thai hoat dong va
 * nut nhan tin.
 */
export default function FriendsList({ token, onSelectUser, onMessage }) {
  const { t, i18n: { language: lang } } = useTranslation()
  const [friends, setFriends] = useState(null) // null = dang tai
  const [requests, setRequests] = useState([])
  const [busy, setBusy] = useState(false)
  const presence = usePresence(token, (friends || []).map((f) => f.userId))

  const load = useCallback(() => {
    if (!token) return
    const opts = { headers: authHeaders(token) }
    fetch(`${API_BASE}/friends`, opts)
      .then((r) => (r.ok ? r.json() : []))
      .then(setFriends)
      .catch(() => setFriends((old) => old || []))
    fetch(`${API_BASE}/friends/requests`, opts)
      .then((r) => (r.ok ? r.json() : []))
      .then(setRequests)
      .catch(() => {})
  }, [token])

  useEffect(load, [load])

  const act = async (userId, method, path) => {
    setBusy(true)
    try {
      await fetch(`${API_BASE}/friends/${userId}${path}`, { method, headers: authHeaders(token) })
      load()
    } finally {
      setBusy(false)
    }
  }

  const status = (id) => {
    const st = presence.get(id)
    if (!st) return null // nguoi nay tat trang thai hoac chua tung online
    return st.online
      ? <span className="ft-online-text">{t('social:presence.online')}</span>
      : <span className="ft-away-text">{t('social:presence.last_active')} {relativeTime(st.lastSeen, t, lang)}</span>
  }

  /** Anh + ten, ca hai deu mo duoc ho so cong khai cua nguoi do. */
  const person = (f) => (
    <button type="button" className="ft-friend-person" onClick={() => onSelectUser(f.userId)}>
      <Avatar name={f.name} src={f.avatarUrl} size={44} presence={presenceTag(presence, f.userId)} />
      <span className="ft-friend-text">
        <span className="ft-name-link text-truncate">{f.name}</span>
        {status(f.userId)}
      </span>
    </button>
  )

  if (friends === null) return <Loading rows={4} />

  return (
    <>
      {requests.length > 0 && (
        <section className="ft-psec">
          <h4 className="ft-ptitle">{t('social:friends.requests')} <span className="ft-pcount ft-num">{requests.length}</span></h4>
          <ul className="ft-friends">
            {requests.map((f) => (
              <li key={f.userId} className="is-request">
                {person(f)}
                <span className="ft-friend-actions">
                  <button type="button" className="btn btn-sm btn-primary" disabled={busy} onClick={() => act(f.userId, 'POST', '/accept')}>
                    {t('social:friend.accept')}
                  </button>
                  <button type="button" className="btn btn-sm btn-outline-secondary" disabled={busy} onClick={() => act(f.userId, 'DELETE', '')}>
                    {t('social:friend.decline')}
                  </button>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="ft-psec">
        <h4 className="ft-ptitle">{t('social:friends.title')} <span className="ft-pcount ft-num">{friends.length}</span></h4>
        {friends.length === 0 ? (
          <EmptyState icon="community">{t('social:friends.empty')}</EmptyState>
        ) : (
          <ul className="ft-friends">
            {friends.map((f) => (
              <li key={f.userId}>
                {person(f)}
                <button type="button" className="ft-friend-msg" aria-label={t('social:friends.message_to', { name: f.name })}
                  title={t('social:dm.send_btn')} onClick={() => onMessage({ userId: f.userId, name: f.name, avatarUrl: f.avatarUrl })}>
                  <Icon name="mail" size={18} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  )
}
