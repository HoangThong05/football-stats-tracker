/*
 * Chuyen canh "cu sut" (CR7 Cinematic Entrance): hero -> video cu sut -> bong phu kin man hinh -> canh thuong hieu trong duong ham san van dong -> ung dung.
 * Lop phu nam ngoai cay React (gan vao <body>) nen van con khi trang gioi thieu da doi sang app, roi tu mo di.
 * Video: khung dau TRUNG hero (cung toa do anh 1236 x 939); nhip 60 khung/giay dung san offline (landing-assets/cr7-kick/entrance.py).
 */
import { brandScene, loadStage } from './brandScene'

const SRC = { wide: '/videos/cr7-entrance.mp4', narrow: '/videos/cr7-entrance-mobile.mp4' }
/** Khung video tinh theo don vi anh hero: goc anh cau thu nam o (702.3, 30.15) trong khung 2068 x 969 */
const FRAME = { w: 2068, h: 969, x: 702.3, y: 30.15 }
/** Qua bong o khung cuoi (cung toa do khung; r da tru vien mo) va mep tren bi mo cua video */
const BALL = { x: 977, y: 423, r: 600, top: 36 }
const TALL = 1132 / 984 // ban man hinh rong: khung cao them ve phia duoi (nen toi) de day qua bong khong bi cat ngang
const NARROW_X = 150 // di dong: anh hero cat tu x = 150
const START_MS = 600 // khong co khung hinh dau sau chung nay -> vao thang app
/** Giay cua video: bong phu kin man hinh -> mo app ben duoi. Video con chay tiep (bong van lao toi) trong luc app hien ra. */
const COVER = 92 / 60
const PUSH = 49 / 92 // luc may quay trong video bat dau lao toi (ti le cua COVER; entrance.py: N0)
/** Canh thuong hieu (landing.css), giay tinh tu dau video: chop va cham + nen toi phu len bong -> duong ham -> logo + ten -> khau hieu -> giu -> mo sang app */
const BRAND = 1.73
const LEAVE = 4
const DARK_MS = 220
const EXIT_MS = 300
const DIM_MS = 160 // trang dang cuon xuong: toi man hinh truoc, roi moi ve hero de phat video
const EDGE = 40 // px: mep video lo it hon chung nay thi khong nhin ra (nen san hai ben toi nhu nhau)
const FADED = 0.19 // giay cua video: luc nay video da hien xong (landing.css: 180 ms)

/** Tai tron video (khong dung range request) -> phat ngay khi bam. */
export async function loadKick(narrow) {
  loadStage()
  const res = await fetch(narrow ? SRC.narrow : SRC.wide, { priority: 'low' })
  if (!res.ok) throw new Error('kick')
  const url = URL.createObjectURL(await res.blob())
  const video = document.createElement('video')
  video.muted = true
  video.defaultMuted = true
  video.playsInline = true
  video.disablePictureInPicture = true
  video.preload = 'auto'
  video.src = url
  return {
    video,
    release() {
      video.removeAttribute('src')
      video.load()
      URL.revokeObjectURL(url)
    },
  }
}

/** Dat khung video len hero, trung khit voi anh; mep nao nam lo trong man hinh thi lam mem. Tra ve transform theo tien do 0-1 cua doan lao toi. */
function place(video, figure, narrow) {
  const box = figure.getBoundingClientRect()
  const k = box.height / 939
  const left = box.left - (FRAME.x + (narrow ? NARROW_X : 0)) * k
  const top = box.top - FRAME.y * k
  const w = FRAME.w * k
  const h = FRAME.h * k * (narrow ? 1 : TALL)
  const vw = document.documentElement.clientWidth
  const vh = window.innerHeight
  Object.assign(video.style, { left: `${left}px`, top: `${top}px`, width: `${w}px`, height: `${h}px` })
  // Mat na lam rot khung hinh tren video lon -> chi dung khi mep lo ro, va chi theo MOT chieu
  const mask = narrow
    ? 'linear-gradient(transparent, #000 9%, #000 91%, transparent)'
    : left > EDGE || left + w < vw - EDGE ? 'linear-gradient(90deg, transparent, #000 7%, #000 96%, transparent)' : ''
  video.style.webkitMaskImage = mask
  video.style.maskImage = mask
  const fit = (dx, dy, s) => ({ at: (e) => `translate(${dx * e}px, ${dy * e}px) scale(${1 + (s - 1) * e})` })
  // Man hinh rong: may quay da lao vao bong ngay trong video (luc COVER toan la bong) -> chi phong them cho vua man hinh
  if (!narrow) return fit(vw / 2 - (left + w / 2), vh / 2 - (top + h / 2), Math.max(vw / w, vh / h))
  // Di dong: vung nhin (nua cao = half) phai nam tron trong qua bong -> bong phu kin man hinh, ke ca man hinh doc
  let half = 460
  let y = 0
  do {
    half -= 4
    y = Math.max(BALL.y, half + BALL.top)
  } while (half > 40 && Math.hypot((half * vw) / vh, y - BALL.y + half) > BALL.r)
  const s = Math.max(1, vh / 2 / (half * k))
  const dx = vw / 2 - (left + w / 2) - s * (BALL.x - FRAME.w / 2) * k
  const dy = vh / 2 - (top + h / 2) - s * (y - FRAME.h / 2) * k
  return fit(dx, dy, s)
}

/**
 * Phat chuyen canh. onArrive goi DUNG MOT LAN: luc bong phu kin man hinh, hoac ngay khi video khong phat duoc.
 * Tra ve cancel(): go lop phu, KHONG goi onArrive (trang gioi thieu bi go giua chung, vd bao tri bat len).
 */
