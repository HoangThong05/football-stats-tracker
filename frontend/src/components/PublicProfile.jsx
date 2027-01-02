import { useCallback, useEffect, useMemo, useState } from 'react'
import { API_BASE, authHeaders } from '../api'
import { explainError, responseError } from '../errors'
import { useTranslation } from 'react-i18next'
import { shortTeamName, relativeTime } from '../utils'
import { BADGE_META } from '../constants'
import Avatar from './Avatar'
import { useAuthorPosts } from '../useAuthorPosts'
import { usePresence, presenceTag } from '../usePresence'
import CoverMedia from './CoverMedia'
import EmptyState from './EmptyState'
import ErrorState from './ErrorState'
import Loading from './Loading'
import ProfileStats from './ProfileStats'
import AchievementShowcase from './profile/AchievementShowcase'
import PerformanceOverview from './profile/PerformanceOverview'
import ProfileAnalytics from './profile/ProfileAnalytics'
import ProfileActivity from './profile/ProfileActivity'
import ProfileTools from './profile/ProfileTools'
import ProfileTabs, { ProfilePanel, useProfileTab } from './profile/ProfileTabs'
import { summarize } from '../predictionAnalytics'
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
export default function PublicProfile({ userId, token, onBack, onMessage, onSelectPost }) {
  const { t, i18n: { language: lang } } = useTranslation()
  const [profile, setProfile] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [loadError, setLoadError] = useState(null)
  const [tab, setTab] = useProfileTab(userId)
  const posts = useAuthorPosts(userId, token) // chi tai khi mo tab Hoat dong
  // Backend cu chua tra analytics: gop tu danh sach diem, phan x2 va theo giai ghi la chua co
  const summary = useMemo(() => profile?.analytics
    || summarize((profile?.pointsTimeline || []).map((points) => ({ points }))), [profile])
  const presence = usePresence(token, userId ? [userId] : [])

  const load = useCallback(() => {
    fetch(`${API_BASE}/users/${userId}/profile`, { headers: authHeaders(token) })
      .then(async (res) => { if (!res.ok) throw await responseError(res); return res.json() })
      .then((data) => { setProfile(data); setLoadError(null) })
      .catch(setLoadError)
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
        {!loadError ? <Loading rows={3} />
          : loadError.status === 404 ? <EmptyState icon="user">{t('social:pub.not_found')}</EmptyState>
          : <ErrorState error={loadError} />}
      </div>
    )
  }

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

          <div className="ft-profile-settings-btn ft-profile-actions">
          {/* Admin khong phai nguoi choi xa hoi -> khong co nut ket ban */}
          {!profile.isAdmin && (
            <span className="ft-rel-actions">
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
            <div className="ft-profile-tools">
              <ProfileTools userId={profile.id} name={profile.name} avatarUrl={profile.avatarUrl}
                card={profile.isAdmin ? undefined
                  : { summary, featured: profile.badges?.find((b) => b.featured)?.code, weeklyWins: profile.weeklyWins }} />
            </div>
          </div>
        </div>

        {error && <div className="alert alert-danger py-2 small mx-3" role="alert">{error}</div>}

        {!profile.isAdmin && <ProfileStats summary={summary} />}
        {!profile.isAdmin && <ProfileTabs tab={tab} onChange={setTab} />}
      </div>

      {!profile.isAdmin && (
        <ProfilePanel tab={tab}>
          {tab === 'overview' && (
            <>
              <section className="ft-psec"><PerformanceOverview summary={summary} /></section>
              {profile.favorites?.length > 0 && (
                <section className="ft-psec">
                  <h4 className="ft-ptitle">
                    {t('social:profile.favorites_title')} <span className="ft-pcount ft-num">{profile.favorites.length}</span>
                  </h4>
                  <ul className="ft-plist is-static">
                    {profile.favorites.map((f) => (
                      <li key={f.teamId}>
                        {f.teamCrest && <img src={f.teamCrest} alt="" width="24" height="24" loading="lazy" />}
                        <span className="text-truncate" title={f.teamName}>{shortTeamName(f.teamName)}</span>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </>
          )}
          {tab === 'stats' && <ProfileAnalytics summary={summary} />}
          {tab === 'achievements' && <AchievementShowcase badges={profile.badges} weeklyWins={profile.weeklyWins} champions={profile.weeklyTitles} />}
          {tab === 'activity' && (
            <ProfileActivity posts={posts} champions={profile.weeklyTitles} badges={profile.badges} joinedAt={profile.joinedAt}
              onSelectPost={onSelectPost} />
          )}
          {/* Chi co so luong: danh sach ban cua nguoi khac la rieng tu, backend khong tra ve */}
          {tab === 'friends' && (
            <section className="ft-psec ft-friend-total">
              <span className="ft-num">{profile.friendsCount ?? 0}</span>
              <div>
                <h4 className="ft-ptitle">{t('social:pub.friends_count')}</h4>
                <p className="ft-pnote">{t('social:friends.private')}</p>
              </div>
            </section>
          )}
        </ProfilePanel>
      )}
    </div>
  )
}
