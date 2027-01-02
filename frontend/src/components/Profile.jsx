import { shortTeamName } from '../utils'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { API_BASE, authHeaders } from '../api'
import { BADGE_META } from '../constants'
import { responseError } from '../errors'
import { settledRows, summarize } from '../predictionAnalytics'
import { useTranslation } from 'react-i18next'
import { useAuthorPosts } from '../useAuthorPosts'
import AvatarUpload from './AvatarUpload'
import CoverUpload from './CoverUpload'
import ChangePassword from './ChangePassword'
import DisplayName from './DisplayName'
import NotificationToggle from './NotificationToggle'
import OnlineStatusToggle from './OnlineStatusToggle'
import AccentPicker from './AccentPicker'
import ProfileStats from './ProfileStats'
import FriendsList from './FriendsList'
import Loading from './Loading'
import ErrorState from './ErrorState'
import AchievementShowcase from './profile/AchievementShowcase'
import PerformanceOverview from './profile/PerformanceOverview'
import ProfileAnalytics from './profile/ProfileAnalytics'
import ProfileActivity from './profile/ProfileActivity'
import ProfileTools from './profile/ProfileTools'
import ProfileTabs, { ProfilePanel, useProfileTab } from './profile/ProfileTabs'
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
 * Ben duoi la 5 tab: Tong quan / Thong ke / Thanh tich / Hoat dong / Ban be, moi tab mot mat phang chia bang duong ke manh, khong
 * phai nhieu the. Dang xem tab nao chi ve tab do.
 *
 * Hai o cai dat (ten hien thi, mat khau) an sau nut "Cai dat": chung la thu thinh
 * thoang moi dung den mot lan, khong dang chiem cho ngay dau trang.
 */