export function playKick({ video, release }, { figure, narrow, slogan, onArrive }) {
  const layer = document.createElement('div')
  layer.className = 'ft-kick'
  layer.setAttribute('aria-hidden', 'true')
  const hero = figure.closest('section')
  const scene = brandScene(figure.closest('.ft-land')?.querySelector('.ft-navbar-brand'), slogan)
  const shade = document.createElement('div')
  shade.className = 'ft-kick-shade'
  const flash = document.createElement('div')
  flash.className = 'ft-kick-flash'
  layer.append(shade, video, scene, flash)
  let zoom = null
  const root = document.getElementById('root')
  const hold = (e) => e.preventDefault() // khong cuon trang ben duoi: khung video dang khop voi hero
  layer.addEventListener('wheel', hold, { passive: false })
  layer.addEventListener('touchmove', hold, { passive: false })
  let done = false
  let frame = 0
  let timer = 0
  let move = null
  let entering = 0
  /** Phong to theo dung khung video dang hien (khong theo nhip man hinh 120-144 Hz): nhe GPU, bong va khung luon khop */
  const follow = (now, meta) => {
    if (done) return
    move.currentTime = meta.mediaTime * 1000
    video.requestVideoFrameCallback(follow)
  }
  const clear = () => {
    done = true
    cancelAnimationFrame(frame)
    clearTimeout(timer)
    video.removeEventListener('error', arrive)
  }
  const remove = () => {
    if (root) root.inert = false
    layer.remove()
    figure.classList.remove('is-kicked')
    release()
  }
  function arrive() {
    if (done) return
    clear()
    if (!layer.classList.contains('is-on')) {
      onArrive()
      remove()
      return
    }
    // Bong da phu kin: vao dung vi tri cuoi, bo mat na (khong de app lo qua mep mo), roi moi doi trang o ben duoi
    if (move) move.currentTime = COVER * 1000
    video.style.webkitMaskImage = ''
    video.style.maskImage = ''
    const covered = video.currentTime >= COVER - 0.02
    const wait = covered ? Math.max(0, (BRAND - video.currentTime) * 1000) : 0
    layer.style.setProperty('--brand-at', `${Math.round(wait)}ms`)
    layer.classList.add('is-brand')
    // Canh thuong hieu chay tren compositor truoc, roi app moi dung ben duoi (song song). Video dung giua chung: doi nen toi phu kin da.
    entering = setTimeout(onArrive, covered ? 34 : DARK_MS + 20)
    setTimeout(() => {
      if (root) root.inert = false
      layer.classList.add('is-leaving')
      setTimeout(remove, EXIT_MS + 60)
    }, wait + (LEAVE - BRAND) * 1000)
  }
  const watch = () => {
    // Mep tren video mo dan -> khong an cau thu tinh thi toc cua anh tinh hien xuyen qua
    if (video.currentTime >= FADED) figure.classList.add('is-kicked')
    if (video.ended || video.currentTime >= COVER + 0.01) arrive()
    else frame = requestAnimationFrame(watch)
  }
  const begin = () => {
    if (done || layer.classList.contains('is-on')) return
    layer.classList.add('is-on')
    const ms = COVER * 1000
    clearTimeout(timer)
    timer = setTimeout(arrive, ms + 500) // video dung giua chung / the bi an: van vao app
    frame = requestAnimationFrame(watch)
    // Khung hinh troi LIEN TUC den vi tri cuoi (nhay tung nac = giat ngay truoc khi bong phu kin).
    // Di dong: dua khung ve giua som vi bong nam ngoai mep trai hero. Man hinh rong: cung duong cong voi phan lao toi co san trong video.
    move = video.animate(narrow
      ? [
        { transform: zoom.at(0), offset: 0 },
        { transform: zoom.at(0), offset: 0.283, easing: 'cubic-bezier(0.5, 0, 0.6, 0.8)' },
        { transform: zoom.at(1), offset: 1 },
      ]
      : Array.from({ length: 24 }, (_, i) => ({ offset: i / 23, transform: zoom.at(Math.max(0, (i / 23 - PUSH) / (1 - PUSH)) ** 2.2) })),
    { duration: ms, fill: 'forwards' })
    if (video.requestVideoFrameCallback) {
      move.pause()
      video.requestVideoFrameCallback(follow)
    }
  }

  if (root) root.inert = true // ban phim cung khong bam duoc nut khac trong luc chuyen canh
  document.body.append(layer)
  const start = () => {
    zoom = place(video, figure, narrow)
    layer.style.setProperty('--kick-floor', `${Math.round(hero.getBoundingClientRect().bottom)}px`)
    video.addEventListener('error', arrive)
    timer = setTimeout(arrive, START_MS)
    if (video.requestVideoFrameCallback) video.requestVideoFrameCallback(begin)
    else video.addEventListener('timeupdate', begin, { once: true })
    video.play().catch(arrive)
  }
  // Hero khong con nam gon trong man hinh -> toi dan, ve dau trang, roi phat dung canh nhu o hero
  const top = hero.getBoundingClientRect().top
  if (top > -0.25 * window.innerHeight) start()
  else {
    layer.classList.add('is-far')
    timer = setTimeout(() => {
      window.scrollTo({ top: 0, behavior: 'instant' })
      start()
      figure.classList.add('is-kicked') // sau khi da do vi tri. Khung dau cua video co san cau thu: khong danh thuc lop nuoc
    }, DIM_MS)
  }

  return () => {
    clearTimeout(entering) // bao tri bat dung luc nay: khong vao app nua (da vao roi thi vo hai)
    if (done) return
    clear()
    remove()
  }
}
