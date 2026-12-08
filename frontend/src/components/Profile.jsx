import { shortTeamName } from '../utils'
import { useCallback, useEffect, useState } from 'react'
import { API_BASE, authHeaders } from '../api'
import { BADGE_META } from '../constants'
import { useTranslation } from '../i18n'
import AvatarUpload from './AvatarUpload'
import CoverUpload from './CoverUpload'
import Badges from './Badges'
import ChangePassword from './ChangePassword'
import DisplayName from './DisplayName'
import NotificationToggle from './NotificationToggle'
import OnlineStatusToggle from './OnlineStatusToggle'
import AccentPicker from './AccentPicker'
import ProfileStats from './ProfileStats'
import StreakCard from './StreakCard'
import FriendsList from './FriendsList'
import PredictionPointsChart from './PredictionPointsChart'
import { Icon } from './icons'

/**
 * Trang tong hop ca nhan, dung theo loi trang ca nhan mang xa hoi: mot the "danh tinh"
 * o dau (bia + anh dai dien + ten + dai so lieu), roi ben duoi la cac the noi dung.
 *
 * Vi sao gom lai: truoc day 7 khoi xep chong doc, moi khoi keo dai het be ngang cho vai
 * dong chu - phai cuon rat nhieu ma khong khoi nao day. Ba danh sach ngan (ban be, doi
 * yeu thich, phong dau) xep 3 cot vua khit mot man hinh.
 *
 * Hai o cai dat (ten hien thi, mat khau) an sau nut "Cai dat": chung la thu thinh
 * thoang moi dung den mot lan, khong dang chiem cho ngay dau trang.
 */
