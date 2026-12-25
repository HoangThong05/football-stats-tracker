import { useCallback, useEffect, useRef, useState } from 'react'
import { API_BASE, authHeaders } from '../api'
import { explainError, responseError } from '../errors'
import { useTranslation } from 'react-i18next'
import { imageUploadEnabled, uploadMedia } from '../cloudinary'
import { giphyEnabled } from '../giphy'
import { relativeTime, isVideoUrl } from '../utils'
import Avatar from './Avatar'
import BadgeFlair from './BadgeFlair'
import ReactionBar from './ReactionBar'
import ReactionsModal from './ReactionsModal'
import GifPicker from './GifPicker'
import Lightbox from './Lightbox'
import Loading from './Loading'
import EmptyState from './EmptyState'
import ErrorState from './ErrorState'
import { Icon } from './icons'
import MentionInput from './MentionInput'
import { toast } from '../ui/toast'
import { confirmDialog } from './ConfirmDialog'
import { renderMentions } from '../mentions'
import { usePresence, presenceTag } from '../usePresence'

const MAX_POST = 2000
const MAX_COMMENT = 1000

/*
 * Hoi lai bang tin moi 20 giay.
 *
 * Khong co no thi tim/binh luan cua nguoi khac chi hien sau khi tai lai trang - hai
 * nguoi cung mo se thay hai ban khac nhau ma khong biet.
 *
 * Khong dung WebSocket: may chu goi free ngu khi khong ai dung, giu ket noi song lien
 * tuc vua phuc tap vua hay dut. Voi mot dien dan vai nguoi thi 20 giay la du.
 */
const REFRESH_MS = 20_000

/**
 * Dien dan cong khai.
 *
 * Khach chua dang nhap DOC duoc het nhung khong dang/thich/binh luan duoc - de nguoi
 * moi ghe qua thay noi dung that truoc khi quyet dinh co dang ky khong.
 */
