import { useId } from 'react'

/*
 * Qua bong thuong hieu tren header - SVG tu ve, thay cho qua bong Three.js cu.
 *
 * Qua bong 26px ma phai tai ca thu vien 3D (~151 kB gzip) ngay luc mo trang la qua dat.
 * Ban SVG nay nang vai tram byte, ve ngay khung dau, khong can WebGL.
 *
 * Hoa van: 1 ngu giac den o giua + 5 ngu giac o vien (bi vanh tron cat bot), noi bang
 * duong may - dung bo cuc cua qua bong da co dien nhin thang. Toa do tinh MOT lan luc
 * nap module, khong tinh lai moi lan ve.
 */
const C = 16
const deg = (d) => (d * Math.PI) / 180
const pt = (r, a) => [C + r * Math.cos(deg(a)), C + r * Math.sin(deg(a))]
const fmt = (p) => p.map((n) => n.toFixed(2)).join(' ')
const polygon = (cx, cy, r, rot) =>
  Array.from({ length: 5 }, (_, k) => {
    const a = deg(rot + k * 72)
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)]
  })
const toPath = (pts) => `M${pts.map(fmt).join('L')}Z`

const VERTEX_ANGLES = [-90, -18, 54, 126, 198]
const CENTER = polygon(C, C, 4.4, -90)
const OUTER = VERTEX_ANGLES.map((a) => {
  const [cx, cy] = pt(14.3, a)
  // dinh cua ngu giac ngoai chi vao tam qua bong
  return polygon(cx, cy, 3.9, a + 180)
})
// Duong may: tu moi dinh ngu giac giua ra dinh gan nhat cua ngu giac vien,
// va giua hai ngu giac vien ke nhau (vien cua cac o luc giac).
const SEAMS = [
  ...VERTEX_ANGLES.map((a, k) => `M${fmt(CENTER[k])}L${fmt(OUTER[k][0])}`),
  ...OUTER.map((p, k) => `M${fmt(p[1])}L${fmt(OUTER[(k + 1) % 5][4])}`),
].join('')

export default function FootballMark({ size = 26, className = '' }) {
  const uid = useId().replace(/:/g, '')
  const clip = `ft-ball-clip-${uid}`
  const shade = `ft-ball-shade-${uid}`
  return (
    <svg
      className={`ft-football-mark ${className}`.trim()}
      width={size}
      height={size}
      viewBox="0 0 32 32"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <clipPath id={clip}>
          <circle cx="16" cy="16" r="14.6" />
        </clipPath>
        <radialGradient id={shade} cx="0.36" cy="0.3" r="0.8">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0" />
          <stop offset="0.7" stopColor="#0b1d14" stopOpacity="0.06" />
          <stop offset="1" stopColor="#0b1d14" stopOpacity="0.32" />
        </radialGradient>
      </defs>
      <g className="ft-football-mark-spin">
        <circle cx="16" cy="16" r="14.6" fill="var(--ft-ball-face, #f7faf8)" />
        <g clipPath={`url(#${clip})`} fill="var(--ft-ball-ink, #15201a)">
          <path d={toPath(CENTER)} />
          {OUTER.map((p, k) => (
            <path key={k} d={toPath(p)} />
          ))}
          <path d={SEAMS} fill="none" stroke="var(--ft-ball-ink, #15201a)" strokeWidth="0.8" strokeLinecap="round" />
        </g>
      </g>
      <circle cx="16" cy="16" r="14.6" fill={`url(#${shade})`} />
      <circle cx="16" cy="16" r="14.6" fill="none" stroke="var(--ft-ball-ink, #15201a)" strokeWidth="1.1" />
    </svg>
  )
}
