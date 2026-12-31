import { useEffect, useRef } from 'react'

const NARROW = '(max-width: 991.98px)'

/* Toa do theo anh goc 1236 x 939. Ban di dong (880 x 939) la phan cat cua cung anh do, bat dau tu x = 148. */
const ART_H = 939
const NARROW_X = 148

/** Noi giot nuoc sinh ra = cac mang nuoc co san trong anh: [x, y, ban kinh ngang, ban kinh doc, ty trong] */
const WIDE = {
  drops: 160,
  motes: 20,
  burst: [26, 38],
  sources: [
    [300, 850, 70, 32, 0.3], // quanh chan sut
    [410, 770, 80, 60, 0.2], // sau ong chan
    [530, 780, 110, 60, 0.2],
    [650, 700, 140, 90, 0.15], // thua dan ve phia dui, hong
    [330, 600, 80, 90, 0.08],
    [860, 640, 150, 90, 0.07],
  ],
  // Cho toe nuoc: quanh chan sut
  jets: [[290, 880], [330, 890], [350, 855], [410, 835], [480, 815]],
}
/* Di dong: chu nam de len chan sut -> giot nuoc o phan man nuoc con nhin thay, hai ben dui */
const NARROW_SET = {
  drops: 60,
  motes: 7,
  burst: [12, 17],
  sources: [
    [400, 690, 90, 50, 0.4],
    [600, 690, 110, 60, 0.35],
    [330, 590, 70, 80, 0.15],
    [800, 640, 110, 60, 0.1],
  ],
  jets: [[340, 710], [420, 700], [560, 700]],
}

/** Trong luc (don vi anh / s2): nhe hon that de canh cham rai kieu dien anh */
const GRAVITY = 78

const rand = (a, b) => a + Math.random() * (b - a)

/** Duong kinh theo px CSS: da so hat min, it giot vua, thinh thoang mot giot lon */
function dropSize() {
  const k = Math.random()
  if (k < 0.48) return rand(1.8, 2.8)
  if (k < 0.91) return rand(2.8, 5)
  return rand(5.5, 8)
}

/** Giot nuoc bay theo duong dan dao: x = x0 + vx t, y = y0 + vy t + g t2 / 2 */
function makeDrop(x, y, speed, spread, life) {
  const d = dropSize()
  const angle = rand(-spread, spread) + 0.1 // hoi nga theo huong tia nuoc trong anh
  const v = speed * (d > 4.8 ? 0.8 : 1)
  return {
    x, y, d, vx: Math.sin(angle) * v, vy: -Math.cos(angle) * v,
    alpha: d < 2.8 ? rand(0.7, 1) : rand(0.85, 1), life, age: 0,
  }
}

function newDrop(set) {
  let pick = Math.random()
  const src = set.sources.find((s) => (pick -= s[4]) <= 0) || set.sources[0]
  const angle = rand(0, Math.PI * 2)
  const reach = Math.sqrt(Math.random())
  return makeDrop(src[0] + Math.cos(angle) * reach * src[2], src[1] + Math.sin(angle) * reach * src[3], rand(85, 235), 0.42, rand(1.9, 3.7))
}

/** Mot dot toe nho: nhieu giot cung mot diem, toc do khac nhau -> tan ra thanh hinh quat */
function newBurst(set) {
  const [x, y] = set.jets[Math.floor(Math.random() * set.jets.length)]
  return Array.from({ length: Math.round(rand(...set.burst)) }, () => makeDrop(x + rand(-12, 12), y + rand(-6, 6), rand(150, 370), 0.55, rand(1.4, 2.6)))
}

function newMote() {
  return {
    x: rand(120, 1130), y: rand(120, 840), d: rand(5, 11), vx: rand(-6, 6), vy: rand(-12, -4),
    alpha: rand(0.06, 0.16), life: rand(7, 13), age: 0,
  }
}

