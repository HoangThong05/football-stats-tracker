import { useEffect, useRef, useState } from 'react'
import { API_BASE, authHeaders } from '../api'
import { checkImage, imageUploadEnabled, uploadImageData } from '../cloudinary'
import { giphyEnabled } from '../giphy'
import { explainError, responseError } from '../errors'
import { animatedCropUrl, cropToFile, ensureLoads, isAnimated, isStartView } from '../avatarCrop'
import { toast } from '../ui/toast'
import { useTranslation } from 'react-i18next'
import { Icon } from './icons'
import Avatar from './Avatar'
import AvatarEditor from './AvatarEditor'
import GifPicker from './GifPicker'
import CoverAddDialog from './CoverAddDialog'
import Modal from './Modal'

const SAVE_TIMEOUT_MS = 90000 // Render goi free co the mat ca phut de thuc day

/**
 * Anh dai dien kem nut may anh de doi - dat o dau trang Ho so.
 *
 * Chon anh / GIF -> mo khung chinh (AvatarEditor); chua bam Luu thi chua co gi thay doi. Bam Luu: tep di THANG len
 * Cloudinary tu trinh duyet (xem cloudinary.js), backend chi nhan duong dan. Anh chi thuc su "co" khi backend tra OK;
 * loi thi giu nguyen anh cu va vung dang chinh de bam Luu lai.
 */
