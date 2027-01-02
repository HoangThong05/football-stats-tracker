import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { START_VIEW, MAX_ZOOM, clampView, isStartView } from '../avatarCrop'
import { Icon } from './icons'

/**
 * Khung chinh anh dai dien: keo de di chuyen, thanh truot / chum hai ngon / lan chuot de phong to, khung tron + luoi.
 * Chi lo phan chinh; tai len va luu do AvatarUpload lam qua onSave(img, view). Dat trong <Modal>.
 *
 * @param busy   dang luu: khoa moi thao tac chinh
 * @param locked dang ghi len may chu: khong huy duoc nua
 */
export default function AvatarEditor({ src, animated, busy, locked, error, onSave, onCancel, onPickOther }) {
  const { t } = useTranslation()
  const stageRef = useRef(null)
  const frameRef = useRef(null)
  const imgRef = useRef(null)
  const pointers = useRef(new Map())
  const [dims, setDims] = useState(null) // null = anh chua tai xong
  const [broken, setBroken] = useState(false)
  const [view, setView] = useState(START_VIEW)
  const [dragging, setDragging] = useState(false)
  const active = Boolean(dims) && !busy

  const change = (fn) => { if (dims) setView((v) => clampView(fn(v), dims.w, dims.h)) }

  /** Phong to quanh mot diem (don vi: duong kinh khung, goc = tam khung) de diem do dung yen duoi ngon tay / con tro. */
  const zoomTo = (next, px = 0, py = 0) => change((v) => {
    const zoom = Math.max(1, Math.min(MAX_ZOOM, next(v.zoom)))
    const k = zoom / v.zoom
    return { zoom, x: px - (px - v.x) * k, y: py - (py - v.y) * k }
  })

  const toFrame = (clientX, clientY) => {
    const r = frameRef.current.getBoundingClientRect()
    return { x: (clientX - r.left) / r.width - 0.5, y: (clientY - r.top) / r.height - 0.5 }
  }

  // Gan truc tiep vi onWheel cua React la passive: khong chan duoc trang / hop thoai cuon theo
  const wheelRef = useRef(null)
  wheelRef.current = (e) => {
    e.preventDefault()
    if (!active) return
    const p = toFrame(e.clientX, e.clientY)
    zoomTo((z) => z * Math.exp(-e.deltaY * (e.deltaMode ? 0.05 : 0.0015)), p.x, p.y)
  }
  useEffect(() => {
    const el = stageRef.current
    const onWheel = (e) => wheelRef.current(e)
    // Vuot nhanh trong khung ma khong chan thi trinh duyet coi la dang truot: lan cham nut ngay sau do bi nuot mat
    const onTouchMove = (e) => e.preventDefault()
    el.addEventListener('wheel', onWheel, { passive: false })
    el.addEventListener('touchmove', onTouchMove, { passive: false })
    return () => {
      el.removeEventListener('wheel', onWheel)
      el.removeEventListener('touchmove', onTouchMove)
    }
  }, [])

  const onDown = (e) => {
    if (!active || (e.pointerType === 'mouse' && e.button !== 0)) return
    e.currentTarget.setPointerCapture(e.pointerId)
    pointers.current.set(e.pointerId, toFrame(e.clientX, e.clientY))
    setDragging(true)
  }

  const onMove = (e) => {
    const all = pointers.current
    const from = all.get(e.pointerId)
    if (!from || !active) return
    const to = toFrame(e.clientX, e.clientY)
    const other = [...all].find(([id]) => id !== e.pointerId)?.[1]
    all.set(e.pointerId, to)
    if (!other) {
      change((v) => ({ ...v, x: v.x + to.x - from.x, y: v.y + to.y - from.y }))
      return
    }
    // Hai ngon: trung diem keo anh di, khoang cach doi muc zoom
    const mid = (p) => ({ x: (p.x + other.x) / 2, y: (p.y + other.y) / 2 })
    const dist = (p) => Math.hypot(p.x - other.x, p.y - other.y) || 0.01
    const a = mid(from)
    const b = mid(to)
    change((v) => {
      const zoom = Math.max(1, Math.min(MAX_ZOOM, v.zoom * (dist(to) / dist(from))))
      const k = zoom / v.zoom
      return { zoom, x: b.x - (a.x - v.x) * k, y: b.y - (a.y - v.y) * k }
    })
  }

  const onUp = (e) => {
    pointers.current.delete(e.pointerId)
    if (pointers.current.size === 0) setDragging(false)
  }

  const onKeyDown = (e) => {
    if (!active) return
    const step = e.shiftKey ? 0.1 : 0.02
    const move = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key]
    if (move) change((v) => ({ ...v, x: v.x + move[0], y: v.y + move[1] }))
    else if (e.key === '+' || e.key === '=') zoomTo((z) => z + 0.1)
    else if (e.key === '-') zoomTo((z) => z - 0.1)
    else return
    e.preventDefault()
  }

  const short = dims ? Math.min(dims.w, dims.h) : 1
  const percent = Math.round(view.zoom * 100)
  const message = broken ? t('community:forum.err_image_type') : error

  return (
    <div className="ft-card ft-avatar-editor" aria-busy={busy}>
      <h2 className="ft-avatar-editor-title">{t('social:avatar.edit_title')}</h2>

      <div
        ref={stageRef}
        className={`ft-crop-stage${dragging ? ' is-dragging' : ''}`}
        role="application"
        tabIndex={0}
        aria-label={t('social:avatar.crop_label')}
        aria-describedby="ft-crop-hint"
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        onKeyDown={onKeyDown}
      >
        <div ref={frameRef} className="ft-crop-frame">
          <img
            ref={imgRef}
            src={src}
            alt=""
            draggable={false}
            onLoad={(e) => setDims({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })}
            onError={() => setBroken(true)}
            style={dims ? {
              width: `${(dims.w / short) * view.zoom * 100}%`,
              height: `${(dims.h / short) * view.zoom * 100}%`,
              left: `${(view.x + 0.5) * 100}%`,
              top: `${(view.y + 0.5) * 100}%`,
            } : { visibility: 'hidden' }}
          />
          <span className="ft-crop-mask" aria-hidden="true" />
        </div>
        {!dims && !broken && <span className="spinner-border ft-crop-loading" aria-hidden="true" />}
      </div>

      <div className="ft-crop-zoom">
        <Icon name="image" size={15} />
        <input
          type="range"
          min="100"
          max={MAX_ZOOM * 100}
          value={percent}
          disabled={busy}
          aria-label={t('social:avatar.zoom')}
          aria-valuetext={`${percent}%`}
          onChange={(e) => { const z = Number(e.target.value) / 100; zoomTo(() => z) }}
        />
        <Icon name="image" size={22} />
        <button type="button" className="btn btn-sm btn-outline-secondary" disabled={!active || isStartView(view)}
          onClick={() => setView(START_VIEW)}>
          {t('social:avatar.reset')}
        </button>
      </div>

      <p id="ft-crop-hint" className="ft-crop-hint">
        {t('social:avatar.drag_hint')}{animated && ` ${t('social:avatar.gif_note')}`}
      </p>

      {message && <div className="ft-crop-error" role="alert"><Icon name="alert" size={16} /> {message}</div>}

      <div className="ft-avatar-editor-actions">
        <button type="button" className="ft-name-link ft-crop-other" disabled={busy} onClick={onPickOther}>
          {t('social:avatar.pick_other')}
        </button>
        <button type="button" className="btn btn-outline-secondary" disabled={locked} onClick={onCancel}>
          {t('common:confirm.cancel')}
        </button>
        <button type="button" className="btn btn-primary" disabled={!active} onClick={() => onSave(imgRef.current, view)}>
          {busy && <span className="spinner-border spinner-border-sm me-2" aria-hidden="true" />}
          {t(busy ? 'social:avatar.saving' : 'social:avatar.save')}
        </button>
      </div>
    </div>
  )
}
