import { useCallback, useEffect, useRef, useState } from 'react'
import { API_BASE, authHeaders } from '../api'
import { useTranslation } from 'react-i18next'
import { relativeTime } from '../utils'
import Avatar from './Avatar'
import BadgeFlair from './BadgeFlair'
import DmChat from './DmChat'
import { FeedError, useFeed } from './RoomChat'
import Loading from './Loading'
import { confirmDialog } from './ConfirmDialog'
import { stripMentions } from '../mentions'
import { usePresence, presenceTag } from '../usePresence'
import EmptyState from './EmptyState'
import { Icon } from './icons'
import { markBack, useScreenScroll } from '../scroll'
import { DM_LIST_EVENT, dmViewing } from '../useDmUnread'
import { closeDmNotifications } from '../push'

const REFRESH_MS = 10000
const NARROW = '(max-width: 991.98px)' // messages.css: duoi muc nay danh sach va cuoc chat thay nhau

/**
 * Hop thu nhan tin rieng: danh sach hoi thoai + mo mot cuoc chat.
 *
 * Hai khung (F-56) chi la CSS: ca hai luon nam trong MOT cay. >= 992px dat canh nhau; hep hon thi hien danh sach
 * HOAC cuoc chat nhu truoc. Vi vay chi co dung mot DmChat, doi be rong cua so khong gan lai / goi lai gi va
 * khong mat tin dang go. Khong tu mo hoi thoai dau tien: mo = GET /messages/{id} = danh dau DA DOC.
 * Khi dang mo chat, danh sach khong duoc hoi lai theo chu ky (nhu truoc); rieng dong cua cuoc chat dang mo thi cap nhat
 * tu chinh tin ma DmChat vua tai (live) nen khong ton them request.
 *
 * initialUser (tu nut "Nhan tin" o ho so, hoac bam thong bao tin nhan) -> mo thang hoi thoai do. Link ?dm=<id> chi biet id:
 * cho hop thu tai xong roi mo dung dong do; khong co trong hop thu thi o lai danh sach.
 * unread / onRead: so chua doc cua App, hoi lai ngay khi vua doc tin thay vi cho het chu ky.
 */