export default function Forum({ token, myName, myAvatar, myUserId, isAdmin, focusPostId, onClearFocus,
  onBack, onSelectUser }) {
  const { t, i18n: { language: lang } } = useTranslation()
  const [posts, setPosts] = useState(null)
  // Khong tai duoc bang tin va chua co bai nao de hien -> bao loi (khac "chua co bai viet nao")
  const [loadError, setLoadError] = useState(null)
  const loadSeq = useRef(0)
  // Cham trang thai hoat dong cho tac gia bai + binh luan dang hien
  const presence = usePresence(token, (posts || []).flatMap(
    (p) => [p.authorId, ...(p.comments || []).map((c) => c.authorId)]))
  const [text, setText] = useState('')
  const [imageUrl, setImageUrl] = useState(null)
  const [uploading, setUploading] = useState(false)
  const [posting, setPosting] = useState(false)
  const [error, setError] = useState(null)
  const [commentText, setCommentText] = useState({})
  // Bai nao dang mo o nhap binh luan - giong Facebook, bam "Binh luan" moi hien
  const [openComment, setOpenComment] = useState({})
  // Dang tra loi binh luan nao: { [postId]: comment }
  const [replyTo, setReplyTo] = useState({})
  /*
   * Dang sua cai gi: { kind: 'post' | 'comment', id, text }, null = khong sua gi.
   *
   * Mot o duy nhat chu khong phai mot o cho moi bai: mo hai o sua cung luc roi bam Luu
   * nham cai nay sang cai kia la chuyen rat de xay ra, ma khong ai can lam viec do.
   */
  const [editing, setEditing] = useState(null)
  const [savingEdit, setSavingEdit] = useState(false)
  // Hop "ai da tha cam xuc" dang mo: { kind: 'posts'|'comments', id }, null = dong
  const [reactorsFor, setReactorsFor] = useState(null)
  // Anh/video dang xem phong to (lightbox); null = dong
  const [lightbox, setLightbox] = useState(null)
  // Bai nao dang gui binh luan - khoa nut Gui de bam nhieu lan khong ra nhieu cmt
  const [sendingPost, setSendingPost] = useState(null)
  // O chon GIF dang mo cho muc tieu nao: 'post' | postId (so, cho o binh luan) | null
  const [gifTarget, setGifTarget] = useState(null)
  // GIF/anh/video dinh kem cho o binh luan tung bai: { [postId]: url }
  const [commentImage, setCommentImage] = useState({})
  const [commentUploading, setCommentUploading] = useState(null) // postId dang tai media
  const commentFileRefs = useRef({}) // input file an, moi bai mot cai
  const postFileRef = useRef(null)

  const errMap = {
    post_empty: t('community:forum.err_empty'),
    post_too_long: t('community:forum.err_too_long'),
    image_url_invalid: t('community:forum.err_image'),
    image_type_invalid: t('community:forum.err_image_type'),
    media_type_invalid: t('community:forum.err_media_type'),
    image_too_large: t('community:forum.err_image_size'),
    video_too_large: t('community:forum.err_video_size'),
    image_upload_failed: t('community:forum.err_image_upload'),
    rate_limited: t('account:auth.rate_limited'),
    comment_empty: t('community:forum.err_comment_empty'),
    comment_too_long: t('community:forum.err_comment_too_long'),
    edit_window_over: t('community:forum.err_edit_window'),
    delete_window_over: t('community:forum.err_delete_window'),
    not_your_post: t('community:forum.err_not_yours'),
    not_your_comment: t('community:forum.err_not_yours'),
  }

  /*
   * focusPostId co gia tri -> chi lay DUNG bai do, kem het binh luan.
   *
   * Khong loc tu bang tin: bai duoc nhac toi trong chuong co the nam ngoai 20 bai dau,
   * va binh luan lam nguoi dung duoc bao co the la binh luan thu 50 - ban rut gon
   * 3 binh luan cua bang tin khong chua no.
   */
  const load = useCallback(() => {
    const url = focusPostId
      ? `${API_BASE}/forum/posts/${focusPostId}`
      : `${API_BASE}/forum/posts`
    // no-store: sau khi xoa/sua, tai lai PHAI lay ban moi - khong thi trinh duyet tra
    // ban cache cu (bao "da xoa" ma cmt van con, F5 mot luc moi mat)
    const seq = ++loadSeq.current
    fetch(url, { headers: authHeaders(token), cache: 'no-store' })
      .then(async (res) => {
        if (res.ok) return res.json()
        // Bai da bi xoa -> mang rong, o duoi hien cau "bai nay khong con nua"
        if (focusPostId && res.status === 404) return null
        throw await responseError(res)
      })
      .then((data) => {
        // Cau tra loi cu ve muon (da doi bai / tai khoan, hoac da co lan tai moi hon) -> bo
        if (seq !== loadSeq.current) return
        setPosts(data == null ? [] : (focusPostId ? [data] : data))
        setLoadError(null)
      })
      // Dang co bai tren man hinh thi giu nguyen, lan lam moi sau se thu lai
      .catch((err) => { if (seq === loadSeq.current) setLoadError(err) })
  }, [token, focusPostId])

  useEffect(() => {
    // Doi tai khoan hoac doi giua mot bai va bang tin: bo danh sach cu, khong hien nham quyen sua/xoa
    setPosts(null)
    setLoadError(null)
    load()
    /*
     * Tab bi an thi khong hoi nua. Mot tab bo quen mo ca ngay ma cu 20 giay lai goi
     * mot lan la lang phi hoan toan - khong ai dang nhin no.
     */
    const tick = () => {
      if (!document.hidden) load()
    }
    const timer = setInterval(tick, REFRESH_MS)
    // Quay lai tab thi lam moi ngay, khong bat cho het chu ky
    document.addEventListener('visibilitychange', tick)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [load])

  const call = async (path, options) => {
    const res = await fetch(`${API_BASE}/forum${path}`, {
      ...options,
      headers: { ...authHeaders(token), 'Content-Type': 'application/json', ...options?.headers },
    })
    if (!res.ok) throw await responseError(res)
  }

  const pickMedia = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = '' // chon lai cung file van kich hoat duoc
    if (!file) return
    setError(null)
    setUploading(true)
    try {
      setImageUrl(await uploadMedia(file))
    } catch (err) {
      setError(explainError(err, t, errMap))
    } finally {
      setUploading(false)
    }
  }

  // Tai TAT CA binh luan cua mot bai (nut "xem them binh luan") -> mo rong tai cho
  const loadAllComments = async (postId) => {
    try {
      const res = await fetch(`${API_BASE}/forum/posts/${postId}`, { headers: authHeaders(token) })
      if (!res.ok) return
      const full = await res.json()
      setPosts((list) => (list || []).map((p) => (
        p.id === postId ? { ...p, comments: full.comments, commentCount: full.commentCount } : p
      )))
    } catch {
      /* bo qua */
    }
  }

  // Tai anh/video dinh kem cho binh luan (dung chung cho ca tra loi)
  const pickCommentMedia = async (postId, e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setError(null)
    setCommentUploading(postId)
    try {
      const url = await uploadMedia(file)
      setCommentImage((m) => ({ ...m, [postId]: url }))
    } catch (err) {
      setError(explainError(err, t, errMap))
    } finally {
      setCommentUploading(null)
    }
  }

  const submitPost = async (e) => {
    e.preventDefault()
    setError(null)
    setPosting(true)
    try {
      await call('/posts', { method: 'POST', body: JSON.stringify({ content: text, imageUrl }) })
      setText('')
      setImageUrl(null)
      load()
    } catch (err) {
      setError(explainError(err, t, errMap))
    } finally {
      setPosting(false)
    }
  }

  const submitComment = async (postId) => {
    const content = (commentText[postId] || '').trim()
    const image = commentImage[postId] || null
    if (!content && !image) return
    // Dang gui bai nay roi -> bo qua, tranh bam nhieu lan ra nhieu cmt trung
    if (sendingPost === postId) return
    setSendingPost(postId)
    try {
      await call(`/posts/${postId}/comments`, {
        method: 'POST',
        body: JSON.stringify({ content, imageUrl: image, parentId: replyTo[postId]?.id ?? null }),
      })
      setCommentText((m) => ({ ...m, [postId]: '' }))
      setCommentImage((m) => ({ ...m, [postId]: null }))
      setReplyTo((m) => ({ ...m, [postId]: null }))
      load()
    } catch (err) {
      setError(explainError(err, t, errMap))
    } finally {
      setSendingPost(null)
    }
  }

  const startEdit = (kind, id, content) => setEditing({ kind, id, text: content })

  const saveEdit = async () => {
    const content = editing.text.trim()
    if (!content) return
    setError(null)
    setSavingEdit(true)
    try {
      await call(`/${editing.kind === 'post' ? 'posts' : 'comments'}/${editing.id}`, {
        method: 'PUT',
        body: JSON.stringify({ content }),
      })
      setEditing(null)
      load()
    } catch (err) {
      setError(explainError(err, t, errMap))
    } finally {
      setSavingEdit(false)
    }
  }

  /**
   * Hoi lai truoc khi xoa. Xoa la khong lay lai duoc, va nut xoa nam ngay canh nut sua -
   * bam nham mot ly la mat ca bai.
   */
  const confirmDelete = async (kind, id, authorId) => {
    const path = kind === 'post' ? 'posts' : 'comments'
    // Admin go bai/cmt cua NGUOI KHAC -> hoi ly do (se bao cho nguoi dang qua chuong)
    if (isAdmin && authorId !== myUserId) {
      const reason = await confirmDialog({
        title: t('community:forum.delete'),
        message: t('community:forum.delete_reason_prompt'),
        input: true,
        placeholder: t('community:forum.delete_reason_prompt'),
        confirmText: t('community:forum.delete'),
        danger: true,
      })
      if (reason === null) return // bam Huy o hop nhap ly do
      if (editing?.kind === kind && editing.id === id) setEditing(null)
      act(`/${path}/${id}?reason=${encodeURIComponent(reason)}`, 'DELETE',
        kind === 'post' ? t('community:forum.toast_post_deleted') : t('community:forum.toast_comment_deleted'))
      return
    }
    // Tu xoa cua chinh minh -> chi hoi xac nhan
    const ok = await confirmDialog({
      message: kind === 'post' ? t('community:forum.confirm_delete_post') : t('community:forum.confirm_delete_comment'),
      confirmText: t('community:forum.delete'),
      danger: true,
    })
    if (!ok) return
    if (editing?.kind === kind && editing.id === id) setEditing(null)
    act(`/${path}/${id}`, 'DELETE',
      kind === 'post' ? t('community:forum.toast_post_deleted') : t('community:forum.toast_comment_deleted'))
  }

  /**
   * Bao cao bai cua nguoi khac cho quan tri vien, ly do tuy chon. May chu tu bo qua lan bao
   * thu hai. Loi hien bang toast: dong loi chung nam dau trang, bai o duoi thi khong thay.
   */
  const reportPost = async (postId) => {
    const reason = await confirmDialog({
      title: t('community:forum.report_title'),
      message: t('community:forum.report_message'),
      input: true,
      placeholder: t('community:forum.report_placeholder'),
      confirmText: t('community:forum.report_send'),
    })
    if (reason === null) return
    try {
      await call(`/posts/${postId}/report`, { method: 'POST', body: JSON.stringify({ reason }) })
      toast.success(t('community:forum.toast_reported'))
    } catch (err) {
      toast.error(explainError(err, t, errMap))
    }
  }

  /** O sua dung chung cho bai va binh luan - khac nhau moi so dong va gioi han ky tu. */
  const editBox = (rows, maxLength) => (
    <div className="ft-edit-box">
      <MentionInput
        as="textarea"
        token={token}
        className="form-control"
        rows={rows}
        maxLength={maxLength}
        value={editing.text}
        autoFocus
        onChange={(val) => setEditing((v) => ({ ...v, text: val }))}
      />
      <div className="d-flex gap-2 mt-2">
        <button type="button" className="btn btn-sm btn-primary"
          disabled={savingEdit || !editing.text.trim()} aria-busy={savingEdit ? 'true' : undefined} onClick={saveEdit}>
          {t('community:forum.edit_save')}
        </button>
        <button type="button" className="btn btn-sm btn-outline-secondary"
          disabled={savingEdit} onClick={() => setEditing(null)}>
          {t('community:forum.edit_cancel')}
        </button>
      </div>
    </div>
  )

  const act = async (path, method = 'POST', successMsg) => {
    try {
      await call(path, { method })
      if (successMsg) toast.success(successMsg)
      load()
    } catch (err) {
      setError(explainError(err, t, errMap))
    }
  }

  /**
   * Doi giao dien NGAY roi moi goi may chu.
   *
   * Cho may chu tra loi xong moi doi thi bam tim co do tre thay ro - nhat la khi may
   * chu goi free vua ngu day. Goi that that bai thi load() ben duoi tra lai dung trang thai.
   */
  /** Tha / doi / go cam xuc. kind = 'posts' hoac 'comments'. */
  const react = async (kind, id, type) => {
    try {
      await call(`/${kind}/${id}/react`, { method: 'POST', body: JSON.stringify({ type }) })
      load()
    } catch (err) {
      setError(explainError(err, t, errMap))
    }
  }

  // Chon GIF xong (da la URL Cloudinary): gan vao dung muc tieu
  const onGifPick = (url) => {
    if (gifTarget === 'post') {
      setImageUrl(url)
    } else if (typeof gifTarget === 'number') {
      setCommentImage((m) => ({ ...m, [gifTarget]: url }))
      setOpenComment((m) => ({ ...m, [gifTarget]: true }))
    }
    setGifTarget(null)
  }

  const startReply = (postId, comment) => {
    setReplyTo((m) => ({ ...m, [postId]: comment }))
    setOpenComment((m) => ({ ...m, [postId]: true }))
  }

  const when = (iso) => relativeTime(iso, t, lang)

  /** Mot binh luan - dung chung cho ca binh luan goc lan tra loi. */
  const renderComment = (post, c) => (
    <div className="d-flex gap-2">
      <button type="button" className="ft-avatar-btn" aria-label={c.authorName} onClick={() => onSelectUser(c.authorId)}>
        <Avatar name={c.authorName} src={c.authorAvatar} size={28} presence={presenceTag(presence, c.authorId)} />
      </button>
      <div className="flex-grow-1" style={{ minWidth: 0 }}>
        {editing?.kind === 'comment' && editing.id === c.id ? (
          editBox(2, MAX_COMMENT)
        ) : (
          <>
            <div className="ft-comment-bubble">
              <div className="ft-comment-head">
                <button type="button" className="ft-name-link ft-comment-name"
                  onClick={() => onSelectUser(c.authorId)}>
                  {c.authorName}
                  {c.authorIsAdmin && <span className="ft-admin-tag ms-1">{t('admin:role.admin')}</span>}
                  <BadgeFlair code={c.authorBadge} />
                </button>
                <span className="ft-comment-when">
                  {when(c.createdAt)}
                  {c.editedAt && ` · ${t('community:forum.edited')}`}
                </span>
              </div>
              {c.content && <div className="ft-comment-text">{renderMentions(c.content, onSelectUser)}</div>}
              {c.imageUrl && (isVideoUrl(c.imageUrl) ? (
                <video src={c.imageUrl} controls preload="metadata" className="ft-comment-image" />
              ) : (
                <img src={c.imageUrl} alt={t('common:lightbox.zoom')} loading="lazy" className="ft-comment-image"
                  role="button" tabIndex={0} onClick={() => setLightbox(c.imageUrl)}
                  onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), setLightbox(c.imageUrl))} />
              ))}
            </div>

            <div className="ft-comment-tools">
              <ReactionBar
                compact
                current={c.myReaction}
                counts={c.reactions}
                total={c.totalReactions}
                disabled={!token}
                onReact={(type) => react('comments', c.id, type)}
                onShowReactors={() => setReactorsFor({ kind: 'comments', id: c.id })}
              />
              {token && (
                <button type="button" className="ft-comment-tool"
                  onClick={() => startReply(post.id, c)}>
                  {t('community:forum.reply')}
                </button>
              )}
              {c.canEdit && (
                <button type="button" className="ft-comment-tool"
                  onClick={() => startEdit('comment', c.id, c.content)}>
                  {t('community:forum.edit')}
                </button>
              )}
              {c.canDelete && (
                <button type="button" className="ft-comment-tool"
                  onClick={() => confirmDelete('comment', c.id, c.authorId)}>
                  {t('community:forum.delete')}
                </button>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  )

  return (
    <div className="ft-fade">
      <button className="btn btn-link ps-0 mb-3" onClick={onBack}>{t('common:back.default')}</button>

      <h3 className="ft-page-title mb-1">
        <Icon name="community" size={20} />
        {t('community:forum.title')}
      </h3>
      {focusPostId ? (
        <p className="text-secondary small mb-3">
          {t('community:forum.one_post')}
          <button type="button" className="ft-name-link ms-2" onClick={onClearFocus}>
            {t('community:forum.back_to_feed')}
          </button>
        </p>
      ) : (
        <p className="text-secondary small mb-3">{t('community:forum.subtitle')}</p>
      )}

      {error && (
        <div className="ft-inline-alert is-error" role="alert">
          <Icon name="alert" size={18} />
          <span>{error}</span>
          <button type="button" className="ft-inline-alert-x" onClick={() => setError(null)} aria-label={t('notifications:ann.dismiss')}>
            <Icon name="close" size={16} />
          </button>
        </div>
      )}

      {token && !focusPostId ? (
        <form onSubmit={submitPost} className="ft-card ft-compose">
          <div className="d-flex gap-2">
            <Avatar name={myName} src={myAvatar} size={40} />
            <MentionInput
              as="textarea"
              token={token}
              className="form-control ft-composer"
              rows={2}
              maxLength={MAX_POST}
              placeholder={t('community:forum.placeholder', { name: myName || '' })}
              value={text}
              onChange={setText}
            />
          </div>

          {imageUrl && (
            <div className="ft-compose-media">
              {isVideoUrl(imageUrl) ? <video src={imageUrl} controls /> : <img src={imageUrl} alt="" />}
              <button type="button" className="ft-media-remove"
                onClick={() => setImageUrl(null)} aria-label={t('community:forum.remove_media')} title={t('community:forum.remove_media')}>
                <Icon name="close" size={16} />
              </button>
            </div>
          )}

          {text.length >= MAX_POST * 0.8 && (
            <div className="ft-compose-count">{text.length}/{MAX_POST}</div>
          )}

          <div className="ft-compose-bar">
            {imageUploadEnabled() && (
              <>
                <button type="button" className="ft-attach-btn" disabled={uploading}
                  aria-busy={uploading ? 'true' : undefined} title={t('community:forum.add_image')}
                  onClick={() => postFileRef.current?.click()}>
                  <Icon name="image" size={16} />
                  <span className="ft-attach-label">{uploading ? t('community:forum.uploading') : t('community:forum.add_image')}</span>
                </button>
                <input ref={postFileRef} type="file" accept="image/*,video/*" hidden onChange={pickMedia} />
              </>
            )}
            {giphyEnabled() && (
              <button type="button" className="ft-gif-open-btn" onClick={() => setGifTarget('post')}>
                {t('community:gif.btn')}
              </button>
            )}
            <button type="submit" className="btn btn-primary ft-compose-submit"
              disabled={posting || uploading || (!text.trim() && !imageUrl)} aria-busy={posting ? 'true' : undefined}>
              {posting ? t('account:auth.submitting') : t('community:forum.post')}
            </button>
          </div>
        </form>
      ) : focusPostId ? null : (
        <div className="ft-inline-alert is-info" role="status">
          <Icon name="lock" size={18} />
          <span>{t('community:forum.login_hint')}</span>
        </div>
      )}

      {posts === null && loadError ? (
        /* Bang tin tu hoi lai moi 20 giay (REFRESH_MS) nen khong can nut thu lai */
        <ErrorState error={loadError} />
      ) : posts === null ? (
        <Loading rows={4} />
      ) : posts.length === 0 ? (
        <EmptyState icon="community">{focusPostId ? t('community:forum.post_gone') : t('community:forum.empty')}</EmptyState>
      ) : (
        posts.map((p) => (
          <article key={p.id} className="ft-card ft-post mb-3">
            <header className="ft-post-head">
              <button type="button" className="ft-avatar-btn" aria-label={p.authorName} onClick={() => onSelectUser(p.authorId)}>
                <Avatar name={p.authorName} src={p.authorAvatar} size={40} presence={presenceTag(presence, p.authorId)} />
              </button>
              <div className="flex-grow-1" style={{ minWidth: 0 }}>
                <button type="button" className="ft-name-link ft-post-author"
                  onClick={() => onSelectUser(p.authorId)}>
                  {p.authorName}
                  {p.authorIsAdmin && <span className="ft-admin-tag ms-1">{t('admin:role.admin')}</span>}
                  <BadgeFlair code={p.authorBadge} />
                </button>
                <span className="ft-post-when">
                  {when(p.createdAt)}
                  {p.editedAt && ` · ${t('community:forum.edited')}`}
                </span>
              </div>
              {p.canEdit && (
                <button type="button" className="ft-post-menu" title={t('community:forum.edit')} aria-label={t('community:forum.edit')}
                  onClick={() => startEdit('post', p.id, p.content)}>
                  <Icon name="edit" size={17} />
                </button>
              )}
              {p.canDelete && (
                <button type="button" className="ft-post-menu" title={t('community:forum.delete')} aria-label={t('community:forum.delete')}
                  onClick={() => confirmDelete('post', p.id, p.authorId)}>
                  <Icon name="trash" size={17} />
                </button>
              )}
              {token && Number(p.authorId) !== Number(myUserId) && (
                <button type="button" className="ft-post-menu" title={t('community:forum.report_title')}
                  aria-label={t('community:forum.report_title')} onClick={() => reportPost(p.id)}>
                  <Icon name="flag" size={17} />
                </button>
              )}
            </header>

            {editing?.kind === 'post' && editing.id === p.id ? (
              <div className="px-3 pb-2">{editBox(3, MAX_POST)}</div>
            ) : (
              p.content && (
                <p className="ft-post-text">
                  {renderMentions(p.content, onSelectUser)}
                </p>
              )
            )}

            {/* Anh/video trai het be ngang the, khong chua le hai ben - giong bang tin mang xa hoi */}
            {p.imageUrl && (
              <div className="ft-post-media">
                {isVideoUrl(p.imageUrl) ? (
                  <video src={p.imageUrl} controls preload="metadata" className="ft-post-image" />
                ) : (
                  <img src={p.imageUrl} alt="" loading="lazy" className="ft-post-image"
                    onClick={() => setLightbox(p.imageUrl)} />
                )}
                <button type="button" className="ft-media-expand" aria-label={t('common:lightbox.zoom')}
                  onClick={() => setLightbox(p.imageUrl)}>
                  <Icon name="expand" size={18} />
                </button>
              </div>
            )}

            {/*
              Bieu tuong va so nam CHUNG mot hang, can trai.
              Tach thanh hang dem rieng roi hang nut rieng thi mot bai chi vai chu se co
              phan chan cao hon ca phan noi dung.
            */}
            <div className="ft-post-actions">
              <ReactionBar
                current={p.myReaction}
                counts={p.reactions}
                total={p.totalReactions}
                disabled={!token}
                onReact={(type) => react('posts', p.id, type)}
                onShowReactors={() => setReactorsFor({ kind: 'posts', id: p.id })}
              />
              <button type="button" className="ft-post-action" disabled={!token} title={t('community:forum.comment')}
                aria-label={t('community:forum.comment')} aria-expanded={!!openComment[p.id]}
                onClick={() => setOpenComment((m) => ({ ...m, [p.id]: !m[p.id] }))}>
                <Icon name="comment" size={18} />
                {p.commentCount > 0 && <span className="ft-num">{p.commentCount}</span>}
              </button>
            </div>

            {(p.comments.length > 0 || openComment[p.id]) && (
              <div className="ft-comments">
                {p.commentCount > p.comments.length && (
                  <button type="button" className="ft-comment-tool align-self-start"
                    onClick={() => loadAllComments(p.id)}>
                    {t('community:forum.view_more_comments', { count: p.commentCount - p.comments.length })}
                  </button>
                )}
                {p.comments.filter((c) => c.parentId == null).map((root) => (
                  <div key={root.id} className="ft-comment-thread">
                    {renderComment(p, root)}
                    {/* Tra loi thut vao mot bac, du de thay quan he ma khong be nho o chu */}
                    {p.comments.filter((r) => r.parentId === root.id).map((reply) => (
                      <div key={reply.id} className="ft-comment-reply">
                        {renderComment(p, reply)}
                      </div>
                    ))}
                  </div>
                ))}

                {token && openComment[p.id] && (
                  <>
                  {replyTo[p.id] && (
                    <div className="ft-reply-to">
                      <span>{t('community:forum.replying_to')} <strong>{replyTo[p.id].authorName}</strong></span>
                      <button type="button" className="ft-icon-btn"
                        onClick={() => setReplyTo((m) => ({ ...m, [p.id]: null }))} aria-label={t('community:forum.cancel_reply')}>
                        <Icon name="close" size={14} />
                      </button>
                    </div>
                  )}
                  {/* GIF/anh/video dinh kem dang cho gui */}
                  {commentImage[p.id] && (
                    <div className="ft-comment-attach">
                      {isVideoUrl(commentImage[p.id]) ? (
                        <video src={commentImage[p.id]} controls />
                      ) : (
                        <img src={commentImage[p.id]} alt="" />
                      )}
                      <button type="button" className="ft-comment-attach-x"
                        onClick={() => setCommentImage((m) => ({ ...m, [p.id]: null }))} aria-label={t('community:forum.remove_media')}>
                        <Icon name="close" size={14} />
                      </button>
                    </div>
                  )}
                  <div className="ft-comment-form">
                    <Avatar name={myName} src={myAvatar} size={28} />
                    <MentionInput
                      as="input"
                      token={token}
                      className="form-control ft-comment-input"
                      maxLength={MAX_COMMENT}
                      placeholder={t('community:forum.comment_placeholder')}
                      value={commentText[p.id] || ''}
                      autoFocus
                      dropUp
                      onChange={(val) => setCommentText((m) => ({ ...m, [p.id]: val }))}
                      onKeyDown={(e) => e.key === 'Enter' && !e.repeat && submitComment(p.id)}
                    />
                    {imageUploadEnabled() && (
                      <>
                        <button type="button" className="ft-gif-open-btn ft-comment-form-first"
                          disabled={commentUploading === p.id} aria-busy={commentUploading === p.id ? 'true' : undefined}
                          onClick={() => commentFileRefs.current[p.id]?.click()}
                          title={t('community:forum.add_image')} aria-label={t('community:forum.add_image')}>
                          {commentUploading === p.id ? '…' : <Icon name="image" size={16} />}
                        </button>
                        <input type="file" hidden
                          accept="image/jpeg,image/png,image/webp,image/gif,video/mp4,video/webm,video/quicktime"
                          ref={(el) => { commentFileRefs.current[p.id] = el }}
                          onChange={(e) => pickCommentMedia(p.id, e)} />
                      </>
                    )}
                    {giphyEnabled() && (
                      <button type="button" className="ft-gif-open-btn"
                        onClick={() => setGifTarget(p.id)}>
                        {t('community:gif.btn')}
                      </button>
                    )}
                    <button type="button" className="btn btn-sm btn-primary ft-comment-send"
                      aria-busy={sendingPost === p.id ? 'true' : undefined}
                      disabled={sendingPost === p.id || (!(commentText[p.id] || '').trim() && !commentImage[p.id])}
                      onClick={() => submitComment(p.id)}>
                      {t('social:chat.send')}
                    </button>
                  </div>
                  </>
                )}
              </div>
            )}
          </article>
        ))
      )}

      {reactorsFor && (
        <ReactionsModal
          kind={reactorsFor.kind}
          id={reactorsFor.id}
          token={token}
          onClose={() => setReactorsFor(null)}
          onSelectUser={onSelectUser}
        />
      )}

      <Lightbox url={lightbox} onClose={() => setLightbox(null)} />

      {gifTarget !== null && (
        <GifPicker onPick={onGifPick} onClose={() => setGifTarget(null)} />
      )}
    </div>
  )
}