export default function AvatarUpload({ token, name, avatarUrl, onSaved, size = 104, online }) {
  const { t } = useTranslation()
  const fileRef = useRef(null)
  const [busy, setBusy] = useState(false)
  const [locked, setLocked] = useState(false)
  const [error, setError] = useState(null)
  const [showGif, setShowGif] = useState(false)
  const [showAdd, setShowAdd] = useState(false)
  const [edit, setEdit] = useState(null) // { src, animated, file } - file bo trong = GIF da nam tren Cloudinary
  const job = useRef(null) // AbortController cua lan luu dang chay
  const uploaded = useRef(null) // { key, data }: tep da tai len, luu hong thi bam lai khong tai lan nua

  // Ma loi tu cloudinary.js -> cau tieng nguoi dung doc duoc
  const errMap = {
    image_type_invalid: t('community:forum.err_image_type'),
    image_too_large: t('community:forum.err_image_size'),
    image_upload_failed: t('community:forum.err_image_upload'),
    image_url_invalid: t('community:forum.err_image_upload'),
    avatar_crop_failed: t('social:avatar.crop_failed'),
    rate_limited: t('account:auth.rate_limited'),
  }

  // Giai phong anh xem truoc khi doi anh khac / dong khung; roi trang giua luc dang tai len thi dung tai
  useEffect(() => () => { if (edit?.file) URL.revokeObjectURL(edit.src) }, [edit])
  useEffect(() => () => job.current?.abort(), [])

  /** Gui duong dan len backend. url rong = go anh. */
  const save = async (url) => {
    const ctrl = new AbortController()
    const timer = setTimeout(() => ctrl.abort(), SAVE_TIMEOUT_MS)
    try {
      const res = await fetch(`${API_BASE}/auth/avatar`, {
        method: 'POST',
        headers: { ...authHeaders(token), 'Content-Type': 'application/json' },
        body: JSON.stringify({ avatarUrl: url }),
        signal: ctrl.signal,
      })
      if (!res.ok) throw await responseError(res)
      const data = await res.json()
      // Da dang xuat / doi tai khoan trong luc cho: khong gan anh nay cho phien khac
      if (localStorage.getItem('ft_token') === token) onSaved(data.avatarUrl)
    } catch (err) {
      throw ctrl.signal.aborted ? new Error('HTTP 504') : err
    } finally {
      clearTimeout(timer)
    }
  }

  const startEdit = (next) => {
    uploaded.current = null
    setError(null)
    setEdit(next)
  }

  const pick = async (e) => {
    const file = e.target.files?.[0]
    // Reset ngay: chon lai DUNG file vua chon thi input khong ban su kien change nua
    e.target.value = ''
    if (!file) return
    try {
      checkImage(file)
      const animated = await isAnimated(file)
      startEdit({ src: URL.createObjectURL(file), animated, file })
    } catch (err) {
      setError(explainError(err, t, errMap))
    }
  }

  const upload = async (key, file, signal) => {
    if (uploaded.current?.key !== key) uploaded.current = { key, data: await uploadImageData(file, { signal }) }
    return uploaded.current.data
  }

  /** Duong dan se luu cho vung dang chon. */
  const prepare = async (img, view, signal) => {
    if (!edit.animated) {
      const file = await cropToFile(img, view, edit.file.type)
      return (await upload(JSON.stringify(view), file, signal)).secure_url
    }
    const data = edit.file
      ? await upload('original', edit.file, signal)
      : { secure_url: edit.src, width: img.naturalWidth, height: img.naturalHeight }
    // Khong chinh gi: luu thang tep goc, moi noi hien anh deu tu lay phan giua
    if (isStartView(view)) return data.secure_url
    const url = animatedCropUrl(data.secure_url, view, data.width, data.height)
    await ensureLoads(url, signal)
    return url
  }

  const closeEditor = () => {
    if (locked) return
    job.current?.abort()
    setEdit(null)
    setError(null)
  }

  const saveEdit = async (img, view) => {
    if (job.current) return
    const ctrl = new AbortController()
    job.current = ctrl
    setBusy(true)
    setError(null)
    try {
      const url = await prepare(img, view, ctrl.signal)
      if (ctrl.signal.aborted) return
      setLocked(true)
      await save(url)
      setEdit(null)
      toast.success(t('social:avatar.saved'))
    } catch (err) {
      if (!ctrl.signal.aborted) setError(explainError(err, t, errMap))
    } finally {
      job.current = null
      setLocked(false)
      setBusy(false)
    }
  }

  const remove = async () => {
    setBusy(true)
    setError(null)
    try {
      await save('')
    } catch (err) {
      setError(explainError(err, t, errMap))
    } finally {
      setBusy(false)
    }
  }

  const change = () => (giphyEnabled() ? setShowAdd(true) : fileRef.current?.click())

  return (
    <div className="ft-avatar-upload">
      {/* Bam THANG vao anh de doi (kieu Facebook), hover hien lop may anh mo */}
      {imageUploadEnabled() ? (
        <>
          <button type="button" className="ft-avatar-upload-ring ft-avatar-upload-btn"
            disabled={busy && !edit} title={t('social:profile.avatar_change')} aria-label={t('social:profile.avatar_change')}
            onClick={change}>
            <Avatar key={avatarUrl} name={name} src={avatarUrl} size={size} />
            <span className="ft-avatar-cam-overlay">{busy && !edit ? '…' : <Icon name="camera" size={24} />}</span>
            {online && <span className="ft-online-dot ft-profile-online" />}
          </button>
          {/* Dat NGOAI nut: input.click() noi bot len nut se mo lai hop chon ngay sau khi vua dong */}
          <input
            ref={fileRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            className="d-none"
            onChange={pick}
          />
        </>
      ) : (
        <div className="ft-avatar-upload-ring">
          <Avatar key={avatarUrl} name={name} src={avatarUrl} size={size} />
          {online && <span className="ft-online-dot ft-profile-online" />}
        </div>
      )}

      {avatarUrl && imageUploadEnabled() && (
        <button type="button" className="ft-name-link text-secondary" style={{ fontSize: '0.72rem' }}
          disabled={busy} onClick={remove}>
          {t('social:profile.avatar_remove')}
        </button>
      )}

      {error && !edit && <div className="text-danger small text-center" role="alert">{error}</div>}

      {showAdd && (
        <CoverAddDialog
          title={t('social:avatar.pick_title')}
          onClose={() => setShowAdd(false)}
          onUpload={() => { setShowAdd(false); fileRef.current?.click() }}
          onGif={() => { setShowAdd(false); setShowGif(true) }}
        />
      )}

      {showGif && (
        <GifPicker
          onPick={(url) => { setShowGif(false); startEdit({ src: url, animated: true }) }}
          onClose={() => setShowGif(false)}
        />
      )}

      {edit && (
        <Modal onClose={closeEditor} label={t('social:avatar.edit_title')}>
          <AvatarEditor
            key={edit.src}
            src={edit.src}
            animated={edit.animated}
            busy={busy}
            locked={locked}
            error={error}
            onSave={saveEdit}
            onCancel={closeEditor}
            onPickOther={() => fileRef.current?.click()}
          />
        </Modal>
      )}
    </div>
  )
}
