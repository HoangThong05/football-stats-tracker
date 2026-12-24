import { useCallback, useEffect, useRef, useState } from 'react'
import { API_BASE, authHeaders } from '../api'
import { uploadMedia } from '../cloudinary'
import { describeError, responseError } from '../errors'
import { useTranslation } from 'react-i18next'
import Avatar from './Avatar'
import BadgeFlair from './BadgeFlair'
import ErrorState from './ErrorState'
import GifPicker from './GifPicker'
import Loading from './Loading'
import MentionInput from './MentionInput'
import { giphyEnabled } from '../giphy'
import { renderMentions } from '../mentions'
import { toast } from '../ui/toast'
import { usePresence, presenceTag } from '../usePresence'
import { Icon } from './icons'
import { formatDateTime } from '../i18n/format'

const MAX_LENGTH = 500
const REFRESH_MS = 15_000

/*
 * Tai va gui tin dung chung cho chat phong, tin nhan rieng (DmChat) va danh sach hoi thoai (Messages).
 */

/**
 * Mot danh sach duoc hoi lai theo chu ky. Lan tai lai hong thi GIU du lieu dang hien (F-71): data === null la chua
 * tai duoc lan nao, [] la rong that. Cau tra loi ve sau mot cau moi hon thi bi bo; man hinh da dong thi khong goi nua
 * (GET hoi thoai = danh dau da doc). load() tra ve true khi tai duoc. Khong tu tao timer.
 */
export function useFeed(url, token, cache) {
  const [data, setData] = useState(null)
  const [error, setError] = useState(null)
  const alive = useRef(false)
  const asked = useRef(0)
  const applied = useRef(0)

  useEffect(() => {
    alive.current = true
    return () => { alive.current = false }
  }, [])

  const load = useCallback(async () => {
    if (!token || !alive.current) return false
    const n = ++asked.current
    try {
      const res = await fetch(url, { headers: authHeaders(token), ...(cache && { cache }) })
      if (!res.ok) throw await responseError(res)
      const rows = await res.json()
      if (n > applied.current) {
        applied.current = n
        setData(Array.isArray(rows) ? rows : [])
        setError(null)
      }
      return true
    } catch (err) {
      // Giu loi dau tien: hoi lai hong lien tiep thi khong bao di bao lai
      if (n > applied.current) setError((cur) => cur || err)
      return false
    }
  }, [url, token, cache])

  const retry = () => {
    setError(null)
    load()
  }

  return { data, error, load, retry }
}

// Tep khong hop le: gui lai chinh tep do cung vo ich
const BAD_FILE = ['media_type_invalid', 'image_too_large', 'video_too_large']

const knownErrors = (t) => ({
  not_friends: t('social:chat.err_not_friends'),
  message_too_long: t('social:chat.err_too_long'),
  not_a_member: t('miniLeague:ml.err_not_a_member'),
  league_not_found: t('miniLeague:ml.err_league_not_found'),
  rate_limited: t('miniLeague:ml.err_rate_limited'),
  media_type_invalid: t('community:forum.err_media_type'),
  image_too_large: t('community:forum.err_image_size'),
  video_too_large: t('community:forum.err_video_size'),
  image_upload_failed: t('community:forum.err_image_upload'),
})

/**
 * O soan + gui MOT tin (F-72). Chi xoa phan da gui sau khi may chu xac nhan; chu go them trong luc cho duoc giu lai.
 * Khong bao gio tu gui lai. Mat ket noi giua chung = khong biet tin da toi hay chua (cung nguyen tac F-63).
 */
