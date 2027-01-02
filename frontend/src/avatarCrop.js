/*
 * Tinh toan vung cat anh dai dien (AvatarEditor ve, AvatarUpload luu).
 *
 * view = { x, y, zoom }: zoom 1 = canh ngan cua anh vua khit khung tron; x, y = do lech cua tam anh so voi tam khung,
 * don vi la duong kinh khung - nho vay khong phu thuoc kich thuoc khung tren tung man hinh.
 */
export const MAX_ZOOM = 4
export const START_VIEW = { x: 0, y: 0, zoom: 1 }
const OUTPUT = 512

const limit = (v, max) => Math.max(-max, Math.min(max, v))

/** Giu anh luon phu kin khung tron va muc zoom trong khoang cho phep. */
export function clampView({ x, y, zoom }, w, h) {
  const z = Math.max(1, Math.min(MAX_ZOOM, zoom))
  const short = Math.min(w, h)
  return { zoom: z, x: limit(x, ((w / short) * z - 1) / 2), y: limit(y, ((h / short) * z - 1) / 2) }
}

export const isStartView = (v) => v.x === 0 && v.y === 0 && v.zoom === 1

/** O vuong can lay, tinh theo diem anh cua anh goc. */
function cropSquare(view, w, h) {
  const side = Math.min(w, h) / view.zoom
  return { side, left: w / 2 - view.x * side - side / 2, top: h / 2 - view.y * side - side / 2 }
}

/** Anh TINH: cat ngay tren may, chi tai len phan da chon (toi da 512 px, khong keo theo du lieu vi tri chup cua anh goc). */
export async function cropToFile(img, view, type) {
  const { side, left, top } = cropSquare(view, img.naturalWidth, img.naturalHeight)
  const size = Math.max(1, Math.min(OUTPUT, Math.round(side)))
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(img, left, top, side, side, 0, 0, size, size)
  // PNG / WEBP co the co nen trong suot -> giu bang WEBP (Safari khong ghi duoc WEBP thi tu ra PNG)
  const blob = await new Promise((resolve) => {
    canvas.toBlob(resolve, type === 'image/jpeg' ? 'image/jpeg' : 'image/webp', 0.92)
  })
  if (!blob) throw new Error('image_type_invalid')
  return new File([blob], 'avatar', { type: blob.type })
}

/**
 * Anh DONG: canvas chi giu duoc mot khung hinh, nen khong cat tren may. Tep goc nam nguyen tren Cloudinary, vung cat ghi
 * vao URL de Cloudinary cat MOI khung hinh luc giao anh. w, h = kich thuoc anh tren Cloudinary.
 */
export function animatedCropUrl(url, view, w, h) {
  const { side, left, top } = cropSquare(view, w, h)
  const s = Math.max(1, Math.floor(side))
  const x = Math.max(0, Math.min(w - s, Math.round(left)))
  const y = Math.max(0, Math.min(h - s, Math.round(top)))
  const keepWebp = /\.webp$/i.test(url) ? 'fl_awebp/' : ''
  return url.replace('/image/upload/', `/image/upload/c_crop,g_north_west,x_${x},y_${y},w_${s},h_${s}/c_limit,w_${OUTPUT}/${keepWebp}`)
}

/** GIF hoac WEBP dong (co ANIM trong khoi VP8X). */
export async function isAnimated(file) {
  if (file.type === 'image/gif') return true
  if (file.type !== 'image/webp') return false
  const b = new Uint8Array(await file.slice(0, 21).arrayBuffer())
  return String.fromCharCode(...b.slice(12, 16)) === 'VP8X' && (b[20] & 2) !== 0
}

/** Cho anh tai duoc that roi moi luu duong dan; qua lau hoac loi thi coi nhu khong cat duoc. */
export function ensureLoads(url, signal) {
  return new Promise((resolve, reject) => {
    const img = new Image()
    const fail = () => reject(new Error('avatar_crop_failed'))
    const timer = setTimeout(fail, 45000)
    signal.addEventListener('abort', () => { clearTimeout(timer); fail() }, { once: true })
    img.onload = () => { clearTimeout(timer); resolve() }
    img.onerror = () => { clearTimeout(timer); fail() }
    img.src = url
  })
}
