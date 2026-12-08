import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { API_BASE, authHeaders } from '../api'
import { useTranslation } from '../i18n'
import { imageUploadEnabled, uploadMedia } from '../cloudinary'
import { giphyEnabled } from '../giphy'
import { REACTIONS, REACTION_EMOJI } from '../constants'
import { relativeTime, isVideoUrl } from '../utils'
import Avatar from './Avatar'
import GifPicker from './GifPicker'
import Loading from './Loading'
import MentionInput from './MentionInput'
import { confirmDialog } from './ConfirmDialog'
import { renderMentions, stripMentions } from '../mentions'
import { usePresence, presenceTag } from '../usePresence'
import EmptyState from './EmptyState'
import { Icon } from './icons'

const MAX = 2000
const REFRESH_MS = 8000

/**
 * Luong nhan tin 1-1 voi mot nguoi ban. Hoi lai moi 8 giay (khong dung WebSocket).
 * Tin cua minh nam ben phai; co "Da xem" khi doi phuong da doc.
 */
export default function DmChat({ token, other, myName, myAvatar, onBack, onSelectUser }) {
  const { t, lang } = useTranslation()
  const presence = usePresence(token, other ? [other.userId] : [])
  const [messages, setMessages] = useState(null)
  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)
  const [showGif, setShowGif] = useState(false)
  const [reactFor, setReactFor] = useState(null) // id tin dang mo bang cam xuc
  const [menu, setMenu] = useState(null) // { id, mine, pinned, top, left, up } - menu ... dang mo
  const [replyTo, setReplyTo] = useState(null) // tin dang tra loi
  const fileRef = useRef(null)
  const scrollRef = useRef(null)
  const stick = useRef(true)

  const load = useCallback(() => {
    if (!token || !other) return
    fetch(`${API_BASE}/messages/${other.userId}`, { headers: authHeaders(token), cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => setMessages(Array.isArray(data) ? data : []))
      .catch(() => setMessages([]))
  }, [token, other])

  // Doi cuoc tro chuyen: xoa tin cu, bam lai xuong day
  useEffect(() => {
    stick.current = true
    setMessages(null)
  }, [other?.userId])

  useEffect(() => {
    load()
    const timer = setInterval(() => { if (!document.hidden) load() }, REFRESH_MS)
    return () => clearInterval(timer)
  }, [load])

  const scrollToBottom = useCallback(() => {
    const el = scrollRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [])

  // Bam vao trich dan -> nhay toi tin goc va nhay sang
  const jumpTo = (mid) => {
    const el = scrollRef.current?.querySelector(`[data-mid="${mid}"]`)
    if (!el) return
    el.scrollIntoView({ behavior: 'smooth', block: 'center' })
    el.classList.add('ft-dm-flash')
    setTimeout(() => el.classList.remove('ft-dm-flash'), 1300)
  }

  // Cuon xuong cuoi khi co tin moi (neu dang o gan day). Layout effect de tranh nhay.
  useLayoutEffect(() => {
    if (stick.current) scrollToBottom()
  }, [messages, scrollToBottom])

  const post = async (body) => {
    const res = await fetch(`${API_BASE}/messages/${other.userId}`, {
      method: 'POST',
      headers: { ...authHeaders(token), 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
    if (res.ok) {
      stick.current = true
      load()
    }
  }

  const replyId = () => replyTo?.id ?? null

  const send = async (e) => {
    e.preventDefault()
    const content = text.trim()
    if (!content || sending) return
    setSending(true)
    try {
      await post({ content, replyToId: replyId() })
      setText('')
      setReplyTo(null)
    } finally {
      setSending(false)
    }
  }

  const sendImage = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setSending(true)
    try {
      await post({ imageUrl: await uploadMedia(file), replyToId: replyId() })
      setReplyTo(null)
    } catch {
      /* bo qua */
    } finally {
      setSending(false)
    }
  }

  const sendGif = async (url) => {
    setShowGif(false)
    await post({ imageUrl: url, replyToId: replyId() })
    setReplyTo(null)
  }

  // Tha / doi / go cam xuc mot tin
  const react = async (messageId, type) => {
    setReactFor(null)
    try {
      await fetch(`${API_BASE}/messages/react/${messageId}`, {
        method: 'POST',
        headers: { ...authHeaders(token), 'Content-Type': 'application/json' },
        body: JSON.stringify({ type }),
      })
      load()
    } catch {
      /* bo qua */
    }
  }

  const callMsg = async (path, body) => {
    try {
      await fetch(`${API_BASE}/messages/${path}`, {
        method: 'POST',
        headers: { ...authHeaders(token), 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      load()
    } catch {
      /* bo qua */
    }
  }

  // Mo menu ... - dinh vi noi (fixed) ngay canh nut, khong bi khung cuon cat
  const openMenu = (e, m) => {
    if (menu && menu.id === m.id) {
      setMenu(null)
      return
    }
    const r = e.currentTarget.getBoundingClientRect()
    const up = r.bottom + 170 > window.innerHeight
    setReactFor(null)
    setMenu({
      id: m.id,
      mine: m.mine,
      pinned: m.pinned,
      top: up ? r.top - 6 : r.bottom + 6,
      left: Math.max(8, Math.min(r.left, window.innerWidth - 208)),
      up,
    })
  }

  const recall = async (id, forEveryone) => {
    setMenu(null)
    const ok = await confirmDialog({
      message: forEveryone ? t('dm_recall_all_confirm') : t('dm_recall_me_confirm'),
      confirmText: t('dm_recall'),
      danger: true,
    })
    if (!ok) return
    callMsg(`recall/${id}`, { forEveryone })
  }

  const pin = (id, pinned) => {
    setMenu(null)
    callMsg(`pin/${id}`, { pinned })
  }

  const onScroll = () => {
    const el = scrollRef.current
    if (el) stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80
  }

  // Trang thai hien duoi tin CUOI neu do la tin cua minh: ✓ Da gui -> ✓✓ Da xem
  const last = messages && messages.length > 0 ? messages[messages.length - 1] : null
  const showStatus = last && last.mine && !last.recalled

  const pinned = (messages || []).filter((m) => m.pinned && !m.recalled)
  const pinPreview = (m) => (m.content ? m.content : t('dm_sent_image'))

  return (
    <div className="ft-dm-chat">
      <div className="ft-dm-chat-head">
        <button type="button" className="ft-dm-back" onClick={onBack} aria-label={t('back')}>
          <Icon name="chevron-left" size={20} />
          <span className="ft-dm-back-label">{t('back')}</span>
        </button>
        <button type="button" className="ft-avatar-btn d-flex align-items-center gap-2"
          onClick={() => onSelectUser(other.userId)}>
          <Avatar name={other.name} src={other.avatarUrl} size={30}
            presence={presenceTag(presence, other.userId)} />
          <span className="d-flex flex-column lh-sm text-start">
            <span className="fw-semibold">{other.name}</span>
            {(() => {
              const st = presence.get(other.userId)
              if (!st) return null
              return st.online ? (
                <span className="ft-online-text">{t('presence_online')}</span>
              ) : (
                <span className="ft-away-text">
                  {t('presence_last_active')} {relativeTime(st.lastSeen, t, lang)}
                </span>
              )
            })()}
          </span>
        </button>
      </div>

      {pinned.length > 0 && (
        <div className="ft-dm-pinned">
          {pinned.map((m) => (
            <div key={m.id} className="ft-dm-pinned-row">
              <Icon name="pin" size={14} className="flex-shrink-0" />
              <span className="text-truncate">{pinPreview(m)}</span>
              <button type="button" className="ft-icon-btn flex-shrink-0"
                onClick={() => pin(m.id, false)} aria-label={t('dm_unpin')} title={t('dm_unpin')}>
                <Icon name="close" size={14} />
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="ft-dm-scroll" ref={scrollRef} onScroll={onScroll}>
        {messages === null ? (
          <Loading rows={4} />
        ) : messages.length === 0 ? (
          <EmptyState icon="mail">{t('dm_empty')}</EmptyState>
        ) : (
          messages.map((m) => (
            m.recalled ? (
              <div key={m.id} data-mid={m.id} className={`ft-dm-row ${m.mine ? 'mine' : ''}`}>
                <div className="ft-dm-bubble ft-dm-recalled">{t('dm_recalled')}</div>
              </div>
            ) : (
            <div key={m.id} data-mid={m.id} className={`ft-dm-row ${m.mine ? 'mine' : ''}`}>
              <div className="ft-dm-msg">
                {m.replyToId && (
                  <button type="button" className="ft-dm-quote" onClick={() => jumpTo(m.replyToId)}>
                    <Icon name="reply" size={13} className="me-1" />
                    {m.replyToMine ? `${t('dm_you_prefix')} ` : ''}{m.replyToText}
                  </button>
                )}
                <div className="ft-dm-bubble-wrap">
                  <div className="ft-dm-bubble">
                    {m.content && <span style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>{renderMentions(m.content, onSelectUser)}</span>}
                    {m.imageUrl && (isVideoUrl(m.imageUrl) ? (
                      <video src={m.imageUrl} controls preload="metadata" className="ft-dm-image"
                        onLoadedMetadata={() => { if (stick.current) scrollToBottom() }} />
                    ) : (
                      <img src={m.imageUrl} alt="" loading="lazy" className="ft-dm-image"
                        onLoad={() => { if (stick.current) scrollToBottom() }} />
                    ))}
                  </div>

                  <div className="ft-dm-tools">
                    <button type="button" title={t('dm_more')} aria-label={t('dm_more')} onClick={(e) => openMenu(e, m)}>
                      <Icon name="more" size={16} />
                    </button>
                    <button type="button" title={t('forum_reply')} aria-label={t('forum_reply')} onClick={() => setReplyTo(m)}>
                      <Icon name="reply" size={16} />
                    </button>
                    <button type="button" title={t('dm_react')} aria-label={t('dm_react')} aria-expanded={reactFor === m.id}
                      onClick={() => setReactFor(reactFor === m.id ? null : m.id)}>
                      <Icon name="smile" size={16} />
                    </button>
                  </div>

                  {reactFor === m.id && (
                    <div className="ft-dm-react-picker">
                      {REACTIONS.map((r) => (
                        <button key={r.type} type="button" title={t(r.labelKey)}
                          className={m.myReaction === r.type ? 'active' : ''}
                          onClick={() => react(m.id, r.type)}>{r.emoji}</button>
                      ))}
                    </div>
                  )}
                </div>

                {/* Gio gui: hien thang duoi bong (truoc day chi o tooltip) */}
                <time className="ft-dm-time" dateTime={m.createdAt}>{relativeTime(m.createdAt, t, lang)}</time>
                {m.reactions.length > 0 && (
                  <div className="ft-dm-reacts">
                    {m.reactions.map((rt) => REACTION_EMOJI[rt]).join('')}
                  </div>
                )}
              </div>
            </div>
            )
          ))
        )}
        {showStatus && (
          <div className="ft-dm-seen">{last.readAt ? t('dm_seen') : t('dm_sent_status')}</div>
        )}
      </div>

      {replyTo && (
        <div className="ft-dm-replybar">
          <span className="text-truncate">
            <Icon name="reply" size={13} className="me-1" />
            {t('forum_replying_to')} {replyTo.mine ? t('dm_you_prefix') : other.name}:{' '}
            {stripMentions(replyTo.content) || t('dm_sent_image')}
          </span>
          <button type="button" className="ft-icon-btn flex-shrink-0"
            onClick={() => setReplyTo(null)} aria-label={t('forum_cancel_reply')} title={t('forum_cancel_reply')}>
            <Icon name="close" size={14} />
          </button>
        </div>
      )}

      <form onSubmit={send} className="ft-dm-input">
        {imageUploadEnabled() && (
          <>
            <button type="button" className="ft-gif-open-btn flex-shrink-0"
              onClick={() => fileRef.current?.click()} disabled={sending} title={t('forum_add_image')} aria-label={t('forum_add_image')}>
              <Icon name="image" size={16} />
            </button>
            <input ref={fileRef} type="file"
              accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime"
              className="d-none" onChange={sendImage} />
          </>
        )}
        {giphyEnabled() && (
          <button type="button" className="ft-gif-open-btn flex-shrink-0"
            onClick={() => setShowGif(true)} disabled={sending}>
            {t('gif_btn')}
          </button>
        )}
        <MentionInput
          as="input"
          token={token}
          className="form-control rounded-pill"
          placeholder={t('dm_placeholder')}
          value={text}
          maxLength={MAX}
          dropUp
          onChange={setText}
        />
        <button type="submit" className="btn btn-primary px-3 flex-shrink-0" disabled={sending || !text.trim()} aria-busy={sending ? 'true' : undefined}>
          {t('chat_send')}
        </button>
      </form>

      {menu && (
        <>
          <div className="ft-dm-menu-backdrop" onClick={() => setMenu(null)} />
          <div className={`ft-dm-menu${menu.up ? ' up' : ''}`}
            style={{ top: menu.top, left: menu.left }}>
            <button type="button" onClick={() => pin(menu.id, !menu.pinned)}>
              <Icon name="pin" size={16} />
              {menu.pinned ? t('dm_unpin') : t('dm_pin')}
            </button>
            <button type="button" onClick={() => recall(menu.id, false)}>
              <Icon name="trash" size={16} />
              {t('dm_recall_me')}
            </button>
            {menu.mine && (
              <button type="button" className="text-danger" onClick={() => recall(menu.id, true)}>
                <Icon name="reply" size={16} />
                {t('dm_recall_all')}
              </button>
            )}
          </div>
        </>
      )}

      {showGif && <GifPicker onPick={sendGif} onClose={() => setShowGif(false)} />}
    </div>
  )
}