export function useMessageSend({ token, url, name, load }) {
  const { t } = useTranslation()
  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)
  const [checking, setChecking] = useState(false)
  const [failed, setFailed] = useState(null) // { err, unsure, checked, media }
  const busy = useRef(false) // chan Enter/bam lap truoc khi nut kip khoa
  const alive = useRef(false)
  const pending = useRef(null) // chu dang gui, khi o nhap van con bat dau bang dung no

  useEffect(() => {
    alive.current = true
    return () => { alive.current = false }
  }, [])

  const type = (value) => {
    if (pending.current !== null && !value.startsWith(pending.current)) pending.current = null
    setText(value)
  }

  /** @param media File can tai len, hoac URL da co san; bo trong = gui chu trong o nhap. Tra ve true khi da gui. */
  const submit = async (toBody, media) => {
    if (busy.current) return false
    busy.current = true
    pending.current = media ? null : text
    setSending(true)
    setFailed(null)
    let source = media
    let posted = false
    try {
      if (media instanceof File) source = await uploadMedia(media)
      posted = true
      const res = await fetch(url, {
        method: 'POST',
        headers: { ...authHeaders(token), 'Content-Type': 'application/json' },
        body: JSON.stringify(toBody(source)),
      })
      if (!res.ok) throw await responseError(res)
      const sent = pending.current
      if (sent !== null) setText((cur) => cur.slice(sent.length).trimStart())
      return true
    } catch (err) {
      console.warn('[Football Tracker]', err)
      if (alive.current) {
        setFailed({
          err,
          // 502/504 la cong trung gian tra loi thay: may chu co the van da nhan tin
          unsure: posted && (!err.status || err.status === 502 || err.status === 504),
          media: BAD_FILE.includes(err.message) ? null : source,
        })
      } else if (localStorage.getItem('ft_token') === token) {
        // Da sang cuoc tro chuyen khac (van cung tai khoan): khong con khung chat de bao tai cho
        toast.error(t('social:chat.send_left', { name: name }))
      }
      return false
    } finally {
      pending.current = null
      busy.current = false
      setSending(false)
    }
  }

  /** Nguoi dung bam "Tai lai de kiem tra" sau khi mat ket noi. */
  const check = async () => {
    setChecking(true)
    const ok = await load()
    setChecking(false)
    if (ok) setFailed((cur) => (cur && cur === failed ? { ...cur, checked: true } : cur))
  }

  return { text, type, sending, submit, failed, dismiss: () => setFailed(null), check, checking }
}

/** Khong tai duoc lan nao: bao loi + nut thu lai (khac voi "chua co tin nhan"). */
export function FeedError({ feed }) {
  const { t } = useTranslation()
  return (
    <div className="ft-ml-error">
      <ErrorState error={feed.error} known={knownErrors(t)} />
      <button type="button" className="btn btn-sm btn-outline-secondary" onClick={feed.retry}>{t('miniLeague:ml.retry')}</button>
    </div>
  )
}

/** Thong bao ngay tren o soan: gui hong / chua ro da gui, va "dang hien tin cu" khi lan tai gan nhat hong. */
export function ChatNotice({ feed, sender, onCheck, onRetry }) {
  const { t } = useTranslation()
  const { failed } = sender
  return (
    <>
      {feed.data && feed.error && <p className="ft-chat-notice" role="status">{t('social:chat.stale')}</p>}
      {failed && (
        <div className="ft-chat-notice is-err" role="alert">
          <Icon name="alert" size={16} />
          <span>
            {failed.checked ? t('social:chat.send_checked')
              : failed.unsure ? t('social:chat.send_unsure')
                : `${t('social:chat.send_failed')} ${describeError(failed.err, t, knownErrors(t))}`}
          </span>
          {failed.unsure && !failed.checked && (
            <button type="button" className="btn btn-sm btn-outline-secondary" disabled={sender.checking}
              aria-busy={sender.checking || undefined} onClick={onCheck}>{t('social:chat.send_check')}</button>
          )}
          {failed.media && (
            <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => onRetry(failed.media)}>
              {t('social:chat.send_again')}
            </button>
          )}
          <button type="button" className="ft-icon-btn" onClick={sender.dismiss} aria-label={t('notifications:ann.dismiss')}>
            <Icon name="close" size={14} />
          </button>
        </div>
      )}
    </>
  )
}

/**
 * Khung chat trong phong Mini League. Noi goi phai dat key = id phong (F-73): moi phong mot khung rieng, nen tin, ban
 * nhap, cau tra loi ve muon va ket qua gui cua phong truoc khong cham duoc vao phong sau.
 *
 * Hoi lai moi 15 giay thay vi mo WebSocket: phong chi vai nguoi, va may chu goi free
 * ngu khi khong ai dung - giu mot ket noi song lien tuc vua phuc tap vua khong on dinh.
 */
