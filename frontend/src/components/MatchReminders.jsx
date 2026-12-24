import { useCallback, useEffect, useState } from 'react'
import { API_BASE, authHeaders } from '../api'
import { useTranslation } from 'react-i18next'
import { relativeTime, shortTeamName } from '../utils'
import { REACTION_EMOJI, BADGE_META } from '../constants'
import Avatar from './Avatar'
import { Icon } from './icons'
import BadgeEmblem from './BadgeEmblem'
import { handleMenuKeys } from '../ui/menuKeys'
import { formatDate, formatDateTime } from '../i18n/format'

/*
 * Con so tren chuong chi dem tran trong 48 gio toi.
 *
 * Dem het 7 ngay thi con so luon o muc cao, nhin mai thanh quen va het tac dung
 * nhac nho. Danh sach ben trong van hien du 7 ngay.
 */
const BADGE_WINDOW_HOURS = 48
/*
 * Hai nhip goi lai, tach de "nhanh ma van nhe":
 * - FAST (10s): viec huong THANG den minh, muon thay gan nhu ngay - nhac @, binh luan /
 *   tra loi / cam xuc bai minh, loi moi ket ban, duoc chap nhan.
 * - SLOW (60s): thu it doi - nhac tran, admin go bai, "nhat tuan", huy hieu.
 * Deu doc DB (khong ton han muc API), va deu dung khi tab an.
 */
const FAST_MS = 45 * 1000
const SLOW_MS = 180 * 1000
const SEEN_KEY = 'ft_seen_matches'

/*
 * Moc "da xem thong bao dien dan den dau", rieng voi moc cua tab Cong dong
 * (ft_forum_seen). Hai cho dem hai thu khac nhau - tab dem bai moi, chuong dem viec
 * dinh den minh - nen dung chung mot moc thi mo cho nay se tat so cua cho kia.
 */
const NOTIF_SEEN_KEY = 'ft_forum_notif_seen'

/** Cau mo ta cho tung loai thong bao. */
const NOTIF_TEXT = {
  COMMENT: 'notifications:notif.comment', REPLY: 'notifications:notif.reply',
  REACT_POST: 'notifications:notif.react_post', REACT_COMMENT: 'notifications:notif.react_comment',
  MENTION: 'notifications:notif.mention',
  LIKE: 'notifications:notif.react_post', // du lieu cu (neu con) coi nhu tha cam xuc bai viet
}

/* Bieu tuong theo LOAI thong bao dien dan (chip nho o goc anh dai dien) */
const NOTIF_ICON = {
  COMMENT: 'comment', REPLY: 'reply',
  REACT_POST: 'smile', REACT_COMMENT: 'smile', LIKE: 'smile',
  MENTION: 'user',
}

/*
 * Cac tran da xem duoc ghi o localStorage chu khong luu tren may chu.
 *
 * Day chi la loi nhac, khong phai du lieu: doc tren may nay ma may khac van con bao
 * thi cung khong sao, doi lai khong phai them bang, them endpoint, them dong bo.
 */
function loadSeen() {
  try {
    const raw = JSON.parse(localStorage.getItem(SEEN_KEY) || '[]')
    return Array.isArray(raw) ? new Set(raw) : new Set()
  } catch {
    return new Set()
  }
}

/**
 * Chuong nhac tran: cac tran sap dien ra cua doi dang theo doi.
 *
 * Thay cho email nhac tran (da tat qua app.notify.email-enabled). Doc tu database
 * nen khong ton han muc API - goi lai dinh ky thoai mai.
 */