/** Cac mau ve san mot lan -> moi khung hinh chi con drawImage */
function sprite(w, h, paint) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  paint(c.getContext('2d'))
  return c
}
const makeSprites = () => ({
  mote: sprite(32, 32, (g) => {
    const f = g.createRadialGradient(16, 16, 0, 16, 16, 16)
    f.addColorStop(0, 'rgba(214, 236, 250, 0.9)')
    f.addColorStop(1, 'rgba(120, 185, 230, 0)')
    g.fillStyle = f
    g.fillRect(0, 0, 32, 32)
  }),
  // Hat min: loi trang lanh, vien xanh trong, mep gon (khong nhoe nhu tuyet)
  bead: sprite(32, 32, (g) => {
    const f = g.createRadialGradient(14, 13, 1, 16, 16, 15)
    f.addColorStop(0, 'rgba(255, 255, 255, 1)')
    f.addColorStop(0.4, 'rgba(222, 242, 255, 0.95)')
    f.addColorStop(0.75, 'rgba(120, 190, 236, 0.6)')
    f.addColorStop(1, 'rgba(70, 145, 205, 0)')
    g.fillStyle = f
    g.fillRect(0, 0, 32, 32)
  }),
  // Giot ro hinh: than trong xanh, day hung sang, diem loe goc tren
  drop: sprite(64, 64, (g) => {
    const f = g.createRadialGradient(32, 26, 4, 32, 32, 29)
    f.addColorStop(0, 'rgba(96, 165, 212, 0.34)')
    f.addColorStop(0.62, 'rgba(110, 182, 230, 0.55)')
    f.addColorStop(0.86, 'rgba(214, 239, 255, 0.95)')
    f.addColorStop(1, 'rgba(90, 165, 220, 0)')
    g.fillStyle = f
    g.fillRect(0, 0, 64, 64)
    const low = g.createRadialGradient(37, 45, 0, 37, 45, 13)
    low.addColorStop(0, 'rgba(226, 246, 255, 0.85)')
    low.addColorStop(1, 'rgba(190, 228, 250, 0)')
    g.fillStyle = low
    g.fillRect(20, 30, 34, 30)
    g.fillStyle = '#fff'
    g.beginPath()
    g.ellipse(24, 21, 7, 5, -0.6, 0, 6.3)
    g.fill()
  }),
  // Vet nuoc: dam o dau (ben phai), tan dan ve duoi
  trail: sprite(64, 8, (g) => {
    const f = g.createLinearGradient(0, 0, 64, 0)
    f.addColorStop(0, 'rgba(110, 180, 230, 0)')
    f.addColorStop(1, 'rgba(206, 235, 254, 0.75)')
    g.fillStyle = f
    g.beginPath()
    g.moveTo(0, 4)
    g.lineTo(62, 0.5)
    g.arc(62, 4, 3.5, -1.57, 1.57)
    g.closePath()
    g.fill()
  }),
})