export default function RoomChat({ token, leagueId, roomName, myUserId, onSelectUser }) {
  const { t, i18n: { language: lang } } = useTranslation()
  const url = `${API_BASE}/leagues/${leagueId}/messages`
  const feed = useFeed(url, token)
  const { data: messages, load } = feed
  const presence = usePresence(token, (messages || []).map((m) => m.authorId))
  const sender = useMessageSend({ token, url, name: roomName, load })
  const { text, sending } = sender
  const [showGif, setShowGif] = useState(false)
  const boxRef = useRef(null)
  // Chi tu cuon xuong khi nguoi dung DANG o duoi cung - dang doc tin cu thi de yen
  const stickToBottom = useRef(true)

  useEffect(() => {
    load()
    /*
     * F-26 (Phase 6): tab an thi khong hoi nua (cung khuon voi dien dan / tin nhan / huy hieu);
     * quay lai tab thi lam moi ngay. Chu ky 15 giay giu nguyen.
     */
    const tick = () => { if (!document.hidden) load() }
    const timer = setInterval(tick, REFRESH_MS)
    document.addEventListener('visibilitychange', tick)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [load])

  useEffect(() => {
    const box = boxRef.current
    if (box && stickToBottom.current) {
      box.scrollTop = box.scrollHeight
    }
  }, [messages])

  const deliver = async (toBody, media) => {
    if (await sender.submit(toBody, media)) {
      stickToBottom.current = true
      load()
    }
  }

  const send = (e) => {
    e.preventDefault()
    const content = text.trim()
    if (content) deliver(() => ({ content }))
  }

  // GIF gui ngay thanh mot tin rieng (url da la Cloudinary tu GifPicker)
  const sendGif = (gif) => {
    setShowGif(false)
    deliver((imageUrl) => ({ content: '', imageUrl }), gif)
  }

  const when = (iso) =>
    formatDateTime(new Date(iso), lang, {
      day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit',
    })

  return (
    <div className="mt-4">
      <h4 className="ft-ml-section-title">
        <Icon name="comment" size={16} />
        {t('social:chat.title')}
      </h4>

      <div className="ft-card p-3">
        <div
          ref={boxRef}
          onScroll={(e) => {
            const el = e.currentTarget
            stickToBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 40
          }}
          className="ft-chat-log"
          role="log"
          tabIndex={0}
          aria-label={t('social:chat.title')}
        >
          {messages === null ? (
            feed.error ? <FeedError feed={feed} /> : <Loading rows={3} />
          ) : messages.length === 0 ? (
            <p className="text-secondary small mb-0">{t('social:chat.empty')}</p>
          ) : (
            messages.map((m, i) => {
              const mine = m.authorId === myUserId
              /*
               * Nhieu tin lien tiep cua cung mot nguoi thi chi hien avatar va ten o tin
               * DAU TIEN. Lap lai o moi dong khien doan hoi thoai ngan cung nhin nhu dai
               * va roi mat.
               */
              const sameAsPrev = i > 0 && messages[i - 1].authorId === m.authorId

              return (
                <div key={m.id} className={mine ? 'ft-chat-row mine' : 'ft-chat-row'}>
                  {!mine && (
                    <span className="ft-chat-avatar">
                      {!sameAsPrev && (
                        <button type="button" className="ft-avatar-btn" aria-label={m.authorName}
                          onClick={() => onSelectUser(m.authorId)}>
                          <Avatar name={m.authorName} src={m.authorAvatar} size={28} presence={presenceTag(presence, m.authorId)} />
                        </button>
                      )}
                    </span>
                  )}

                  <div className="ft-chat-bubble">
                    {!mine && !sameAsPrev && (
                      <button type="button" className="ft-name-link ft-chat-name"
                        onClick={() => onSelectUser(m.authorId)}>
                        {m.authorName}
                        <BadgeFlair code={m.authorBadge} />
                      </button>
                    )}
                    {m.content && (
                      <span className="ft-dm-text">
                        {renderMentions(m.content, onSelectUser)}
                      </span>
                    )}
                    {m.imageUrl && (
                      <img src={m.imageUrl} alt="" loading="lazy" className="ft-comment-image" />
                    )}
                    <time className="ft-chat-time" dateTime={m.createdAt}>{when(m.createdAt)}</time>
                  </div>
                </div>
              )
            })
          )}
        </div>

        <ChatNotice feed={feed} sender={sender} onRetry={sendGif}
          onCheck={() => { stickToBottom.current = true; sender.check() }} />

        <form onSubmit={send} className="ft-chat-form">
          <MentionInput
            as="input"
            token={token}
            className="form-control"
            placeholder={t('social:chat.placeholder')}
            value={text}
            maxLength={MAX_LENGTH}
            dropUp
            onChange={sender.type}
          />
          {giphyEnabled() && (
            <button type="button" className="ft-gif-open-btn flex-shrink-0" onClick={() => setShowGif(true)} disabled={sending}>
              {t('community:gif.btn')}
            </button>
          )}
          <button type="submit" className="btn btn-primary ft-dm-send"
            disabled={sending || !text.trim()} aria-busy={sending ? 'true' : undefined}>
            {t('social:chat.send')}
          </button>
        </form>
      </div>

      {showGif && <GifPicker onPick={sendGif} onClose={() => setShowGif(false)} />}
    </div>
  )
}
