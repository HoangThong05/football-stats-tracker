import { useId, useState } from 'react'
import { ART_MOBILE_MEDIA, STADIUM } from '../stadiumArt'

/**
 * San van dong phia sau toan trang (Phase 8 "Stadium Elite").
 *
 * Tu ve hoan toan bang SVG/CSS (khong anh, khong thu vien, khong request): khan dai + mai che,
 * hai cot den pha, vet sang den pha, mat san phoi canh (vach voi, soc co) va quang sang khi quyen.
 * Mau doc tu token --ft-stage-* nen tu doi theo theme sang/toi.
 *
 * Lop (position:fixed, z-index:-1, khong an chuot):
 *   .ft-stage-sky    nen chuyen mau (tinh)
 *   .ft-stage-haze   2 quang sang teal / cham troi rat cham (transform)
 *   .ft-stage-arena  khan dai, cot den, mat san (SVG tinh)
 *   .ft-stage-beams  vet sang den pha "tho" nhe (opacity)
 *   .ft-stage-vignette  toi dan ra mep (tinh)
 * Hieu ung chi dung transform/opacity; tam dung khi tab bi an; tat han khi giam chuyen dong (CSS).
 * Hinh hoc mat san: phoi canh that cua san 105 x 68 m, tinh mot lan (xem docs/ui/DESIGN_SYSTEM.md §25).
 *
 * Phase 8 (ban tinh chinh, owner 2026-12-23): lop duoi cung la MOT anh san van dong ban dem (STADIUM, dung chung,
 * KHONG doi theo giai, KHONG trung anh cau thu). Doi giai chi doi mau anh sang (--ft-stage-tint, chuyen 450ms).
 *   - Chi tai anh khi `league` co gia tri (App chi truyen sau khi biet trang thai bao tri) -> man bao tri khong tai anh.
 *   - Anh loi / chua tai -> san SVG o tren van hien day du (du phong). Co anh -> SVG an, giu den pha tinh.
 *   - KHONG co chuyen dong lien tuc hay theo con tro: nen dung yen khi doc / cuon.
 */


const PITCH_LINES =
  'M259.2 440L1340.8 440M-402.2 1000L2002.2 1000M259.2 440L-402.2 1000M1340.8 440L2002.2 1000M800 440L800 1000' +
  'M930 613.7L930.6 622.3L929 630.9L925 639.4L918.7 647.7L910 655.6L899.1 662.9L886.1 669.4L871.3 675L854.9 679.5' +
  'L837.3 682.9L818.9 684.9L800 685.6L781.1 684.9L762.7 682.9L745.1 679.5L728.7 675L713.9 669.4L700.9 662.9L690 655.6' +
  'L681.3 647.7L675 639.4L671 630.9L669.4 622.3L670 613.7L672.8 605.4L677.7 597.5L684.4 590L692.9 583.1L702.9 576.8' +
  'L714.3 571.2L726.8 566.4L740.3 562.4L754.5 559.3L769.4 557L784.6 555.7L800 555.2L815.4 555.7L830.6 557L845.5 559.3' +
  'L859.7 562.4L873.2 566.4L885.7 571.2L897.1 576.8L907.1 583.1L915.6 590L922.3 597.5L927.2 605.4L930 613.7Z' +
  'M191.1 497.7L382.4 497.7L139.9 797.1L-162.6 797.1M123.2 555.2L194.1 555.2L56.1 685.7L-30.9 685.7' +
  'M327.1 566.1L339.3 574.1L346.5 583.9L348.1 595.4L343.9 608.2L333.6 621.7L317.2 635.5L295.2 648.8L268.4 661L253.5 666.5' +
  'M1408.9 497.7L1217.6 497.7L1460.1 797.1L1762.6 797.1M1476.8 555.2L1405.9 555.2L1543.9 685.7L1630.9 685.7' +
  'M1272.9 566.1L1260.7 574.1L1253.5 583.9L1251.9 595.4L1256.1 608.2L1266.4 621.7L1282.8 635.5L1304.8 648.8L1331.6 661L1346.5 666.5'

const PITCH_STRIPES =
  'M259.2 440L367.4 440L-161.8 1000L-402.2 1000Z M475.5 440L583.7 440L319.1 1000L78.6 1000Z ' +
  'M691.9 440L800 440L800 1000L559.5 1000Z M908.1 440L1016.3 440L1280.9 1000L1040.5 1000Z ' +
  'M1124.5 440L1232.6 440L1761.8 1000L1521.3 1000Z'