export default function Profile({ token, userId, userEmail, hasPassword, viaGoogle, displayName,
  avatarUrl, isAdmin, onAvatarSaved, onDisplayNameSaved, onSelectUser, onSelectPost, onMessage, online, favorites, onBack,
  onSelectTeam, onGoToMiniLeague, onTokenRenewed }) {
  const { t } = useTranslation()
  const [leagues, setLeagues] = useState([])
  const [champions, setChampions] = useState([])
  const [badges, setBadges] = useState(null) // null = dang tai
  // /predictions/mine - mot lan tai, ba khoi ben duoi dung chung (F-69); null = dang tai
  const [history, setHistory] = useState(null)
  const [historyError, setHistoryError] = useState(null)
  const posts = useAuthorPosts(userId, token) // chi tai khi mo tab Hoat dong
  const [tab, setTab] = useProfileTab('me')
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
      setChampions([])
      return
    }
    fetch(`${API_BASE}/leagues/my`, { headers: authHeaders(token) })
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => setLeagues(data))
      .catch(() => setLeagues([]))
    // So lan "Nhat tuan" - hien huy hieu canh ten
    fetch(`${API_BASE}/predictions/champions/mine`, { headers: authHeaders(token) })
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => setChampions(Array.isArray(data) ? data : []))
      .catch(() => setChampions([]))
  }, [token, isAdmin])

  useEffect(loadBadges, [loadBadges])

  // Moi so lieu du doan cua trang deu gop tu mot danh sach nay
  useEffect(() => {
    setHistoryError(null)
    setHistory(null) // doi tai khoan: khong giu so lieu cua nguoi truoc
    if (!token || isAdmin) return undefined
    let cancelled = false
    fetch(`${API_BASE}/predictions/mine`, { headers: authHeaders(token) })
      .then(async (res) => { if (!res.ok) throw await responseError(res); return res.json() })
      .then((data) => { if (!cancelled) setHistory(Array.isArray(data) ? data : []) })
      .catch((err) => { if (!cancelled) { setHistoryError(err); setHistory([]) } })
    return () => { cancelled = true }
  }, [token, isAdmin])

  const settled = useMemo(() => settledRows(history || []), [history])
  const summary = useMemo(() => summarize(settled), [settled])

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
  // So lieu chua tai duoc thi khong lam the: the sai con te hon khong co the
  const card = ready && !historyError ? { summary, featured: featured?.code, weeklyWins: champions.length } : null

  /** Mot danh sach ngan o cuoi tab Tong quan. */
  const shortList = (title, count, items, emptyText) => (
    <div>
      <h4 className="ft-ptitle">{title} <span className="ft-pcount ft-num">{count}</span></h4>
      {items.length === 0 ? <p className="ft-pnote">{emptyText}</p> : <ul className="ft-plist">{items}</ul>}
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
            onSaved={onAvatarSaved} online={online} />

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
            {champions.length > 0 && (
              <span className="ft-lb-crown mt-1">
                <Icon name="trophy" size={13} />
                {t('social:profile.weekly_wins')} ×{champions.length}
              </span>
            )}
          </div>

          <div className="ft-profile-settings-btn ft-profile-tools">
            {/* displayName luon do backend tra ve (chua dat thi la ten mac dinh). Thieu ten thi an, khong thay bang email */}
            {displayName && <ProfileTools userId={userId} name={displayName} avatarUrl={avatarUrl} card={isAdmin ? undefined : card} />}
            <button type="button" className="btn btn-sm btn-outline-secondary"
              aria-expanded={showSettings}
              onClick={() => setShowSettings((v) => !v)}>
              {showSettings ? t('account:pw.cancel') : (
                <>
                  <Icon name="gear" size={16} /> {t('social:profile.settings')}
                </>
              )}
            </button>
          </div>
        </div>

        {!isAdmin && <ProfileStats summary={summary} pending={(history || []).length - summary.settled} />}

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

        {!isAdmin && <ProfileTabs tab={tab} onChange={setTab} />}
      </div>

      {/* Quan tri vien khong thi dau: chi co phan danh tinh, khong co tab nao */}
      {!isAdmin && !ready && <Loading rows={8} />}
      {!isAdmin && ready && (
        <ProfilePanel tab={tab}>
          {tab === 'overview' && (
            <>
              <section className="ft-psec">
                {historyError ? <ErrorState error={historyError} /> : <PerformanceOverview summary={summary} celebrate />}
              </section>
              <section className="ft-psec ft-pcols">
                {shortList(
                  t('social:profile.favorites_title'),
                  favorites.length,
                  favorites.map((f) => (
                    <li key={f.teamId}>
                      <button type="button" onClick={() => onSelectTeam(f.teamId)}>
                        {f.teamCrest && <img src={f.teamCrest} alt="" width="24" height="24" loading="lazy" />}
                        <span className="text-truncate" title={f.teamName}>{shortTeamName(f.teamName)}</span>
                        <Icon name="chevron-right" size={16} />
                      </button>
                    </li>
                  )),
                  t('football:fav.empty'),
                )}
                {shortList(
                  t('social:profile.mini_league_title'),
                  leagues.length,
                  leagues.map((l) => (
                    <li key={l.id}>
                      <button type="button" onClick={onGoToMiniLeague}>
                        <span className="ft-wrap">{l.name}</span>
                        <span className="ft-pnote">{l.memberCount} {t('miniLeague:ml.members_count')}</span>
                        <Icon name="chevron-right" size={16} />
                      </button>
                    </li>
                  )),
                  t('miniLeague:ml.empty'),
                )}
              </section>
            </>
          )}
          {tab === 'stats' && (historyError ? <ErrorState error={historyError} /> : <ProfileAnalytics summary={summary} />)}
          {tab === 'achievements' && (
            <AchievementShowcase badges={badges} weeklyWins={champions.length} champions={champions} onSetFeatured={setFeatured} />
          )}
          {tab === 'activity' && (historyError ? <ErrorState error={historyError} />
            : <ProfileActivity posts={posts} settled={settled} champions={champions} badges={badges} onSelectPost={onSelectPost} />)}
          {tab === 'friends' && <FriendsList token={token} onSelectUser={onSelectUser} onMessage={onMessage} />}
        </ProfilePanel>
      )}
    </div>
  )
}
