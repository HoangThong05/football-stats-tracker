import { shortTeamName } from '../utils'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { API_BASE, authHeaders } from '../api'
import { BADGE_META } from '../constants'
import { useTranslation } from 'react-i18next'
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
import Loading from './Loading'
import PredictionPointsChart from './PredictionPointsChart'
import BadgeEmblem from './BadgeEmblem'
import { Icon } from './icons'

/*
 * Goi y chieu cao khung bia trong luc cho /auth/cover (xem .ft-profile-cover.is-default). Luu id cua tai khoan CO bia
 * rieng, khong luu '1': nguoi khac dang nhap tren cung may khong bi dung khung cua nguoi truoc. Chi la goi y -
 * cau tra loi cua backend luon quyet dinh; khong doc/ghi duoc bo nho thi coi nhu khong co.
 */
const HAS_COVER_KEY = 'ft_has_cover'
const hadCover = () => {
  try {
    const me = localStorage.getItem('ft_user_id')
    return !!me && localStorage.getItem(HAS_COVER_KEY) === me
  } catch { return false }
}
const rememberCover = (has) => {
  try {
    const me = localStorage.getItem('ft_user_id')
    if (has && me) localStorage.setItem(HAS_COVER_KEY, me)
    else if (localStorage.getItem(HAS_COVER_KEY) === me) localStorage.removeItem(HAS_COVER_KEY)
  } catch { /* che do rieng tu */ }
}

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
  const [badges, setBadges] = useState(null) // null = dang tai
  // /predictions/mine - mot lan tai, ba khoi ben duoi dung chung (F-69); null = dang tai
  const [history, setHistory] = useState(null)
  const [coverUrl, setCoverUrl] = useState(null)
  const [coverReady, setCoverReady] = useState(false)
  const [coverPos, setCoverPos] = useState(50)
  const [coverX, setCoverX] = useState(50)
  const [coverZoom, setCoverZoom] = useState(100)
  const [showSettings, setShowSettings] = useState(false)

  // Tach rieng de goi lai duoc sau khi doi huy hieu ghim
  const loadBadges = useCallback(() => {
    if (!token || isAdmin) {
      setBadges([])
      return
    }
    fetch(`${API_BASE}/predictions/badges`, { headers: authHeaders(token) })
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => setBadges(Array.isArray(data) ? data : []))
      .catch(() => setBadges([]))
  }, [token, isAdmin])

  useEffect(() => {
    if (!token || isAdmin) { // quan tri vien khong thi dau: ho so khong co phong, danh hieu, huy hieu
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
  }, [token, isAdmin])

  useEffect(loadBadges, [loadBadges])

  // Dai so lieu + chuoi + bieu do cung doc mot danh sach. Loi/chua co thi de rong -> ca ba tu an nhu truoc
  useEffect(() => {
    setHistory(null) // doi tai khoan: khong giu so lieu cua nguoi truoc
    if (!token || isAdmin) return undefined
    let cancelled = false
    fetch(`${API_BASE}/predictions/mine`, { headers: authHeaders(token) })
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => { if (!cancelled) setHistory(Array.isArray(data) ? data : []) })
      .catch(() => { if (!cancelled) setHistory([]) })
    return () => { cancelled = true }
  }, [token, isAdmin])

  // Diem da cham, cu -> moi: dau vao cua the chuoi
  const scoredPoints = useMemo(() => (history || [])
    .filter((h) => h.points != null)
    .sort((a, b) => new Date(a.utcDate) - new Date(b.utcDate))
    .map((h) => h.points), [history])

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
      .finally(() => setCoverReady(true))
  }, [token])

  useEffect(() => {
    if (coverReady) rememberCover(!!coverUrl)
  }, [coverReady, coverUrl])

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

  const featured = badges?.find((b) => b.featured)
  const featuredMeta = featured ? BADGE_META[featured.code] : null

  const ready = history !== null && badges !== null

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
        {t('common:back.default')}
      </button>

      <div className="ft-card ft-profile-hero mb-3">
        {/* Bia: vach san co cua chinh app, khong phai anh tai ve - khong ton request nao */}
        <CoverUpload token={token} coverUrl={coverUrl} coverPos={coverPos}
          isDefault={coverReady ? !coverUrl : !hadCover()}
          coverX={coverX} coverZoom={coverZoom}
          onSaved={(c) => {
            setCoverUrl(c.coverUrl); setCoverPos(c.coverPos)
            setCoverX(c.coverX); setCoverZoom(c.coverZoom)
          }} />

        <div className="ft-profile-id">
          <AvatarUpload token={token} name={displayName || userEmail} avatarUrl={avatarUrl}
            onSaved={onAvatarSaved} />

          <div className="ft-profile-id-text">
            <h3 className="ft-profile-name">
              <span>{displayName || userEmail}</span>
              {isAdmin && <span className="ft-admin-tag">{t('admin:role.admin')}</span>}
              {featuredMeta && (
                <span className="ft-name-badge" title={t(featuredMeta.descKey)}>
                  <BadgeEmblem code={featured.code} size={18} className="ft-name-badge-icon" />
                  {t(featuredMeta.titleKey)}
                </span>
              )}
            </h3>
            <div className="text-secondary small text-truncate">{userEmail}</div>
            {weeklyWins > 0 && (
              <span className="ft-lb-crown mt-1">
                <Icon name="trophy" size={13} />
                {t('social:profile.weekly_wins')} ×{weeklyWins}
              </span>
            )}
          </div>

          <button type="button" className="btn btn-sm btn-outline-secondary ft-profile-settings-btn"
            aria-expanded={showSettings}
            onClick={() => setShowSettings((v) => !v)}>
            {showSettings ? t('account:pw.cancel') : (
              <>
                <Icon name="gear" size={15} className="me-1" />
                {t('social:profile.settings')}
              </>
            )}
          </button>
        </div>

        {!isAdmin && <ProfileStats rows={history || []} />}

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

      {/* Doi du du lieu moi hien ca cum: neu khong, ban be / phong hien truoc roi bi chuoi va huy hieu day xuong */}
      {!isAdmin && !ready && <Loading rows={8} />}
      {!isAdmin && (
      <div hidden={!ready}>
      {/* Chuoi du doan dung - an mung khi dat moc moi (ho so cua minh) */}
      <StreakCard points={scoredPoints} celebrate />

      {/* Thanh tich: huy hieu - bam de ghim/bo ghim canh ten */}
      <Badges badges={badges} onSetFeatured={setFeatured} />

      {/* Mang luoi: ban be, doi yeu thich, phong */}
      <div className="row g-3 mb-3">
        <div className="col-12 col-lg-4">
          <FriendsList token={token} onSelectUser={onSelectUser} />
        </div>

        <div className="col-12 col-md-6 col-lg-4">
          {listCard(
            t('social:profile.favorites_title'),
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
            t('football:fav.empty'),
          )}
        </div>

        <div className="col-12 col-md-6 col-lg-4">
          {listCard(
            t('social:profile.mini_league_title'),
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
                <span className="fw-medium ft-wrap">{l.name}</span>
                <span className="ms-auto text-secondary small text-nowrap">
                  {l.memberCount} {t('miniLeague:ml.members_count')}
                </span>
              </li>
            )),
            t('miniLeague:ml.empty'),
          )}
        </div>
      </div>

      {/* Bieu do tong diem theo thoi gian - xuong duoi cung */}
      <PredictionPointsChart history={history || []} />
      </div>
      )}
    </div>
  )
}
