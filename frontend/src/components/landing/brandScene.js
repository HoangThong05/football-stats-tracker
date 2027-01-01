/*
 * Canh thuong hieu cuoi chuyen canh cu sut (kickTransition.js): chop va cham -> duong ham san van dong sang dan tu bong toi ->
 * logo + ten bat anh den pha, vet sang quet qua mat chu -> khau hieu -> giu -> mo sang app. Moc thoi gian: landing.css (--brand-at).
 * Hai anh nen la ban da duyet, dung nguyen ven. Chi opacity / transform chay -> van muot khi app dang dung ben duoi; chu la SVG ve mot lan.
 */
const STAGE = { wide: '/images/landing/stadium-tunnel-1672.webp', tall: '/images/landing/stadium-tunnel-941.webp' }
const isTall = () => window.matchMedia('(max-aspect-ratio: 1/1)').matches

let photo = null

/** Tai va giai ma san anh nen + phong chu cung luc voi video. Khong kip thi canh van chay tren nen toi / phong du phong. */
export function loadStage() {
  const src = isTall() ? STAGE.tall : STAGE.wide
  if (photo?.getAttribute('src') !== src) {
    photo = new Image()
    photo.alt = ''
    photo.fetchPriority = 'low'
    photo.src = src
  }
  photo.decode().catch(() => {})
  document.fonts?.load('700 100px "Barlow Condensed Title"').catch(() => {})
}

/** Man hinh ngang: mot dong. Man hinh doc: hai dong can nhau. len = be ngang co dinh -> cac lop chu chong khit */
const WIDE = { h: 104, lines: [{ y: 84, size: 91, len: 980 }] }
const TALL = { h: 274, lines: [{ y: 116, size: 150, len: 976 }, { y: 250, size: 150, len: 660 }] }

const text = ({ lines }, attrs) => lines.map((l, i) =>
  `<text x="500" y="${l.y}" font-size="${l.size}" textLength="${l.len}" text-anchor="middle" data-line="${i}" ${attrs(i)}></text>`).join('')
const svg = (box, body) => `<svg viewBox="0 0 1000 ${box.h}" focusable="false">${body}</svg>`
const gradient = (id, { y, size }, stops) => `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="${y - size * 0.7}" y2="${y}">
  ${stops.map(([at, color]) => `<stop offset="${at}" stop-color="${color}"/>`).join('')}</linearGradient>`

/** Lop 1: chu con nguoc sang - than thep toi, mep duoi bat anh xanh bang cua den pha, bong do mem va sau */
const backlit = (box) => svg(box, `<defs>
    ${box.lines.map((l, i) => gradient(`ft-kick-dark-${i}`, l, [[0, '#0c1520'], [0.6, '#22313f'], [1, '#54758c']])
      + gradient(`ft-kick-edge-${i}`, l, [[0, '#33465a'], [0.55, '#6f98b5'], [1, '#c9ecff']])).join('')}
    <filter id="ft-kick-drop" x="-10%" y="-40%" width="120%" height="200%"><feGaussianBlur stdDeviation="9"/></filter>
    <filter id="ft-kick-near" x="-10%" y="-40%" width="120%" height="200%"><feGaussianBlur stdDeviation="2.5"/></filter>
  </defs>
  <g filter="url(#ft-kick-drop)" transform="translate(0 14)" opacity=".9">${text(box, () => 'fill="#00050c"')}</g>
  <g filter="url(#ft-kick-near)" transform="translate(0 4)" opacity=".8">${text(box, () => 'fill="#00050c"')}</g>
  <g transform="translate(0 1.6)">${text(box, (i) => `fill="url(#ft-kick-edge-${i})"`)}</g>
  ${text(box, (i) => `fill="url(#ft-kick-dark-${i})"`)}`)