export default function Messages({ token, myName, myAvatar, initialUser, unread, onRead, onBack, onSelectUser }) {
  const { t, i18n: { language: lang } } = useTranslation()
  const feed = useFeed(`${API_BASE}/messages`, token, 'no-store')
  const { data: list, load, put } = feed
  const [open, setOpen] = useState(initialUser?.name ? initialUser : null)
  const [wanted, setWanted] = useState(initialUser?.name ? null : initialUser?.userId ?? null) // id tu ?dm=
  const [composing, setComposing] = useState(false)
  const [friends, setFriends] = useState(null)
  const [menu, setMenu] = useState(null) // { userId, pinned, muted, top, left, up }
  const [live, setLive] = useState(null) // { userId, last } - tin cuoi cua cuoc chat dang mo
  const askedFor = useRef(null)
  // Man hep: danh sach -> cuoc chat la doi man (ve dau trang, quay lai thi ve cho cu). Hai khung canh nhau: trang dung yen
  useScreenScroll(open ? `dm:${open.userId}` : composing ? 'dm-compose' : 'dm-list', window.matchMedia(NARROW).matches)
  const presence = usePresence(token, (list || []).map((c) => c.userId))

  // Mo che do "chon ban de nhan" -> tai danh sach ban be
  const openCompose = () => {
    setComposing(true)
    setFriends(null)
    fetch(`${API_BASE}/friends`, { headers: authHeaders(token) })
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => setFriends(Array.isArray(data) ? data : []))
      .catch(() => setFriends([]))
  }

  useEffect(() => {
    load()
    // Chi hoi lai danh sach khi dang xem danh sach (khong phai dang trong 1 chat)
    const timer = setInterval(() => { if (!document.hidden && !open) load() }, REFRESH_MS)
    return () => clearInterval(timer)
  }, [load, open])

  // Mo thang mot hoi thoai khi initialUser doi (deep-link / bam Nhan tin)
  useEffect(() => { if (initialUser?.name) setOpen(initialUser) }, [initialUser])
  useEffect(() => {
    if (wanted == null || !list) return
    setWanted(null)
    const c = list.find((r) => r.userId === wanted)
    if (c) setOpen({ userId: c.userId, name: c.name, avatarUrl: c.avatarUrl })
  }, [wanted, list])

  // Cho useDmUnread biet dang xem cuoc chat nao (khong bao trung), va nhan hop thu no vua tai khi co tin moi
  useEffect(() => {
    dmViewing.current = open?.userId ?? (composing ? null : 'list')
    return () => { dmViewing.current = null }
  }, [open, composing])
  useEffect(() => {
    const onList = (e) => put(e.detail)
    window.addEventListener(DM_LIST_EVENT, onList)
    return () => window.removeEventListener(DM_LIST_EVENT, onList)
  }, [put])

  // Vua tai cuoc chat = may chu da danh dau da doc. Chi hoi lai so chua doc khi co tin vua doc that (khong phai moi chu ky)
  const readUpTo = useRef(null)
  const counter = useRef({})
  counter.current = { unread, onRead }
  const onLoaded = useCallback((userId, last) => {
    setLive({ userId, last })
    const key = `${userId}:${last.id}`
    if (readUpTo.current === key) return
    const opened = !readUpTo.current?.startsWith(`${userId}:`)
    readUpTo.current = key
    if (!opened && last.mine) return
    closeDmNotifications(userId)
    if (counter.current.unread > 0) counter.current.onRead?.()
  }, [])

  // Vua nhan tin cho nguoi chua co trong danh sach: tai lai danh sach MOT lan de co dong moi
  useEffect(() => {
    if (!live || !list || live.userId !== open?.userId || askedFor.current === live.userId) return
    if (!list.some((c) => c.userId === live.userId)) {
      askedFor.current = live.userId
      load()
    }
  }, [live, list, open, load])

  // Dong cua cuoc chat dang mo: da doc, va xem truoc la tin moi nhat dang thay ben canh
  const rows = (list || []).map((c) => {
    if (c.userId !== open?.userId || c.userId !== live?.userId) return c
    const { last } = live
    return last.recalled ? { ...c, unread: 0 } : {
      ...c, unread: 0, lastContent: last.content, lastHasImage: !!last.imageUrl,
      lastFromMe: last.mine, lastAt: last.createdAt,
    }
  })

  // Mo menu ... cua mot hoi thoai (popover noi, canh nut)
  const openMenu = (e, c) => {
    e.stopPropagation()
    if (menu && menu.userId === c.userId) {
      setMenu(null)
      return
    }
    const r = e.currentTarget.getBoundingClientRect()
    const up = r.bottom + 160 > window.innerHeight
    setMenu({
      userId: c.userId,
      pinned: c.pinned,
      muted: c.muted,
      top: up ? r.top - 6 : r.bottom + 6,
      left: Math.max(8, Math.min(r.left, window.innerWidth - 220)),
      up,
    })
  }

  const convAction = async (userId, path, method, body) => {
    setMenu(null)
    try {
      await fetch(`${API_BASE}/messages/conversation/${userId}${path}`, {
        method,
        headers: { ...authHeaders(token), 'Content-Type': 'application/json' },
        body: body ? JSON.stringify(body) : undefined,
      })
      load()
    } catch {
      /* bo qua */
    }
  }

  const deleteConv = async (userId) => {
    setMenu(null)
    const ok = await confirmDialog({
      message: t('social:dm.conv_delete_confirm'),
      confirmText: t('community:forum.delete'),
      danger: true,
    })
    if (!ok) return
    await convAction(userId, '', 'DELETE', null)
    if (open?.userId === userId) setOpen(null) // cuoc chat vua xoa dang mo o khung ben canh
  }

  // Hang hoi thoai la <li role=button>: Enter/Space mo nhu bam chuot (chi khi focus dung hang, khong phai nut ... ben trong)
  const rowKey = (e, fn) => {
    if (e.target !== e.currentTarget) return
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      fn()
    }
  }

  const pick = (u) => {
    setWanted(null)
    setComposing(false)
    setOpen({ userId: u.userId, name: u.name, avatarUrl: u.avatarUrl })
  }

  // Chon mot nguoi ban de bat dau nhan tin
  const friendPicker = () => (
    friends === null ? (
      <Loading rows={4} />
    ) : friends.length === 0 ? (
      <EmptyState icon="user">{t('social:dm.no_friends')}</EmptyState>
    ) : (
      <div className="ft-card ft-dm-list-card">
        <ul className="list-group list-group-flush">
          {friends.map((f) => (
            <li key={f.userId} className="list-group-item ft-dm-conv" role="button" tabIndex={0}
              onKeyDown={(e) => rowKey(e, () => pick(f))} onClick={() => pick(f)}>
              <Avatar name={f.name} src={f.avatarUrl} size={40} />
              <span className="fw-medium ft-dm-conv-text">{f.name}</span>
            </li>
          ))}
        </ul>
      </div>
    )
  )

  return (
    <div className={`ft-fade ft-dm-page${open ? ' is-open' : ''}`}>
      <div className="ft-dm-top">
        <button className="btn btn-link ps-0 mb-3" onClick={composing ? () => { markBack(); setComposing(false) } : onBack}>{t('common:back.default')}</button>
        <div className="d-flex align-items-center justify-content-between gap-2 mb-3">
          <h3 className="ft-page-title mb-0">
            <Icon name="mail" size={20} />
            {composing ? t('social:dm.new') : t('social:dm.title')}
          </h3>
          {!composing && (
            <button type="button" className="btn btn-sm btn-primary d-inline-flex align-items-center gap-1" onClick={openCompose}>
              <Icon name="edit" size={15} />
              {t('social:dm.new')}
            </button>
          )}
        </div>
      </div>

      <div className="ft-dm-panes">
        <div className="ft-dm-list">
          {!composing && list && feed.error && <p className="ft-chat-notice" role="status">{t('social:dm.list_stale')}</p>}
          {composing ? friendPicker() : list === null ? (
            feed.error ? <FeedError feed={feed} /> : <Loading rows={4} />
          ) : list.length === 0 ? (
            <EmptyState icon="mail">{t('social:dm.inbox_empty')}</EmptyState>
          ) : (
            <div className="ft-card ft-dm-list-card">
              <ul className="list-group list-group-flush">
                {rows.map((c) => {
                  const active = c.userId === open?.userId
                  return (
                    <li key={c.userId}
                      className={`list-group-item ft-dm-conv${c.unread > 0 ? ' is-unread' : ''}${active ? ' is-active' : ''}`}
                      role="button" tabIndex={0} aria-current={active ? 'true' : undefined}
                      onKeyDown={(e) => rowKey(e, () => pick(c))}
                      onClick={() => pick(c)}>
                      <Avatar name={c.name} src={c.avatarUrl} size={40} presence={presenceTag(presence, c.userId)} />
                      <div className="ft-dm-conv-body">
                        <div className="ft-dm-conv-line">
                          <span className="ft-dm-conv-name">
                            {c.pinned && (
                              <span className="ft-dm-conv-flag" title={t('social:dm.conv_pinned')}>
                                <Icon name="pin" size={13} title={t('social:dm.conv_pinned')} />
                              </span>
                            )}
                            <span className="ft-dm-conv-text">{c.name}</span>
                            <BadgeFlair code={c.featuredBadge} />
                            {c.muted && (
                              <span className="ft-dm-conv-flag" title={t('social:dm.conv_muted')}>
                                <Icon name="bell-off" size={13} title={t('social:dm.conv_muted')} />
                              </span>
                            )}
                          </span>
                          {c.unread > 0 && (
                            <span className="ft-dm-unread" aria-label={t('social:dm.unread_count', { count: c.unread })}>{c.unread}</span>
                          )}
                        </div>
                        <div className="ft-dm-conv-line">
                          <span className="ft-dm-conv-preview">
                            {c.lastFromMe ? `${t('social:dm.you_prefix')} ` : ''}
                            {c.lastHasImage && !c.lastContent ? t('social:dm.sent_image') : stripMentions(c.lastContent)}
                          </span>
                          <time className="ft-dm-when" dateTime={c.lastAt}>{relativeTime(c.lastAt, t, lang)}</time>
                        </div>
                      </div>
                      <button type="button" className="ft-dm-conv-more"
                        title={t('social:dm.more')} aria-label={t('social:dm.more')} aria-haspopup="menu" onClick={(e) => openMenu(e, c)}>
                        <Icon name="more" size={18} />
                      </button>
                    </li>
                  )
                })}
              </ul>
            </div>
          )}
        </div>

        <div className="ft-dm-main">
          {open ? (
            /* key: doi nguoi = cuoc chat moi hoan toan. Tin dang go, tra loi va cau tra loi ve muon cua nguoi truoc khong dinh sang */
            <DmChat key={open.userId} token={token} other={open} myName={myName} myAvatar={myAvatar} onLoaded={onLoaded}
              onBack={() => { markBack(); setOpen(null); load() }} onSelectUser={(id) => onSelectUser(id, open)} />
          ) : (
            <EmptyState icon="mail">{t('social:dm.pick')}</EmptyState>
          )}
        </div>
      </div>

      {menu && (
        <>
          <div className="ft-dm-menu-backdrop" onClick={() => setMenu(null)} />
          <div className={`ft-dm-menu${menu.up ? ' up' : ''}`}
            style={{ top: menu.top, left: menu.left }}>
            <button type="button"
              onClick={() => convAction(menu.userId, '/pin', 'POST', { pinned: !menu.pinned })}>
              <Icon name="pin" size={16} />
              {menu.pinned ? t('social:dm.conv_unpin') : t('social:dm.conv_pin')}
            </button>
            <button type="button"
              onClick={() => convAction(menu.userId, '/mute', 'POST', { muted: !menu.muted })}>
              <Icon name={menu.muted ? 'bell' : 'bell-off'} size={16} />
              {menu.muted ? t('social:dm.conv_unmute') : t('social:dm.conv_mute')}
            </button>
            <button type="button" className="text-danger" onClick={() => deleteConv(menu.userId)}>
              <Icon name="trash" size={16} />
              {t('social:dm.conv_delete')}
            </button>
          </div>
        </>
      )}
    </div>
  )
}