/** Chay vong lap ve; tra ve ham don dep. Chi chay khi hero trong khung nhin VA trang dang hien. */
function runWater(box, canvas) {
  const g = canvas.getContext('2d')
  if (!g) return undefined
  const narrow = window.matchMedia(NARROW)
  const art = makeSprites()
  let drops = []
  let motes = []
  let scale = 1
  let px = 1 // so diem anh canvas cho 1 px CSS
  let left = 0
  let set = null
  let bursts = []
  let nextBurst = 0.35 // dot dau tien ngay khi hero hien
  let frame = 0
  let last = 0
  let inView = false

  const fit = () => {
    const w = box.clientWidth
    const h = box.clientHeight
    if (!w || !h) return
    px = Math.min(window.devicePixelRatio || 1, 2)
    canvas.width = Math.round(w * px)
    canvas.height = Math.round(h * px)
    scale = canvas.height / ART_H
    left = narrow.matches ? NARROW_X : 0
    const next = narrow.matches ? NARROW_SET : WIDE
    if (next === set) return
    set = next // doi bo cuc -> sinh lai dung cho; tuoi rai deu -> co chuyen dong ngay tu khung hinh dau
    const fill = (count, make) => Array.from({ length: count }, () => ((p) => ({ ...p, age: rand(0, p.life) }))(make(set)))
    drops = fill(set.drops, newDrop)
    motes = fill(set.motes, newMote)
    bursts = []
  }

  const stampDrop = (d) => {
    const t = d.age
    const k = t / d.life
    const alpha = d.alpha * Math.min(k / 0.1, 1) * Math.min((1 - k) / 0.35, 1)
    if (alpha <= 0.01) return
    const vy = d.vy + GRAVITY * t
    const speed = Math.hypot(d.vx, vy)
    const cos = d.vx / speed
    const sin = vy / speed
    const x = (d.x + d.vx * t - left) * scale
    const y = (d.y + d.vy * t + (GRAVITY * t * t) / 2) * scale
    // Truc x cua giot = huong bay: vet nuoc keo ve sau, giot hoi thuon khi bay nhanh
    g.setTransform(cos, sin, -sin, cos, x, y)
    const size = d.d * px
    if (speed > 70) {
      const len = Math.min(speed * 0.15 * scale, 34 * px)
      g.globalAlpha = alpha * Math.min((speed - 70) / 80, 1) * 0.8
      g.drawImage(art.trail, -len, -size * 0.42, len, size * 0.84)
    }
    const long = size * (1 + Math.min(speed / 900, 0.3))
    g.globalAlpha = alpha
    if (d.d < 2.8) {
      g.drawImage(art.bead, -long / 2, -size / 2, long, size)
    } else {
      // Giot ro hinh giu thang dung: diem loe luon o phia den san
      g.setTransform(1, 0, 0, 1, x, y)
      g.drawImage(art.drop, -size / 2, -long / 2, size, long)
    }
  }

  const draw = (now) => {
    frame = requestAnimationFrame(draw)
    if (!set) return
    const dt = Math.min((now - last) / 1000, 0.05) // sau khi tam dung: di tiep, khong nhay coc
    last = now
    g.setTransform(1, 0, 0, 1, 0, 0)
    g.clearRect(0, 0, canvas.width, canvas.height)
    for (let i = 0; i < motes.length; i++) {
      let m = motes[i]
      m.age += dt
      if (m.age >= m.life) m = motes[i] = newMote()
      const size = m.d * px
      g.globalAlpha = m.alpha * Math.sin((Math.PI * m.age) / m.life)
      g.drawImage(art.mote, (m.x + m.vx * m.age - left) * scale - size / 2, (m.y + m.vy * m.age) * scale - size / 2, size, size)
    }
    for (let i = 0; i < drops.length; i++) {
      drops[i].age += dt
      if (drops[i].age >= drops[i].life) drops[i] = newDrop(set)
      stampDrop(drops[i])
    }
    nextBurst -= dt
    if (nextBurst <= 0) {
      bursts = bursts.filter((d) => d.age < d.life).concat(newBurst(set))
      nextBurst = rand(1.5, 3.2)
    }
    for (let i = 0; i < bursts.length; i++) {
      bursts[i].age += dt
      if (bursts[i].age < bursts[i].life) stampDrop(bursts[i])
    }
  }

  const sync = () => {
    const play = inView && !document.hidden
    box.classList.toggle('is-paused', !play)
    if (play && !frame) {
      last = performance.now()
      frame = requestAnimationFrame(draw)
    } else if (!play && frame) {
      cancelAnimationFrame(frame)
      frame = 0
    }
  }

  fit()
  const ro = new ResizeObserver(fit)
  ro.observe(box)
  const io = new IntersectionObserver((entries) => {
    inView = entries[entries.length - 1].isIntersecting
    sync()
  })
  io.observe(box)
  document.addEventListener('visibilitychange', sync)
  return () => {
    cancelAnimationFrame(frame)
    ro.disconnect()
    io.disconnect()
    document.removeEventListener('visibilitychange', sync)
  }
}

/**
 * Ban A - du phong cho HeroWater khi khong co WebGL2 hoac may ve cham: giot nuoc ve them tren canvas 2D, bay theo duong
 * dan dao + dot toe nho + bui sang + anh sang rat mo sau man nuoc. Nam SAU lop cau thu; anh goc khong doi.
 */
export default function HeroDroplets() {
  const boxRef = useRef(null)
  const canvasRef = useRef(null)
  useEffect(() => runWater(boxRef.current, canvasRef.current), [])
  return (
    <div ref={boxRef} className="ft-land-water">
      <div className="ft-land-glow" />
      <canvas ref={canvasRef} />
    </div>
  )
}
