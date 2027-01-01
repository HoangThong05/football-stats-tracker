import { useCallback, useEffect, useState } from 'react'
import { API_BASE, authHeaders } from '../api'
import { explainError, responseError } from '../errors'
import { useTranslation } from 'react-i18next'
import { shortTeamName, relativeTime } from '../utils'
import { BADGE_META } from '../constants'
import Avatar from './Avatar'
import { usePresence, presenceTag } from '../usePresence'
import CoverMedia from './CoverMedia'
import Loading from './Loading'
import PointsAreaChart from './PointsAreaChart'
import StreakCard from './StreakCard'
import BadgeEmblem from './BadgeEmblem'
import { Icon } from './icons'
import { formatDate } from '../i18n/format'

/**
 * Ho so cong khai cua mot nguoi choi.
 *
 * Khach chua dang nhap van xem duoc (bang xep hang von la trang cong khai) - chi khac
 * la khong co nut ket ban, vi khong biet ho la ai.
 */

/* Nhan trang thai quan he hien canh nut hanh dong. NONE / SELF: khong nhan. */
const REL_CHIP = {
  FRIENDS: { key: 'social:rel.friends', icon: 'check' },
  PENDING_SENT: { key: 'social:rel.pending_sent', icon: 'mail' },
  PENDING_RECEIVED: { key: 'social:rel.pending_received', icon: 'user' },
}
export default function PublicProfile({ userId, token, onBack, onMessage }) {
  const { t, i18n: { language: lang } } = useTranslation()
  const [profile, setProfile] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const presence = usePresence(token, userId ? [userId] : [])

  const load = useCallback(() => {
    fetch(`${API_BASE}/users/${userId}/profile`, { headers: authHeaders(token) })
      .then((res) => (res.ok ? res.json() : null))
      .then(setProfile)
      .catch(() => setProfile(null))
  }, [userId, token])

  useEffect(load, [load])

  const act = async (method, path) => {
    setBusy(true)
    setError(null)
    try {
      const res = await fetch(`${API_BASE}/friends/${userId}${path}`, {
        method,
        headers: authHeaders(token),
      })
      if (!res.ok) throw await responseError(res)
      load()
    } catch (err) {
      setError(explainError(err, t))
    } finally {
      setBusy(false)
    }
  }

  if (!profile) {
    return (
      <div className="ft-fade">
        <button className="btn btn-link ps-0 mb-3" onClick={onBack}>{t('common:back.default')}</button>
        <Loading rows={3} />
      </div>
    )
  }

  const stat = (label, value, note, key) => (
    <div className={`ft-profile-stat${key ? ' is-key' : ''}`}>
      <span className="ft-num fw-bold">{value}</span>
      <span className="ft-profile-stat-label">{label}</span>
      {note && <span className="ft-profile-stat-note">{note}</span>}
    </div>
  )

  /* Nut doi theo quan he hien tai - moi trang thai mot hanh dong khac nhau */
  const friendButton = () => {
    if (!token || profile.relation === 'SELF') return null
    if (profile.relation === 'FRIENDS') {
      return (
        <span className="d-flex gap-2">
          {onMessage && (
            <button type="button" className="btn btn-sm btn-primary d-inline-flex align-items-center gap-1" disabled={busy}
              onClick={() => onMessage({ userId: profile.id, name: profile.name, avatarUrl: profile.avatarUrl })}>
              <Icon name="mail" size={15} />
              {t('social:dm.send_btn')}
            </button>
          )}
          <button className="btn btn-sm btn-outline-secondary" disabled={busy}
            onClick={() => act('DELETE', '')}>
            {t('social:friend.remove')}
          </button>
        </span>
      )
    }
    if (profile.relation === 'PENDING_SENT') {
      return (
        <button className="btn btn-sm btn-outline-secondary" disabled={busy}
          onClick={() => act('DELETE', '')}>
          {t('social:friend.cancel')}
        </button>
      )
    }
    if (profile.relation === 'PENDING_RECEIVED') {
      return (
        <span className="d-flex gap-2">
          <button type="button" className="btn btn-sm btn-primary" disabled={busy}
            onClick={() => act('POST', '/accept')}>
            {t('social:friend.accept')}
          </button>
          <button className="btn btn-sm btn-outline-secondary" disabled={busy}
            onClick={() => act('DELETE', '')}>
            {t('social:friend.decline')}
          </button>
        </span>
      )
    }
    return (
      <button type="button" className="btn btn-sm btn-primary" disabled={busy} onClick={() => act('POST', '')}>
        {t('social:friend.add')}
      </button>
    )
  }

  const joined = formatDate(new Date(profile.joinedAt), lang)

  return (
    <div className="ft-fade">
      <button className="btn btn-link ps-0 mb-3" onClick={onBack}>{t('common:back.default')}</button>

      <div className="ft-card ft-profile-hero mb-3">
        <div className={`ft-profile-cover${profile.coverUrl ? '' : ' is-default'}`}>
          <CoverMedia url={profile.coverUrl} x={profile.coverX ?? 50}
            y={profile.coverPos ?? 50} zoom={profile.coverZoom ?? 100} />
        </div>

        <div className="ft-profile-id">
          <div className="ft-avatar-upload">
            <div className="ft-avatar-upload-ring">
              <Avatar name={profile.name} src={profile.avatarUrl} size={104}
                presence={presenceTag(presence, userId)} />
            </div>
          </div>

          <div className="ft-profile-id-text">
            <h3 className="ft-profile-name">
              <span>{profile.name}</span>
              {profile.isAdmin && <span className="ft-admin-tag">{t('admin:role.admin')}</span>}
              {(() => {
                const f = !profile.isAdmin && profile.badges?.find((b) => b.featured)
                const meta = f ? BADGE_META[f.code] : null
                return meta ? (
                  <span className="ft-name-badge" title={t(meta.descKey)}>
                    <BadgeEmblem code={f.code} size={18} className="ft-name-badge-icon" />
                    {t(meta.titleKey)}
                  </span>
                ) : null
              })()}
            </h3>
            <div className="text-secondary small">{t('social:pub.joined')} {joined}</div>
            {profile.relation !== 'SELF' && (() => {
              const st = presence.get(userId)
              if (!st) return null
              return st.online ? (
                <div className="ft-online-text">{t('social:presence.online')}</div>
              ) : (
                <div className="ft-away-text">
                  {t('social:presence.last_active')} {relativeTime(st.lastSeen, t, lang)}
                </div>
              )
            })()}
            {!profile.isAdmin && profile.weeklyWins > 0 && (
              <span className="ft-lb-crown mt-1">
                <Icon name="trophy" size={13} />
                {t('social:profile.weekly_wins')} ×{profile.weeklyWins}
              </span>
            )}
          </div>

          {/* Admin khong phai nguoi choi xa hoi -> khong co nut ket ban */}
          {!profile.isAdmin && (
            <span className="ft-profile-settings-btn ft-rel-actions">
              {/* Nhan trang thai quan he (chi hien thi, lay tu profile.relation) */}
              {token && REL_CHIP[profile.relation] && (
                <span className={`ft-rel-chip is-${profile.relation.toLowerCase().replace('_', '-')}`}>
                  <Icon name={REL_CHIP[profile.relation].icon} size={13} />
                  {t(REL_CHIP[profile.relation].key)}
                </span>
              )}
              {friendButton()}
            </span>
          )}
        </div>

        {error && <div className="alert alert-danger py-2 small mx-3" role="alert">{error}</div>}

        {!profile.isAdmin && (
          <div className="ft-profile-stats">
            {stat(t('predictions:stats.points'), profile.totalPoints, null, true)}
            {stat(t('predictions:stats.predicted'), profile.totalPredictions)}
            {stat(t('predictions:stats.exact'), profile.exactScores)}
            {/* pointsTimeline = dung tap du doan da cham ma backend dung de tinh hitRate; thieu no thi khong ghi co mau */}
            {Array.isArray(profile.pointsTimeline) && profile.pointsTimeline.length === 0
              ? stat(t('predictions:stats.hit_rate'), '—', t('predictions:stats.sample_none'))
              : stat(
                t('predictions:stats.hit_rate'),
                `${profile.hitRate ?? 0}%`,
                Array.isArray(profile.pointsTimeline) && t('predictions:stats.sample', { hit: profile.pointsTimeline.filter((p) => p > 0).length, n: profile.pointsTimeline.length }),
              )}
          </div>
        )}
      </div>

      {!profile.isAdmin && profile.badges?.some((b) => b.earned) && (
        <div className="ft-card p-3 mb-3">
          <h4 className="ft-section-title">
            <Icon name="medal" size={16} />
            {t('social:pub.badges')}
          </h4>
          <div className="ft-badge-chips">
            {profile.badges.filter((b) => b.earned).map((b) => {
              const meta = BADGE_META[b.code]
              if (!meta) return null
              return (
                <span key={b.code} className="ft-badge-chip" title={t(meta.descKey)}>
                  <BadgeEmblem code={b.code} size={22} className="ft-badge-chip-icon" />
                  {t(meta.titleKey)}
                </span>
              )
            })}
          </div>
        </div>
      )}

      {!profile.isAdmin && <StreakCard points={profile.pointsTimeline} />}

      {!profile.isAdmin && (profile.pointsTimeline?.length ?? 0) >= 3 && (
        <div className="ft-card p-3 mb-3">
          <div className="fw-semibold mb-1">{t('predictions:myp.chart_points_title')}</div>
          <PointsAreaChart points={profile.pointsTimeline} ariaLabel={t('predictions:myp.chart_points_title')} />
          <div className="text-secondary small mt-2">
            {t('predictions:myp.points_cumulative_total')}{' '}
            <strong className="text-body ft-num">
              {profile.pointsTimeline.reduce((s, p) => s + p, 0)} {t('predictions:myp.points_suffix')}
            </strong>
          </div>
        </div>
      )}

      {!profile.isAdmin && (
      <div className="row g-3">
        {profile.favorites?.length > 0 && (
          <div className="col-12 col-md-6">
            <div className="ft-card p-3 h-100">
              <div className="fw-semibold mb-2">
                {t('social:profile.favorites_title')}{' '}
                <span className="text-secondary ft-num">({profile.favorites.length})</span>
              </div>
              <ul className="list-group list-group-flush">
                {profile.favorites.map((f) => (
                  <li key={f.teamId} className="list-group-item d-flex align-items-center gap-2 px-0">
                    {f.teamCrest && <img src={f.teamCrest} alt="" width="22" height="22" loading="lazy" />}
                    <span className="fw-medium text-truncate" title={f.teamName}>{shortTeamName(f.teamName)}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}

        {(profile.friendsCount ?? 0) > 0 && (
          /* align-self-start: the ban be chi cao theo noi dung, khong gian bang cot doi yeu thich */
          <div className="col-12 col-md-6 align-self-start">
            <div className="ft-card p-3 d-flex align-items-center gap-3">
              <Icon name="user" size={26} className="ft-pub-friends-icon" />
              <div>
                <div className="ft-num fw-bold fs-4">{profile.friendsCount}</div>
                <div className="text-secondary small">{t('social:pub.friends_count')}</div>
              </div>
            </div>
          </div>
        )}
      </div>
      )}
    </div>
  )
}