export default function MatchReminders({ token, myUserId, onSelectMatch, onSelectUser, onSelectPost }) {
  const { t, i18n: { language: lang } } = useTranslation()
  // Huy hieu dang mo banner "chuc mung" (bam vao dong huy hieu trong chuong)
  const [celebrate, setCelebrate] = useState(null)
  const [matches, setMatches] = useState([])
  const [open, setOpen] = useState(false)
  const [seen, setSeen] = useState(loadSeen)
  /*
   * Chup lai nhung tran CHUA xem ngay truoc khi danh dau da xem.
   * Khong co no thi mo bang ra la cham xanh bien mat cung luc - nguoi dung khong kip
   * thay cai nao la moi.
   */
  const [newAtOpen, setNewAtOpen] = useState(new Set())
  /*
   * Loi moi ket ban KHONG dung co che "da xem".
   *
   * Chung la viec can lam chu khong phai tin de doc: van con do la van phai tra loi.
   * Danh dau da xem roi tat so di thi nguoi dung quen mat co ai dang cho minh.
   */
  const [requests, setRequests] = useState([])
  const [busy, setBusy] = useState(false)
  // Loi moi cua MINH vua duoc nguoi khac chap nhan (14 ngay gan nhat)
  const [accepted, setAccepted] = useState([])
  // Ai vua binh luan / tra loi / thich bai cua minh
  const [notifs, setNotifs] = useState([])
  // Admin da go bai/cmt cua minh (kem ly do)
  const [modNotices, setModNotices] = useState([])
  // Cac lan minh "Nhat tuan" (dan dau BXH du doan mot tuan)
  const [champions, setChampions] = useState([])
  // Huy hieu vua dat -> dong "chuc mung" tren chuong
  const [badgesEarned, setBadgesEarned] = useState([])
  // Thong bao toan he thong do admin gui
  const [announcements, setAnnouncements] = useState([])
  /*
   * Moc doc lay MOT LAN luc mo trang, khong doc lai localStorage o moi lan ve.
   * Doc lai thi ngay sau khi bam mo chuong moc se nhay len "bay gio" va cham xanh
   * cua chinh nhung dong vua hien bien mat truoc mat nguoi dung.
   */
  const [notifSeen, setNotifSeen] = useState(() => localStorage.getItem(NOTIF_SEEN_KEY) || '')
  /*
   * Moc TRUOC LUC MO, giu de ve cham xanh. Ve theo notifSeen thi mo chuong ra la moc
   * nhay len "bay gio" va cham cua chinh nhung dong vua hien tat ngay truoc mat -
   * cung van de ma newAtOpen ben tran dau da phai xu ly.
   */
  const [notifSeenAtOpen, setNotifSeenAtOpen] = useState('')

  /*
   * Tach rieng thanh useCallback de goi duoc ca luc MO CHUONG, khong chi mount + dinh ky.
   * Khong co no thi sau khi ban minh vua dong y, phai doi toi 10 phut hoac tai lai trang
   * moi thay thong bao - bam mo chuong khong lam gi ca.
   */
  // Nhom NHANH (10s): viec huong thang den minh. Hong thi im lang, khong lam phien.
  const loadFast = useCallback(() => {
    if (!token) return
    const opts = { headers: authHeaders(token) }
    fetch(`${API_BASE}/forum/notifications`, opts)
      .then((res) => (res.ok ? res.json() : []))
      .then(setNotifs)
      .catch(() => {})
    fetch(`${API_BASE}/friends/requests`, opts)
      .then((res) => (res.ok ? res.json() : []))
      .then(setRequests)
      .catch(() => {})
    fetch(`${API_BASE}/friends/accepted`, opts)
      .then((res) => (res.ok ? res.json() : []))
      .then(setAccepted)
      .catch(() => {})
  }, [token])

  // Nhom CHAM (60s): thu it doi.
  const loadSlow = useCallback(() => {
    if (!token) return
    const opts = { headers: authHeaders(token) }
    fetch(`${API_BASE}/favorites/upcoming`, opts)
      .then((res) => (res.ok ? res.json() : []))
      .then(setMatches)
      .catch(() => {})
    fetch(`${API_BASE}/forum/moderation-notices`, opts)
      .then((res) => (res.ok ? res.json() : []))
      .then(setModNotices)
      .catch(() => {})
    fetch(`${API_BASE}/predictions/champions/mine`, opts)
      .then((res) => (res.ok ? res.json() : []))
      .then(setChampions)
      .catch(() => {})
    fetch(`${API_BASE}/predictions/badges/recent`, opts)
      .then((res) => (res.ok ? res.json() : []))
      .then(setBadgesEarned)
      .catch(() => {})
    fetch(`${API_BASE}/announcements`, opts)
      .then((res) => (res.ok ? res.json() : []))
      .then(setAnnouncements)
      .catch(() => {})
  }, [token])

  useEffect(() => {
    if (!token) {
      setMatches([])
      return undefined
    }
    loadFast()
    loadSlow()
    const fast = setInterval(() => { if (!document.hidden) loadFast() }, FAST_MS)
    const slow = setInterval(() => { if (!document.hidden) loadSlow() }, SLOW_MS)
    return () => { clearInterval(fast); clearInterval(slow) }
  }, [token, loadFast, loadSlow])

  if (!token) {
    return null
  }

  /*
   * Con so tren chuong chi dem tran SAP DA, khong dem tran da xong.
   * Ket qua van nam trong danh sach de xem lai, nhung no khong phai viec can lam gap -
   * de no keu so do thi con so mat y nghia "sap den gio".
   */
  const soonLimit = Date.now() + BADGE_WINDOW_HOURS * 3600 * 1000
  const soonCount = matches.filter((m) => {
    if (seen.has(m.matchId)) return false
    /*
     * Du doan vua duoc cham diem CUNG duoc dem, du tran da xong.
     * Diem so la thu nguoi dung cho doi - im lang o day thi ho phai tu vao trang
     * lich su moi biet minh duoc bao nhieu.
     */
    if (m.myPoints != null) return true
    if (m.status === 'FINISHED') return false
    /*
     * Tran SAP DA nhung MINH DA DU DOAN roi -> khong keu so do nua. So do o day chi de
     * NHAC du doan truoc gio bong lan; da du doan thi viec do xong, keu them la nhac lai
     * chinh viec minh vua lam -> tuong nham la "co thong bao moi".
     */
    if (m.myHomeScore != null) return false
    return new Date(m.utcDate).getTime() <= soonLimit
  }).length

  // Chua bao gio mo chuong -> coi nhu chua doc dong nao. Loi moi da chap nhan dung
  // chung moc "da xem hoat dong" voi thong bao dien dan (cung la viec da xay ra voi minh).
  const unreadNotifs = notifs.filter((n) => !notifSeen || n.createdAt > notifSeen)
  const unreadAccepted = accepted.filter((a) => !notifSeen || a.since > notifSeen)
  const unreadMod = modNotices.filter((m) => !notifSeen || m.createdAt > notifSeen)
  const unreadChamp = champions.filter((c) => !notifSeen || c.awardedAt > notifSeen)
  const unreadBadges = badgesEarned.filter((b) => !notifSeen || b.earnedAt > notifSeen)
  const unreadAnn = announcements.filter((a) => !notifSeen || a.createdAt > notifSeen)

  // Loi moi DEN luon duoc dem, khong tru theo "da xem"
  const badgeCount = soonCount + requests.length + unreadNotifs.length + unreadAccepted.length
    + unreadMod.length + unreadChamp.length + unreadBadges.length + unreadAnn.length

  const answer = async (userId, method, path) => {
    setBusy(true)
    try {
      await fetch(`${API_BASE}/friends/${userId}${path}`, { method, headers: authHeaders(token) })
      setRequests((list) => list.filter((r) => r.userId !== userId))
    } finally {
      setBusy(false)
    }
  }

  const markNotifsSeen = () => {
    const now = new Date().toISOString()
    setNotifSeen(now)
    try {
      localStorage.setItem(NOTIF_SEEN_KEY, now)
    } catch {
      // Trinh duyet chan localStorage (che do rieng tu) -> bo qua, chuong van chay
    }
  }

  const markAllSeen = () => {
    /*
     * Chi giu id cua cac tran DANG trong danh sach. Tran da da xong thi bo ra,
     * khong thi danh sach nay phinh mai khong bao gio nho lai.
     */
    const ids = matches.map((m) => m.matchId)
    setSeen(new Set(ids))
    try {
      localStorage.setItem(SEEN_KEY, JSON.stringify(ids))
    } catch {
      // Trinh duyet chan localStorage (che do rieng tu) -> bo qua, chuong van chay
    }
  }

  const formatKickoff = (utcDate) => {
    const d = new Date(utcDate)
    const hours = Math.round((d.getTime() - Date.now()) / 3600000)
    const clock = formatDateTime(d, lang, {
      weekday: 'short', day: '2-digit', month: '2-digit',
      hour: '2-digit', minute: '2-digit',
    })
    // Duoi 1 ngay thi "con X gio" de doc nhanh hon la ngay thang
    return hours <= 24 ? `${clock} · ${t('notifications:rem.in_hours', { h: Math.max(0, hours) })}` : clock
  }

  /*
   * Mot dong tran dau, dung chung cho phan KET QUA (da xong) o tren va NHAC TRAN
   * (sap toi) o duoi. Da xong thi hien ti so + du doan dung/sai; sap toi thi dem gio.
   */
  // Cung dieu kien voi cham "chua xem" o tung dong: chi them lop is-unread de to nen, khong doi moc da xem
  const isNew = (time) => !notifSeenAtOpen || time > notifSeenAtOpen

  const renderMatchRow = (m) => (
    <button
      key={`m-${m.matchId}`}
      className={`ft-user-menu-item ft-notif-match${newAtOpen.has(m.matchId) ? ' is-unread' : ''}`}
      onClick={() => { setOpen(false); onSelectMatch(m.matchId) }}
    >
      <span className="d-block small fw-semibold">
        {newAtOpen.has(m.matchId) && <span className="ft-rem-dot" />}
        {shortTeamName(m.homeTeam)}
        {m.status === 'FINISHED'
          ? ` ${m.homeScore ?? '-'} - ${m.awayScore ?? '-'} `
          : ' vs '}
        {shortTeamName(m.awayTeam)}
      </span>
      <span className="d-block text-secondary" style={{ fontSize: 'var(--ft-fs-caption)' }}>
        {m.status === 'FINISHED' ? t('notifications:rem.finished') : formatKickoff(m.utcDate)}
      </span>
      {m.followedTeamName && (
        <span className="d-block text-secondary" style={{ fontSize: 'var(--ft-fs-caption)' }}>
          <Icon name="star" size={12} className="ft-icon-inline" /> {shortTeamName(m.followedTeamName)}
        </span>
      )}
      {m.myHomeScore != null && (
        <>
          {/* Du doan da duoc cham diem -> bao ro DUNG hay SAI, khong chi mot con so.
              Luu y x2: diem co the nhan doi nen trung ti so = 3 HOAC 6, dung ket qua = 1 HOAC 2,
              sai = 0. Phan loai theo gia tri diem (khong chi === 3 / === 1) de khong bi
              nham du doan da x2 thanh "doan sai". */}
          {m.myPoints != null && (() => {
            const exact = m.myPoints === 3 || m.myPoints === 6
            const partial = m.myPoints === 1 || m.myPoints === 2
            const cls = exact ? 'text-success' : partial ? 'text-warning' : 'text-danger'
            const label = exact ? t('notifications:rem.pred_exact') : partial ? t('notifications:rem.pred_partial') : t('notifications:rem.pred_wrong')
            return (
              <span className={`d-block fw-semibold ${cls}`} style={{ fontSize: 'var(--ft-fs-caption)' }}>
                <Icon name={m.myPoints > 0 ? 'check' : 'close'} size={12} className="ft-icon-inline" /> {label}
                {m.myPoints > 0 && <span className="ft-num ms-1">+{m.myPoints}</span>}
                {(m.myPoints === 2 || m.myPoints === 6) && (
                  <span className="ft-x2-tag" title={t('predictions:x2.earned')}>{t('predictions:x2.mark')}</span>
                )}
              </span>
            )
          })()}
          <span className="d-block text-secondary" style={{ fontSize: 'var(--ft-fs-caption)' }}>
            {t('notifications:rem.my_pick')} {m.myHomeScore}-{m.myAwayScore}
          </span>
        </>
      )}
    </button>
  )

  /* Mot dong thong bao dien dan: ai do binh luan / tra loi / thich bai cua minh. */
  const renderForumNotif = (n) => (
    <button
      key={`n-${n.postId}-${n.actorId}-${n.createdAt}`}
      className={`ft-user-menu-item ft-notif-item${isNew(n.createdAt) ? ' is-unread' : ''}`}
      onClick={() => { setOpen(false); onSelectPost(n.postId) }}
    >
      {/* Anh nguoi lam + chip nho bao LOAI thong bao (binh luan / tra loi / cam xuc / nhac ten) */}
      <span className="ft-notif-av">
        <Avatar name={n.actorName} src={n.actorAvatar} size={34} />
        <span className="ft-notif-kind" aria-hidden="true">
          <Icon name={NOTIF_ICON[n.kind] || 'comment'} size={11} />
        </span>
      </span>
      <span style={{ minWidth: 0 }}>
        <span className="d-block small">
          {(!notifSeenAtOpen || n.createdAt > notifSeenAtOpen) && <span className="ft-rem-dot" />}
          <strong>{n.actorName}</strong> {t(NOTIF_TEXT[n.kind])}          {n.reactionType && REACTION_EMOJI[n.reactionType] ? ` ${REACTION_EMOJI[n.reactionType]}` : ''}
        </span>
        {n.excerpt && (
          <span className="d-block text-secondary text-truncate" style={{ fontSize: 'var(--ft-fs-caption)' }}>
            {n.excerpt}
          </span>
        )}
        <span className="d-block text-secondary" style={{ fontSize: 'var(--ft-fs-caption)' }}>
          {relativeTime(n.createdAt, t, lang)}
        </span>
      </span>
    </button>
  )

  /* Mot dong: chuc mung minh "Nhat tuan". Hien khoang ngay cua tuan + so diem. */
  const renderChampion = (c, key) => {
    const monday = new Date(c.weekStart)
    const sunday = new Date(monday)
    sunday.setDate(sunday.getDate() + 6)
    const dm = (d) => formatDate(d, lang, { day: '2-digit', month: '2-digit' })
    return (
      <div key={key} className={`ft-user-menu-item ft-notif-item${isNew(c.awardedAt) ? ' is-unread' : ''}`} style={{ cursor: 'default' }}>
        <span className="ft-notif-tile is-gold" aria-hidden="true"><Icon name="trophy" size={18} /></span>
        <span style={{ minWidth: 0 }}>
          <span className="d-block small fw-semibold text-warning">
            {(!notifSeenAtOpen || c.awardedAt > notifSeenAtOpen) && <span className="ft-rem-dot" />}
            {t('predictions:champ.congrats', { count: c.points })}
          </span>
          <span className="d-block text-secondary" style={{ fontSize: 'var(--ft-fs-caption)' }}>
            {dm(monday)} – {dm(sunday)}
          </span>
        </span>
      </div>
    )
  }

  /* Mot dong: chuc mung vua dat huy hieu moi. Chi thong bao, khong bam. */
  const renderBadgeEarned = (b, key) => {
    const meta = BADGE_META[b.code]
    if (!meta) return null
    return (
      <button key={key} type="button" className={`ft-user-menu-item ft-notif-item${isNew(b.earnedAt) ? ' is-unread' : ''}`}
        onClick={() => { setOpen(false); setCelebrate(b) }}>
        <span className="ft-notif-tile is-badge" aria-hidden="true"><BadgeEmblem code={b.code} size={30} /></span>
        <span style={{ minWidth: 0 }}>
          <span className="d-block small fw-semibold text-warning">
            {(!notifSeenAtOpen || b.earnedAt > notifSeenAtOpen) && <span className="ft-rem-dot" />}
            {t('predictions:badge.congrats_named', { badge: t(meta.titleKey) })}
          </span>
          <span className="d-block text-secondary" style={{ fontSize: 'var(--ft-fs-caption)' }}>
            {relativeTime(b.earnedAt, t, lang)}
          </span>
        </span>
      </button>
    )
  }

  /* Mot dong: thong bao toan he thong do admin gui. Khong bam. */
  const renderAnnouncement = (a) => (
    <div key={`ann-${a.id}`} className={`ft-user-menu-item ft-notif-item${isNew(a.createdAt) ? ' is-unread' : ''}`} style={{ cursor: 'default' }}>
      <span className="ft-notif-tile" aria-hidden="true"><Icon name="megaphone" size={18} /></span>
      <span style={{ minWidth: 0 }}>
        <span className="d-block small fw-semibold">
          {(!notifSeenAtOpen || a.createdAt > notifSeenAtOpen) && <span className="ft-rem-dot" />}
          {a.title}
        </span>
        <span className="d-block small" style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{a.body}</span>
        <span className="d-block text-secondary" style={{ fontSize: 'var(--ft-fs-caption)' }}>
          {relativeTime(a.createdAt, t, lang)}
        </span>
      </span>
    </div>
  )

  /* Mot dong: admin da go bai/cmt cua minh, kem ly do. Khong bam duoc (noi dung da mat). */
  const renderModNotice = (m, key) => (
    <div key={key} className={`ft-user-menu-item ft-notif-item${isNew(m.createdAt) ? ' is-unread' : ''}`} style={{ cursor: 'default' }}>
      <span className="ft-notif-tile is-danger" aria-hidden="true"><Icon name="trash" size={18} /></span>
      <span style={{ minWidth: 0 }}>
        <span className="d-block small fw-semibold text-danger">
          {(!notifSeenAtOpen || m.createdAt > notifSeenAtOpen) && <span className="ft-rem-dot" />}
          {m.targetType === 'POST' ? t('community:mod.post_removed') : t('community:mod.comment_removed')}
        </span>
        {m.reason && (
          <span className="d-block small">{t('community:mod.reason_label')} {m.reason}</span>
        )}
        {m.excerpt && (
          <span className="d-block text-secondary text-truncate" style={{ fontSize: 'var(--ft-fs-caption)' }}>
            “{m.excerpt}”
          </span>
        )}
        <span className="d-block text-secondary" style={{ fontSize: 'var(--ft-fs-caption)' }}>
          {relativeTime(m.createdAt, t, lang)}
        </span>
      </span>
    </div>
  )

  /* Mot dong: nguoi khac vua chap nhan loi moi ket ban cua minh. Bam vao mo ho so ho. */
  const renderFriendAccepted = (a) => (
    <button
      key={`a-${a.userId}`}
      className={`ft-user-menu-item ft-notif-item${isNew(a.since) ? ' is-unread' : ''}`}
      onClick={() => { setOpen(false); onSelectUser(a.userId) }}
    >
      <span className="ft-notif-av">
        <Avatar name={a.name} src={a.avatarUrl} size={34} />
        <span className="ft-notif-kind" aria-hidden="true"><Icon name="user" size={11} /></span>
      </span>
      <span style={{ minWidth: 0 }}>
        <span className="d-block small">
          {(!notifSeenAtOpen || a.since > notifSeenAtOpen) && <span className="ft-rem-dot" />}
          <strong>{a.name}</strong> {t('social:friend.accepted_you')}
        </span>
        <span className="d-block text-secondary" style={{ fontSize: 'var(--ft-fs-caption)' }}>
          {relativeTime(a.since, t, lang)}
        </span>
      </span>
    </button>
  )

  /*
   * Mot loi moi ket ban: avatar + cau moi (duoc xuong dong), hai nut o HANG DUOI.
   *
   * Truoc day nhet ca cau va hai nut tren mot hang, cau dai "X muon ket ban voi ban" bi
   * cat cut con "X muon ket..." vi khong du cho. Cho nut xuong hang rieng thi chu thong.
   */
  const renderFriendRequest = (r) => (
    <div key={`r-${r.userId}`} className="ft-notif-item ft-notif-request px-2 py-2">
      <button type="button" className="ft-avatar-btn"
        onClick={() => { setOpen(false); onSelectUser(r.userId) }}>
        <Avatar name={r.name} src={r.avatarUrl} size={34} />
      </button>
      <div style={{ minWidth: 0, flex: 1 }}>
        <button type="button" className="ft-name-link small d-block text-start"
          style={{ whiteSpace: 'normal' }}
          onClick={() => { setOpen(false); onSelectUser(r.userId) }}>
          {t('social:friend.wants_to_add', { name: r.name })}
        </button>
        <div className="d-flex gap-2 mt-1">
          <button className="btn btn-sm btn-primary" disabled={busy}
            onClick={() => answer(r.userId, 'POST', '/accept')}>
            {t('social:friend.accept')}
          </button>
          <button className="btn btn-sm btn-outline-secondary" disabled={busy}
            onClick={() => answer(r.userId, 'DELETE', '')}>
            {t('social:friend.decline')}
          </button>
        </div>
      </div>
    </div>
  )

  /*
   * Mot luong duy nhat, khong chia khoi.
   *
   * TREN - viec DA xay ra (loi moi, hoat dong ve bai viet, ket qua du doan), moi nhat
   * len dau nhu mot khung chat.
   * DUOI - tran SAP da, gan gio nhat truoc.
   *
   * Tach hai phan vi chung nguoc chieu thoi gian: tron chung mot truc "moi nhat len dau"
   * thi tran tuong lai luon day het thong bao da xay ra xuong duoi.
   */
  const finished = matches.filter((m) => m.status === 'FINISHED')
  const upcoming = matches.filter((m) => m.status !== 'FINISHED')
    .sort((a, b) => new Date(a.utcDate) - new Date(b.utcDate))

  const activity = [
    ...requests.map((r) => ({ id: `r-${r.userId}`, time: r.since, node: renderFriendRequest(r) })),
    ...notifs.map((n) => ({ id: `n-${n.postId}-${n.actorId}-${n.createdAt}`, time: n.createdAt, node: renderForumNotif(n) })),
    ...accepted.map((a) => ({ id: `a-${a.userId}`, time: a.since, node: renderFriendAccepted(a) })),
    ...modNotices.map((m, i) => ({ id: `mod-${m.createdAt}-${i}`, time: m.createdAt, node: renderModNotice(m, `mod-${m.createdAt}-${i}`) })),
    ...champions.map((c, i) => ({ id: `champ-${c.weekStart}-${i}`, time: c.awardedAt, node: renderChampion(c, `champ-${c.weekStart}-${i}`) })),
    ...badgesEarned.map((b) => ({ id: `badge-${b.code}`, time: b.earnedAt, node: renderBadgeEarned(b, `badge-${b.code}`) })),
    ...announcements.map((a) => ({ id: `ann-${a.id}`, time: a.createdAt, node: renderAnnouncement(a) })),
    ...finished.map((m) => ({ id: `f-${m.matchId}`, time: m.utcDate, node: renderMatchRow(m) })),
  ].sort((a, b) => new Date(b.time) - new Date(a.time))

  return (
    <div
      className="ft-user-menu"
      tabIndex={-1}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false)
      }}
      onKeyDown={(e) =>
        handleMenuKeys(e, {
          open,
          close: () => setOpen(false),
          trigger: e.currentTarget.querySelector('.ft-bell-btn'),
          panel: null, // bang thong bao co nut long nhau (ket ban...) -> chi ho tro Esc, Tab di binh thuong
        })
      }
    >
      <button
        type="button"
        className="ft-hbtn ft-bell-btn"
        aria-label={badgeCount > 0 ? `${t('notifications:rem.title')} (${badgeCount})` : t('notifications:rem.title')}
        aria-expanded={open}
        onClick={() => {
          const next = !open
          setOpen(next)
          if (next) {
            loadFast() // tai lai ngay de thay hoat dong vua xay ra, khong doi het chu ky
            loadSlow()
            setNewAtOpen(new Set(matches.filter((m) => !seen.has(m.matchId)).map((m) => m.matchId)))
            markAllSeen()
            setNotifSeenAtOpen(notifSeen)
            markNotifsSeen()
          }
        }}
        title={t('notifications:rem.title')}
      >
        <Icon name="bell" />
        {badgeCount > 0 && <span className="ft-rem-badge" aria-hidden="true">{badgeCount}</span>}
      </button>

      {open && (
        <div className="ft-user-menu-panel ft-fade" style={{ minWidth: 300, maxWidth: 360 }}>
          <div className="ft-bell-head">{t('notifications:notif.heading')}</div>
          <div className="ft-bell-scroll">
            {activity.length === 0 && upcoming.length === 0 ? (
              <div className="ft-bell-empty">
                <span className="ft-notif-tile" aria-hidden="true"><Icon name="bell" size={18} /></span>
                <p className="text-secondary small mb-0">{t('notifications:rem.empty')}</p>
              </div>
            ) : (
              <>
                {activity.map((a) => <div key={a.id}>{a.node}</div>)}
                {upcoming.length > 0 && activity.length > 0 && (
                  <div className="ft-bell-sep">{t('notifications:notif.upcoming')}</div>
                )}
                {upcoming.map((m) => renderMatchRow(m))}
              </>
            )}
          </div>
        </div>
      )}

      {celebrate && (() => {
        const meta = BADGE_META[celebrate.code]
        if (!meta) return null
        return (
          <div className="ft-badge-celebrate-backdrop" onClick={() => setCelebrate(null)}>
            <div className="ft-badge-celebrate ft-fade" onClick={(e) => e.stopPropagation()}>
              <div className="ft-badge-celebrate-icon"><BadgeEmblem code={celebrate.code} size={88} /></div>
              <div className="ft-badge-celebrate-title">{t('predictions:badge.congrats_named', { badge: t(meta.titleKey) })}</div>
              <div className="ft-badge-celebrate-desc">{t(meta.descKey)}</div>
              <p className="text-secondary small mb-3">{t('predictions:badge.celebrate_hint')}</p>
              <div className="d-flex gap-2 justify-content-center">
                <button type="button" className="btn btn-sm btn-primary"
                  onClick={() => { setCelebrate(null); if (myUserId) onSelectUser(myUserId) }}>
                  <Icon name="pin" size={15} className="ft-icon-inline" /> {t('predictions:badge.celebrate_pin')}
                </button>
                <button type="button" className="btn btn-sm btn-outline-secondary"
                  onClick={() => setCelebrate(null)}>
                  {t('predictions:badge.celebrate_later')}
                </button>
              </div>
            </div>
          </div>
        )
      })()}
    </div>
  )
}
