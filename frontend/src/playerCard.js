import { avatarColor } from './components/Avatar'

/*
 * Ve the nguoi choi len canvas. Ban xem truoc va tep PNG la CUNG mot canvas, nen tai ve dung nhu dang thay.
 * Kieu dang rieng cua app: tam kim loai toi vat goc, chan dung luc giac (cung hinh voi huy hieu). Khong co diem OVR.
 */
export const CARD_W = 1080
export const CARD_H = 1512
const GOLD = '#d8b477'
const GOLD_LIGHT = '#f0d9ae'
const INK = '#f4f7fb'
const MUTED = '#a9b5c4'
const FONT = '"Plus Jakarta Sans", sans-serif'
const CX = CARD_W / 2

/** Tai khong duoc (link chet, may chu khong cho doc) -> null, khong bao gio lam hong canvas. */
function loadImage(src) {
  return new Promise((resolve) => {
    const img = new Image()
    const timer = setTimeout(() => resolve(null), 12000)
    img.onload = () => { clearTimeout(timer); resolve(img.naturalWidth ? img : null) }
    img.onerror = () => { clearTimeout(timer); resolve(null) }
    img.crossOrigin = 'anonymous'
    img.src = src
  })
}

function svgImage(svg, size) {
  const copy = svg.cloneNode(true)
  copy.setAttribute('width', size)
  copy.setAttribute('height', size)
  copy.style.color = GOLD
  return loadImage(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(copy))}`)
}

/** Tam the vat bon goc; inset = lui vao trong. */
function plate(inset) {
  const cut = 96 - inset * 0.42
  const [l, t, r, b] = [inset, inset, CARD_W - inset, CARD_H - inset]
  const p = new Path2D()
  p.moveTo(l + cut, t)
  for (const [x, y] of [[r - cut, t], [r, t + cut], [r, b - cut], [r - cut, b], [l + cut, b], [l, b - cut], [l, t + cut]]) p.lineTo(x, y)
  p.closePath()
  return p
}

function hexagon(cy, radius) {
  const p = new Path2D()
  for (let i = 0; i < 6; i += 1) {
    const a = (Math.PI / 3) * i - Math.PI / 2
    p[i ? 'lineTo' : 'moveTo'](CX + radius * Math.cos(a), cy + radius * Math.sin(a))
  }
  p.closePath()
  return p
}

function goldGradient(g) {
  const gold = g.createLinearGradient(0, 0, CARD_W, CARD_H)
  gold.addColorStop(0, GOLD_LIGHT)
  gold.addColorStop(0.3, '#9a7439')
  gold.addColorStop(0.55, GOLD)
  gold.addColorStop(0.8, '#7d5c2a')
  gold.addColorStop(1, GOLD_LIGHT)
  return gold
}

function background(g) {
  const base = g.createLinearGradient(0, 0, CARD_W, CARD_H)
  base.addColorStop(0, '#2a323e')
  base.addColorStop(0.35, '#121821')
  base.addColorStop(0.7, '#0c1118')
  base.addColorStop(1, '#232a35')
  g.fillStyle = base
  g.fillRect(0, 0, CARD_W, CARD_H)

  // Van kim loai xuoc: net ngang manh, do dam co dinh theo hang nen lan nao ve cung giong nhau
  for (let y = 0; y < CARD_H; y += 2) {
    const n = Math.abs(Math.sin(y * 12.9898) * 43758.5453) % 1
    g.fillStyle = `rgba(255, 255, 255, ${(n * 0.028).toFixed(4)})`
    g.fillRect(0, y, CARD_W, 1)
  }
  // Hai mat vat sang cheo
  for (const [x, w, a] of [[-60, 330, 0.055], [560, 150, 0.035]]) {
    g.fillStyle = `rgba(255, 255, 255, ${a})`
    g.beginPath()
    g.moveTo(x + 420, 0); g.lineTo(x + 420 + w, 0); g.lineTo(x + w - 240, CARD_H); g.lineTo(x - 240, CARD_H)
    g.fill()
  }
  const glow = g.createRadialGradient(CX, 440, 60, CX, 440, 620)
  glow.addColorStop(0, 'rgba(216, 180, 119, 0.24)')
  glow.addColorStop(1, 'rgba(216, 180, 119, 0)')
  g.fillStyle = glow
  g.fillRect(0, 0, CARD_W, CARD_H)
}

function fitOne(g, text, max, from, to) {
  for (let size = from; size >= to; size -= 2) {
    g.font = `800 ${size}px ${FONT}`
    if (g.measureText(text).width <= max) return size
  }
  return 0
}

function ellipsis(g, text, max) {
  if (g.measureText(text).width <= max) return text
  const chars = [...text]
  while (chars.length > 1 && g.measureText(`${chars.join('')}…`).width > max) chars.pop()
  return `${chars.join('').trimEnd()}…`
}

/** Ten: mot dong neu vua, khong thi hai dong can deu nhat, cung lam moi cat bang dau ba cham. */
function layoutName(g, name, max) {
  const one = fitOne(g, name, max, 88, 60)
  if (one) return { size: one, lines: [name] }
  const words = name.split(/\s+/)
  let best = null
  for (let i = 1; i < words.length; i += 1) {
    const lines = [words.slice(0, i).join(' '), words.slice(i).join(' ')]
    g.font = `800 60px ${FONT}`
    const width = Math.max(...lines.map((l) => g.measureText(l).width))
    if (!best || width < best.width) best = { width, lines }
  }
  const lines = best?.lines || [name]
  const size = fitOne(g, lines.reduce((a, b) => (g.measureText(a).width > g.measureText(b).width ? a : b)), max, 62, 42) || 42
  g.font = `800 ${size}px ${FONT}`
  return { size, lines: lines.map((l) => ellipsis(g, l, max)) }
}

/**
 * @param data { name, avatarUrl, title, glyph, mark, cardLabel, asOf, host, stats: [{ label, value, note, key }] x6 }
 *             glyph / mark = phan tu <svg> co san (bieu tuong huy hieu ghim, qua bong thuong hieu)
 */
export async function drawPlayerCard(canvas, data) {
  const text = [data.name, data.title, data.cardLabel, data.asOf, ...data.stats.flatMap((s) => [s.label, s.note])].join(' ')
  const [avatar, glyph, mark] = await Promise.all([
    data.avatarUrl ? loadImage(data.avatarUrl) : null,
    data.glyph ? svgImage(data.glyph, 64) : null,
    data.mark ? svgImage(data.mark, 96) : null,
    // Chu Viet nam o goi phong rieng: phai bao dung doan chu can ve. Khong tai duoc thi dung phong he thong
    ...[500, 600, 800].map((w) => document.fonts?.load(`${w} 40px "Plus Jakarta Sans"`, text).catch(() => {})),
  ])

  canvas.width = CARD_W
  canvas.height = CARD_H
  const g = canvas.getContext('2d')
  g.textBaseline = 'alphabetic'
  const gold = goldGradient(g)
  const write = (str, x, y, font, color, align = 'center') => {
    g.font = `${font} ${FONT}`
    g.fillStyle = color
    g.textAlign = align
    g.fillText(str, x, y)
  }

  g.save()
  g.clip(plate(2))
  background(g)

  // Luc giac dong tam sau chan dung, mo dan
  const cy = 452
  g.lineWidth = 2
  for (let i = 1; i <= 5; i += 1) {
    g.strokeStyle = `rgba(216, 180, 119, ${0.26 - i * 0.045})`
    g.stroke(hexagon(cy, 262 + i * 58))
  }
  // Vong tron giua san o nua duoi, rat mo
  g.strokeStyle = 'rgba(255, 255, 255, 0.05)'
  g.beginPath()
  g.arc(CX, CARD_H, 330, Math.PI, 0)
  g.stroke()
  g.restore()

  // Dau the
  if (mark) g.drawImage(mark, 112, 84, 52, 52)
  write('Football Stats Tracker', 180, 121, '700 30px', INK, 'left')
  write(data.cardLabel, CARD_W - 112, 121, '600 28px', GOLD, 'right')

  // Chan dung
  const hex = hexagon(cy, 256)
  g.save()
  g.clip(hex)
  if (avatar) {
    const side = Math.min(avatar.naturalWidth, avatar.naturalHeight)
    g.imageSmoothingQuality = 'high'
    g.drawImage(avatar, (avatar.naturalWidth - side) / 2, (avatar.naturalHeight - side) / 2, side, side, CX - 256, cy - 256, 512, 512)
  } else {
    g.fillStyle = avatarColor(data.name)
    g.fillRect(CX - 256, cy - 256, 512, 512)
    write((data.name || '?').trim().charAt(0).toUpperCase(), CX, cy + 82, '800 230px', '#ffffff')
  }
  const shade = g.createLinearGradient(0, cy + 60, 0, cy + 256)
  shade.addColorStop(0, 'rgba(10, 14, 20, 0)')
  shade.addColorStop(1, 'rgba(10, 14, 20, 0.5)')
  g.fillStyle = shade
  g.fillRect(CX - 256, cy, 512, 256)
  g.restore()
  g.strokeStyle = '#0c1118'
  g.lineWidth = 18
  g.stroke(hex)
  g.strokeStyle = gold
  g.lineWidth = 6
  g.stroke(hexagon(cy, 264))

  // Ten + danh hieu ghim: canh giua khoang 740..960 du co hay khong co danh hieu, mot hay hai dong
  const { size, lines } = layoutName(g, data.name, CARD_W - 200)
  const block = lines.length * size * 1.16 + (data.title ? 66 : 0)
  let y = 850 - block / 2 + size * 0.9
  for (const line of lines) {
    write(line, CX, y, `800 ${size}px`, INK)
    y += size * 1.16
  }
  if (data.title) {
    g.font = `600 36px ${FONT}`
    const w = g.measureText(data.title).width
    const left = CX - (w + (glyph ? 54 : 0)) / 2
    const base = y - size * 0.9 + 48
    if (glyph) g.drawImage(glyph, left, base - 33, 42, 42)
    write(data.title, left + (glyph ? 54 : 0), base, '600 36px', GOLD_LIGHT, 'left')
  }

  // Sau so lieu that, chia bang net manh
  const top = 988
  const colW = (CARD_W - 192) / 3
  const rowH = 184
  g.fillStyle = 'rgba(216, 180, 119, 0.32)'
  g.fillRect(96, top, CARD_W - 192, 2)
  g.fillRect(96, top + rowH, CARD_W - 192, 1)
  for (const c of [1, 2]) {
    g.fillRect(96 + colW * c, top + 34, 1, rowH - 64)
    g.fillRect(96 + colW * c, top + rowH + 34, 1, rowH - 64)
  }
  data.stats.forEach((s, i) => {
    const x = 96 + colW * ((i % 3) + 0.5)
    const row = top + rowH * Math.floor(i / 3)
    write(s.value, x, row + 88, '800 66px', s.key ? GOLD_LIGHT : INK)
    write(s.label, x, row + 130, '600 31px', MUTED)
    if (s.note) write(s.note, x, row + 161, '500 26px', MUTED)
  })

  write(data.asOf, CX, CARD_H - 108, '500 27px', MUTED)
  write(data.host, CX, CARD_H - 70, '500 27px', MUTED)

  // Vien kim loai hai lop
  g.strokeStyle = gold
  g.lineWidth = 7
  g.stroke(plate(6))
  g.globalAlpha = 0.5
  g.lineWidth = 1.5
  g.stroke(plate(24))
  g.globalAlpha = 1
}

export const cardBlob = (canvas) => new Promise((resolve, reject) => {
  canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('card_export_failed'))), 'image/png')
})