export default function Profile({ token, userEmail, hasPassword, viaGoogle, displayName,
  avatarUrl, isAdmin, onAvatarSaved, onDisplayNameSaved, onSelectUser, favorites, onBack,
  onSelectTeam, onGoToMiniLeague, onTokenRenewed }) {
  const { t } = useTranslation()
  const [leagues, setLeagues] = useState([])
  const [weeklyWins, setWeeklyWins] = useState(0)
  const [badges, setBadges] = useState([])
  const [coverUrl, setCoverUrl] = useState(null)
  const [coverPos, setCoverPos] = useState(50)
  const [coverX, setCoverX] = useState(50)
  const [coverZoom, setCoverZoom] = useState(100)
  const [showSettings, setShowSettings] = useState(false)

  // Tach rieng de goi lai duoc sau khi doi huy hieu ghim
  const loadBadges = useCallback(() => {
    if (!token) {
      setBadges([])
      return
    }
    fetch(`${API_BASE}/predictions/badges`, { headers: authHeaders(token) })
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => setBadges(Array.isArray(data) ? data : []))
      .catch(() => setBadges([]))
  }, [token])

  useEffect(() => {
    if (!token) {
      setLeagues([])
      setWeeklyWins(0)
      return
    }
    fetch(`${API_BASE}/leagues/my`, { headers: authHeaders(token) })
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => setLeagues(data))
      .catch(() => setLeagues([]))
    // So lan "Nhat tuan" - hien huy hieu canh ten
    fetch(`${API_BASE}/predictions/champions/mine`, { headers: authHeaders(token) })
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => setWeeklyWins(Array.isArray(data) ? data.length : 0))
      .catch(() => setWeeklyWins(0))
  }, [token])

  useEffect(loadBadges, [loadBadges])

  // Anh bia hien tai (endpoint rieng, khong nam trong phien dang nhap)
  useEffect(() => {
    if (!token) {
      setCoverUrl(null)
      return
    }
    fetch(`${API_BASE}/auth/cover`, { headers: authHeaders(token) })
      .then((res) => (res.ok ? res.json() : {}))
      .then((data) => {
        setCoverUrl(data.coverUrl || null)
        setCoverPos(typeof data.coverPos === 'number' ? data.coverPos : 50)
        setCoverX(typeof data.coverX === 'number' ? data.coverX : 50)
        setCoverZoom(typeof data.coverZoom === 'number' ? data.coverZoom : 100)
      })
      .catch(() => setCoverUrl(null))
  }, [token])

  // Chon / bo ghim huy hieu canh ten, roi tai lai de hero + luoi cap nhat
  const setFeatured = (code) => {
    fetch(`${API_BASE}/predictions/badges/featured`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders(token) },
      body: JSON.stringify({ code }),
    })
      .then(() => loadBadges())
      .catch(() => {})
  }

  const featured = badges.find((b) => b.featured)
  const featuredMeta = featured ? BADGE_META[featured.code] : null

  /** Mot the danh sach ngan trong hang 3 cot. */
  const listCard = (title, count, items, emptyText) => (
    <div className="ft-card p-3 h-100">
      <div className="fw-semibold mb-2">
        {title} <span className="text-secondary ft-num">({count})</span>
      </div>
      {items.length === 0 ? (
        <p className="text-secondary small mb-0">{emptyText}</p>
      ) : (
        <ul className="list-group list-group-flush">{items}</ul>
      )}
    </div>
  )

  return (
    <div className="ft-fade">
      <button className="btn btn-link ps-0 mb-3" onClick={onBack}>
        {t('back')}
      </button>

      <div className="ft-card ft-profile-hero mb-3">
        {/* Bia: vach san co cua chinh app, khong phai anh tai ve - khong ton request nao */}
        <CoverUpload token={token} coverUrl={coverUrl} coverPos={coverPos}
          coverX={coverX} coverZoom={coverZoom}
          onSaved={(c) => {
            setCoverUrl(c.coverUrl); setCoverPos(c.coverPos)
            setCoverX(c.coverX); setCoverZoom(c.coverZoom)
          }} />

        <div className="ft-profile-id">
          <AvatarUpload token={token} name={displayName || userEmail} avatarUrl={avatarUrl}
            onSaved={onAvatarSaved} />

          <div className="ft-profile-id-text">
            <h3 className="h4 mb-0 text-truncate">
              {displayName || (userEmail || '').split('@')[0]}
              {isAdmin && <span className="ft-admin-tag ms-2">{t('role_admin')}</span>}
              {featuredMeta && (
                <span className="ft-name-badge ms-2" title={t(featuredMeta.descKey)}>
                  <span className="ft-name-badge-icon">{featuredMeta.icon}</span>
                  {t(featuredMeta.titleKey)}
                </span>
              )}
            </h3>
            <div className="text-secondary small text-truncate">{userEmail}</div>
            {weeklyWins > 0 && (
              <span className="ft-lb-crown mt-1">
                <Icon name="trophy" size={13} />
                {t('profile_weekly_wins')} ×{weeklyWins}
              </span>
            )}
          </div>

          <button type="button" className="btn btn-sm btn-outline-secondary ft-profile-settings-btn"
            aria-expanded={showSettings}
            onClick={() => setShowSettings((v) => !v)}>
            {showSettings ? t('pw_cancel') : (
              <>
                <Icon name="gear" size={15} className="me-1" />
                {t('profile_settings')}
              </>
            )}
          </button>
        </div>

        {!isAdmin && <ProfileStats token={token} />}

        {showSettings && (
          <div className="ft-profile-settings ft-fade">
            <NotificationToggle token={token} />
            <OnlineStatusToggle token={token} />
            <AccentPicker />
            <DisplayName token={token} displayName={displayName} onSaved={onDisplayNameSaved} />
            <ChangePassword token={token} hasPassword={hasPassword} viaGoogle={viaGoogle}
              onTokenRenewed={onTokenRenewed} />
          </div>
        )}
      </div>

      {!isAdmin && (
      <>
      {/* Chuoi du doan dung - an mung khi dat moc moi (ho so cua minh) */}
      <div className="mb-3">
        <StreakCard token={token} celebrate />
      </div>

      {/* Thanh tich: huy hieu - bam de ghim/bo ghim canh ten */}
      <Badges badges={badges} onSetFeatured={setFeatured} />

      {/* Mang luoi: ban be, doi yeu thich, phong */}
      <div className="row g-3 mb-3">
        <div className="col-12 col-lg-4">
          <FriendsList token={token} onSelectUser={onSelectUser} />
        </div>

        <div className="col-12 col-md-6 col-lg-4">
          {listCard(
            t('profile_favorites_title'),
            favorites.length,
            favorites.map((f) => (
              <li
                key={f.teamId}
                className="list-group-item d-flex align-items-center gap-2 px-0"
                role="button"
                tabIndex={0}
                onClick={() => onSelectTeam(f.teamId)}
                onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), onSelectTeam(f.teamId))}
              >
                {f.teamCrest && <img src={f.teamCrest} alt="" width="22" height="22" loading="lazy" />}
                <span className="fw-medium text-truncate" title={f.teamName}>{shortTeamName(f.teamName)}</span>
                <Icon name="chevron-right" size={16} className="ms-auto text-secondary" />
              </li>
            )),
            t('fav_empty'),
          )}
        </div>

        <div className="col-12 col-md-6 col-lg-4">
          {listCard(
            t('profile_mini_league_title'),
            leagues.length,
            leagues.map((l) => (
              <li
                key={l.id}
                className="list-group-item d-flex align-items-center gap-2 px-0"
                role="button"
                tabIndex={0}
                onClick={onGoToMiniLeague}
                onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), onGoToMiniLeague())}
              >
                <span className="fw-medium text-truncate">{l.name}</span>
                <span className="ms-auto text-secondary small">
                  {l.memberCount} {t('ml_members_count')}
                </span>
              </li>
            )),
            t('ml_empty'),
          )}
        </div>
      </div>

      {/* Bieu do tong diem theo thoi gian - xuong duoi cung */}
      <PredictionPointsChart token={token} />
      </>
      )}
    </div>
  )
}