/* Hang ghe khan dai: cang gan mat san cang thua (phoi canh) */
const STAND_ROWS = [176, 199, 224, 252, 283, 317, 354, 394]
  .map((y) => `M-100 ${y}Q800 ${y - 42} 1700 ${y}`)
  .join('')

/* Loi di giua cac khu khan dai: duong xien hoi qui ve tam */
const STAND_AISLES = [-60, 150, 360, 570, 1030, 1240, 1450, 1660]
  .map((x) => `M${x} 150L${x + (800 - x) * 0.08} 424`)
  .join('')

function Tower({ x, glowId }) {
  const lamps = []
  for (let r = 0; r < 2; r += 1) {
    for (let c = 0; c < 5; c += 1) {
      lamps.push(<circle key={`${r}-${c}`} cx={x - 44 + c * 22} cy={56 + r * 20} r="5" className="ft-stage-lamp" />)
    }
  }
  return (
    <g className="ft-stage-tower">
      <circle cx={x} cy={66} r="150" fill={`url(#${glowId})`} />
      <rect x={x - 3} y="86" width="6" height="356" className="ft-stage-mast" />
      <rect x={x - 58} y="40" width="116" height="52" rx="5" className="ft-stage-panel" />
      {lamps}
    </g>
  )
}

export default function PitchBackdrop({ league }) {
  const [photo, setPhoto] = useState('loading')
  const hasArt = photo === 'ready'
  const uid = useId().replace(/:/g, '')
  const glow = `ft-stage-glow-${uid}`
  const beam = `ft-stage-beam-${uid}`
  const board = `ft-stage-board-${uid}`

  return (
    <div className={hasArt ? 'ft-stage has-art' : 'ft-stage'} data-league={league || undefined} aria-hidden="true">
      {league && photo !== 'error' && (
        <picture className="ft-stage-photos">
          <source media={ART_MOBILE_MEDIA} srcSet={STADIUM.mobile} />
          <img
            className={hasArt ? 'ft-stage-photo is-ready' : 'ft-stage-photo'}
            src={STADIUM.desktop}
            alt=""
            decoding="async"
            /* Nen trang nhuong bang thong cho anh khoi tom tat giai (phan tu LCP) - React 18: thuoc tinh viet thuong */
            fetchpriority="low"
            onLoad={() => setPhoto('ready')}
            onError={() => setPhoto('error')}
          />
        </picture>
      )}
      <div className="ft-stage-grade" />
      <div className="ft-stage-haze ft-stage-haze-a" />
      <svg className="ft-stage-arena" viewBox="0 -130 1600 1000" preserveAspectRatio="xMidYMin slice" focusable="false">
        <defs>
          <radialGradient id={glow}>
            <stop offset="0" className="ft-stage-glow-in" />
            <stop offset="1" className="ft-stage-glow-out" />
          </radialGradient>
          <linearGradient id={board} x1="0" x2="1" y1="0" y2="0">
            <stop offset="0" className="ft-stage-board-a" />
            <stop offset="0.5" className="ft-stage-board-b" />
            <stop offset="1" className="ft-stage-board-a" />
          </linearGradient>
        </defs>
        <path d="M-100 150Q800 104 1700 150L1700 440L-100 440Z" className="ft-stage-stand-mass" />
        <path d={STAND_ROWS} className="ft-stage-stand-rows" />
        <path d={STAND_AISLES} className="ft-stage-stand-rows" />
        <path d="M-100 0L1700 0L1700 118Q800 70 -100 118Z" className="ft-stage-roof" />
        <path d="M-100 118Q800 70 1700 118" className="ft-stage-roof-edge" />
        <rect x="150" y="424" width="1300" height="13" rx="2" fill={`url(#${board})`} />
        <path d={PITCH_STRIPES} className="ft-stage-turf" />
        <path d={PITCH_LINES} className="ft-stage-lines" />
        <circle cx="800" cy="613.7" r="4" className="ft-stage-spot" />
        <Tower x={110} glowId={glow} />
        <Tower x={1490} glowId={glow} />
      </svg>
      <div className="ft-stage-beams">
        <svg viewBox="0 -130 1600 1000" preserveAspectRatio="xMidYMin slice" focusable="false">
          <defs>
            <linearGradient id={beam} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0" className="ft-stage-beam-in" />
              <stop offset="1" className="ft-stage-beam-out" />
            </linearGradient>
          </defs>
          <polygon points="64,92 156,92 1000,1000 300,1000" fill={`url(#${beam})`} />
          <polygon points="1444,92 1536,92 1300,1000 600,1000" fill={`url(#${beam})`} />
        </svg>
      </div>
      <div className="ft-stage-vignette" />
    </div>
  )
}
