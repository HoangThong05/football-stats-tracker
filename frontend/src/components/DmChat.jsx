import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { API_BASE, authHeaders } from '../api'
import { useTranslation } from 'react-i18next'
import { imageUploadEnabled } from '../cloudinary'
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
import { ChatNotice, FeedError, useFeed, useMessageSend } from './RoomChat'
import { Icon } from './icons'

const MAX = 2000
const REFRESH_MS = 8000

/**
 * Luong nhan tin 1-1 voi mot nguoi ban. Hoi lai moi 8 giay (khong dung WebSocket).
 * Tin cua minh nam ben phai; co "Da xem" khi doi phuong da doc.
 */
export default function DmChat({ token, other, myName, myAvatar, onLoaded, onBack, onSelectUser }) {
  const { t, i18n: { language: lang } } = useTranslation()
  const presence = usePresence(token, other ? [other.userId] : [])
  const url = `${API_BASE}/messages/${other.userId}`
  const feed = useFeed(url, token, 'no-store')
  const { data: messages, load } = feed
  const sender = useMessageSend({ token, url, name: other.name, load })
  const { text, sending } = sender
  const [showGif, setShowGif] = useState(false)
  const [reactFor, setReactFor] = useState(null) // id tin dang mo bang cam xuc
  const [menu, setMenu] = useState(null) // { id, mine, pinned, top, left, up } - menu ... dang mo
  const [replyTo, setReplyTo] = useState(null) // tin dang tra loi
  const fileRef = useRef(null)
  const scrollRef = useRef(null)
  const stick = useRef(true)

  useEffect(() => {
    load()
    const timer = setInterval(() => { if (!document.hidden) load() }, REFRESH_MS)
    return () => clearInterval(timer)
  }, [load])

  // Bao tin cuoi cho danh sach hoi thoai o khung ben canh (F-56) - khong goi them API
  useEffect(() => {
    if (messages?.length) onLoaded?.(other.userId, messages[messages.length - 1])
  }, [messages, other.userId, onLoaded])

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

  // Cuon xuong cuoi khi co tin moi, hoac khi thong bao tren o soan lam khung tin thap lai (neu dang o gan day).
  // Layout effect de tranh nhay.
  useLayoutEffect(() => {
    if (stick.current) scrollToBottom()
  }, [messages, sender.failed, feed.error, scrollToBottom])

  // Gui hong thi giu tin dang tra loi; gui xong chi bo dung tin da dung (nguoi dung co the vua chon tin khac)
  const deliver = async (toBody, media) => {
    const reply = replyTo
    if (await sender.submit((src) => ({ ...toBody(src), replyToId: reply?.id ?? null }), media)) {
      setReplyTo((cur) => (cur === reply ? null : cur))
      stick.current = true
      load()
    }
  }

  const send = (e) => {
    e.preventDefault()
    const content = text.trim()
    if (content) deliver(() => ({ content }))
  }

  /** @param media File vua chon, hoac URL (GIF, hay anh da tai len ma gui chua xong) */
  const sendMedia = (media) => deliver((imageUrl) => ({ imageUrl }), media)

  const sendImage = (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (file) sendMedia(file)
  }

  const sendGif = (gif) => {
    setShowGif(false)
    sendMedia(gif)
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
      message: forEveryone ? t('social:dm.recall_all_confirm') : t('social:dm.recall_me_confirm'),
      confirmText: t('social:dm.recall'),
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
  const pinPreview = (m) => (m.content ? m.content : t('social:dm.sent_image'))

  return (
    <div className="ft-dm-chat">
      <div className="ft-dm-chat-head">
        <button type="button" className="ft-dm-back" onClick={onBack} aria-label={t('common:back.plain')}>
          <Icon name="chevron-left" size={20} />
          <span className="ft-dm-back-label">{t('common:back.plain')}</span>
        </button>
        <button type="button" className="ft-avatar-btn ft-dm-peer"
          onClick={() => onSelectUser(other.userId)}>
          <Avatar name={other.name} src={other.avatarUrl} size={36}
            presence={presenceTag(presence, other.userId)} />
          <span className="ft-dm-peer-text">
            <span className="ft-dm-peer-name">{other.name}</span>
            {(() => {
              const st = presence.get(other.userId)
              if (!st) return null
              return st.online ? (
                <span className="ft-online-text">{t('social:presence.online')}</span>
              ) : (
                <span className="ft-away-text">
                  {t('social:presence.last_active')} {relativeTime(st.lastSeen, t, lang)}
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
                onClick={() => pin(m.id, false)} aria-label={t('social:dm.unpin')} title={t('social:dm.unpin')}>
                <Icon name="close" size={14} />
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="ft-dm-scroll" ref={scrollRef} onScroll={onScroll} role="group" tabIndex={0}
        aria-label={t('social:dm.with', { name: other.name })}>
        {messages === null ? (
          feed.error ? <FeedError feed={feed} /> : <Loading rows={4} />
        ) : messages.length === 0 ? (
          <EmptyState icon="mail">{t('social:dm.empty')}</EmptyState>
        ) : (
          messages.map((m) => (
            m.recalled ? (
              <div key={m.id} data-mid={m.id} className={`ft-dm-row ${m.mine ? 'mine' : ''}`}>
                <div className="ft-dm-bubble ft-dm-recalled">{t('social:dm.recalled')}</div>
              </div>
            ) : (
            <div key={m.id} data-mid={m.id} className={`ft-dm-row ${m.mine ? 'mine' : ''}`}>
              <div className="ft-dm-msg">
                {m.replyToId && (
                  <button type="button" className="ft-dm-quote" onClick={() => jumpTo(m.replyToId)}>
                    <Icon name="reply" size={13} className="me-1" />
                    {m.replyToMine ? `${t('social:dm.you_prefix')} ` : ''}{m.replyToText}
                  </button>
                )}
                <div className="ft-dm-bubble-wrap">
                  <div className="ft-dm-bubble">
                    {m.content && <span className="ft-dm-text">{renderMentions(m.content, onSelectUser)}</span>}
                    {m.imageUrl && (isVideoUrl(m.imageUrl) ? (
                      <video src={m.imageUrl} controls preload="metadata" className="ft-dm-image"
                        onLoadedMetadata={() => { if (stick.current) scrollToBottom() }} />
                    ) : (
                      <img src={m.imageUrl} alt="" loading="lazy" className="ft-dm-image"
                        onLoad={() => { if (stick.current) scrollToBottom() }} />
                    ))}
                  </div>

                  <div className="ft-dm-tools">
                    <button type="button" title={t('social:dm.more')} aria-label={t('social:dm.more')} onClick={(e) => openMenu(e, m)}>
                      <Icon name="more" size={16} />
                    </button>
                    <button type="button" title={t('community:forum.reply')} aria-label={t('community:forum.reply')} onClick={() => setReplyTo(m)}>
                      <Icon name="reply" size={16} />
                    </button>
                    <button type="button" title={t('social:dm.react')} aria-label={t('social:dm.react')} aria-expanded={reactFor === m.id}
                      onClick={() => setReactFor(reactFor === m.id ? null : m.id)}>
                      <Icon name="smile" size={16} />
                    </button>
                  </div>

                  {reactFor === m.id && (
                    <div className="ft-dm-react-picker">
                      {REACTIONS.map((r) => (
                        <button key={r.type} type="button" title={t(r.labelKey)} aria-label={t(r.labelKey)}
                          aria-pressed={m.myReaction === r.type}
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
          <div className="ft-dm-seen">{last.readAt ? t('social:dm.seen') : t('social:dm.sent_status')}</div>
        )}
      </div>

      <ChatNotice feed={feed} sender={sender} onRetry={sendMedia}
        onCheck={() => { stick.current = true; sender.check() }} />

      {replyTo && (
        <div className="ft-dm-replybar">
          <span className="text-truncate">
            <Icon name="reply" size={13} className="me-1" />
            {t('community:forum.replying_to')} {replyTo.mine ? t('social:dm.you_prefix') : other.name}:{' '}
            {stripMentions(replyTo.content) || t('social:dm.sent_image')}
          </span>
          <button type="button" className="ft-icon-btn flex-shrink-0"
            onClick={() => setReplyTo(null)} aria-label={t('community:forum.cancel_reply')} title={t('community:forum.cancel_reply')}>
            <Icon name="close" size={14} />
          </button>
        </div>
      )}

      <form onSubmit={send} className="ft-dm-input">
        {imageUploadEnabled() && (
          <>
            <button type="button" className="ft-gif-open-btn flex-shrink-0"
              onClick={() => fileRef.current?.click()} disabled={sending} title={t('community:forum.add_image')} aria-label={t('community:forum.add_image')}>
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
            {t('community:gif.btn')}
          </button>
        )}
        <MentionInput
          as="input"
          token={token}
          className="form-control"
          placeholder={t('social:dm.placeholder')}
          value={text}
          maxLength={MAX}
          dropUp
          onChange={sender.type}
        />
        <button type="submit" className="btn btn-primary ft-dm-send" disabled={sending || !text.trim()} aria-busy={sending ? 'true' : undefined}>
          {t('social:chat.send')}
        </button>
      </form>

      {menu && (
        <>
          <div className="ft-dm-menu-backdrop" onClick={() => setMenu(null)} />
          <div className={`ft-dm-menu${menu.up ? ' up' : ''}`}
            style={{ top: menu.top, left: menu.left }}>
            <button type="button" onClick={() => pin(menu.id, !menu.pinned)}>
              <Icon name="pin" size={16} />
              {menu.pinned ? t('social:dm.unpin') : t('social:dm.pin')}
            </button>
            <button type="button" onClick={() => recall(menu.id, false)}>
              <Icon name="trash" size={16} />
              {t('social:dm.recall_me')}
            </button>
            {menu.mine && (
              <button type="button" className="text-danger" onClick={() => recall(menu.id, true)}>
                <Icon name="reply" size={16} />
                {t('social:dm.recall_all')}
              </button>
            )}
          </div>
        </>
      )}

      {showGif && <GifPicker onPick={sendGif} onClose={() => setShowGif(false)} />}
    </div>
  )
}