/** Lop 2: titan satin - chuyen sac em, khoi nhe o mep (anh sang diem tu duoi len), hai vung sang an theo hai cum den pha */
const titanium = (box) => svg(box, `<defs>
    ${box.lines.map((l, i) => gradient(`ft-kick-satin-${i}`, l, [[0, '#74838f'], [0.34, '#a3b0bb'], [0.7, '#d3dce3'], [1, '#f1f7fb']])).join('')}
    <radialGradient id="ft-kick-flood-l" gradientUnits="userSpaceOnUse" cx="215" cy="${box.h + 30}" r="${box.h + 190}"><stop offset="0" stop-color="#e9f8ff" stop-opacity=".7"/><stop offset=".5" stop-color="#b5dff8" stop-opacity=".24"/><stop offset="1" stop-color="#9fd2f2" stop-opacity="0"/></radialGradient>
    <radialGradient id="ft-kick-flood-r" href="#ft-kick-flood-l" gradientUnits="userSpaceOnUse" cx="785" cy="${box.h + 30}" r="${box.h + 190}"/>
    <filter id="ft-kick-form" x="-2%" y="-10%" width="104%" height="120%" color-interpolation-filters="sRGB">
      <feGaussianBlur in="SourceAlpha" stdDeviation="2.6" result="soft"/>
      <feSpecularLighting in="soft" surfaceScale="2" specularConstant=".5" specularExponent="22" lighting-color="#cfeeff" result="light"><fePointLight x="500" y="${box.h + 260}" z="230"/></feSpecularLighting>
      <feComposite in="light" in2="SourceAlpha" operator="in" result="lit"/>
      <feComposite in="SourceGraphic" in2="lit" operator="arithmetic" k1="0" k2=".97" k3=".26" k4="0"/>
    </filter>
  </defs>
  <g filter="url(#ft-kick-form)">${text(box, (i) => `fill="url(#ft-kick-satin-${i})"`)}</g>
  ${text(box, () => 'fill="url(#ft-kick-flood-l)"')}${text(box, () => 'fill="url(#ft-kick-flood-r)"')}`)

/** Bong cua chu tren san uot: lat nguoc, nhoe theo chieu doc nhu cac vet den co san trong anh */
const mirror = (box) => svg(box, `<defs><filter id="ft-kick-wet" x="-5%" y="-60%" width="110%" height="220%"><feGaussianBlur stdDeviation="11 34"/></filter></defs>
  <g filter="url(#ft-kick-wet)">${text(box, () => 'fill="#a9dcfa"')}</g>`)

/** source: thuong hieu tren thanh dieu huong (logo + ten lay tu do, khong viet lai). */
export function brandScene(source, slogan) {
  const tall = isTall()
  const box = tall ? TALL : WIDE
  const scene = document.createElement('div')
  scene.className = `ft-kick-brand${tall ? ' is-tall' : ''}`
  scene.innerHTML = `<div class="ft-kick-stage">
    <div class="ft-kick-plate"><div class="ft-kick-floods"></div><div class="ft-kick-mirror">${mirror(box)}</div></div>
    <div class="ft-kick-lockup">
      <div class="ft-kick-logo"></div>
      <div class="ft-kick-title">
        <div class="ft-kick-flare"></div>
        <div class="ft-kick-backlit">${backlit(box)}</div>
        <div class="ft-kick-face">${titanium(box)}</div>
        <div class="ft-kick-shine"><div>${svg(box, text(box, () => 'fill="#fff"'))}</div></div>
      </div>
      <p></p>
    </div>
  </div>`
  loadStage()
  scene.querySelector('.ft-kick-plate').prepend(photo)
  const ball = source?.querySelector('.ft-ball')
  if (ball) {
    const logo = scene.querySelector('.ft-kick-logo')
    logo.innerHTML = ball.outerHTML.replace(/ft-ball-(clip|shade)/g, 'ft-kick-ball-$1') // id rieng: ban goc bi go khi vao app
    logo.firstChild.append(document.createElement('i')) // vet bong quet qua mat kinh
  }
  const names = ['.ft-brand-l1', '.ft-brand-l2'].map((s) => source?.querySelector(s)?.textContent.trim().toUpperCase() ?? '')
  const lines = tall ? names : [names.join(' ')]
  scene.querySelectorAll('[data-line]').forEach((el) => { el.textContent = lines[el.dataset.line] })
  scene.querySelector('p').textContent = slogan
  return scene
}
