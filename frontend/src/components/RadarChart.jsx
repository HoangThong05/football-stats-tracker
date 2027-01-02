/**
 * Bieu do radar bang SVG thuan, khong dung thu vien ngoai (giong BarChart).
 *
 * Moi chuoi du lieu la mot da giac. Gia tri truyen vao PHAI da chuan hoa ve 0..1;
 * viec chuan hoa de ben goi lo, vi chi ben do moi biet lay moc so sanh o dau.
 *
 * Ro chuot vao dinh: tooltip <title> cua trinh duyet (vung bat rong hon cham). Cam ung va ban phim khong co tooltip
 * -> ben goi hien cung so lieu do trong bang "Xem so lieu tung truc" ngay duoi hinh.
 *
 * Hinh hoc (F-61): goc toa do o tam; khung hinh tinh tu CHINH cac nhan, nen nhan khong bao gio bi cat va khong thua
 * le. Nhan dai xuong dong -> hinh lon hon tren dien thoai. Nhan qua dai chi lam hinh nho lai, khong tran.
 *
 * @param {{key: string, label: string}[]} axes
 * @param {{name: string, color: string, values: number[], raw: string[]}[]} series
 */
const RADIUS = 92
const LABEL_GAP = 12
const LINE = 15 // cao mot dong nhan, di cung co chu 13px cua .ft-radar-label
const CHAR = 8 // be ngang trung binh mot chu o co do (uoc hoi du)
const MAX_SCALE = 1.08 // phong to toi da: nhan ~14px, hinh khong to dan theo man hinh
const WRAP_AT = 10 // nhan dai hon ngan nay chu thi xuong dong o khoang trang
const RINGS = [0.25, 0.5, 0.75, 1]

/** Goc cua truc thu i. Tru PI/2 de truc dau tien chi thang len tren. */
function angleOf(i, total) {
  return -Math.PI / 2 + (i * 2 * Math.PI) / total
}

export function pointAt(ratio, i, total) {
  const a = angleOf(i, total)
  return [RADIUS * ratio * Math.cos(a), RADIUS * ratio * Math.sin(a)]
}

function polygonPoints(values, total) {
  return values.map((v, i) => pointAt(v, i, total).join(',')).join(' ')
}

/** "Hieu suat thang" -> ["Hieu suat", "thang"]. Khong cat giua tu. */
function wrapLabel(label) {
  const lines = []
  for (const word of label.split(' ')) {
    const last = lines.length - 1
    if (last >= 0 && `${lines[last]} ${word}`.length <= WRAP_AT) lines[last] += ` ${word}`
    else lines.push(word)
  }
  return lines
}

/** Vi tri nhan truc thu i, canh chan chu theo phia de khong de len da giac. */
export function placeLabel(label, i, total) {
  const a = angleOf(i, total)
  const cos = Math.cos(a)
  const lines = wrapLabel(label)
  const x = (RADIUS + LABEL_GAP) * cos
  // Tam khoi chu: nhan nhieu dong duoc day them ra ngoai theo chieu doc
  const y = (RADIUS + LABEL_GAP + ((lines.length - 1) * LINE) / 2) * Math.sin(a)
  const anchor = Math.abs(cos) < 0.3 ? 'middle' : cos > 0 ? 'start' : 'end'
  const width = Math.max(...lines.map((l) => l.length)) * CHAR
  return {
    lines, x, anchor,
    top: y - (lines.length * LINE) / 2,
    bottom: y + (lines.length * LINE) / 2,
    reach: Math.abs(x) + (anchor === 'middle' ? width / 2 : width),
  }
}

export default function RadarChart({ axes, series, ariaLabel }) {
  const n = axes.length
  if (n < 3) return null

  const labels = axes.map((axis, i) => placeLabel(axis.label, i, n))
  const half = Math.max(RADIUS, ...labels.map((l) => l.reach)) + 2
  const top = Math.min(...labels.map((l) => l.top))
  const bottom = Math.max(...labels.map((l) => l.bottom))

  const vertices = series.flatMap((s, k) =>
    s.values.map((v, i) => {
      const [cx, cy] = pointAt(v, i, n)
      return { key: `${k}-${axes[i].key}`, cx, cy, color: s.color, title: `${s.name} — ${axes[i].label}: ${s.raw[i]}` }
    }),
  )

  return (
    <svg
      className="ft-radar"
      viewBox={`${-half} ${top} ${half * 2} ${bottom - top}`}
      style={{ maxWidth: `${Math.round(half * 2 * MAX_SCALE)}px` }}
      role="img"
      aria-label={ariaLabel}
    >
      {/* Luoi nen: cac vong da giac dong tam */}
      {RINGS.map((r) => (
        <polygon
          key={r}
          className="ft-radar-grid"
          points={polygonPoints(Array(n).fill(r), n)}
        />
      ))}

      {/* Nan hoa tu tam ra tung truc */}
      {axes.map((axis, i) => {
        const [x, y] = pointAt(1, i, n)
        return <line key={axis.key} className="ft-radar-spoke" x1={0} y1={0} x2={x} y2={y} />
      })}

      {/* Da giac cua tung doi. Ve truoc nhan de nhan luon nam tren cung */}
      {series.map((s, k) => (
        <polygon
          key={k}
          className="ft-radar-area"
          points={polygonPoints(s.values, n)}
          style={{ '--ft-radar-color': s.color }}
        />
      ))}

      {/* Dinh: tooltip gia tri THAT (chua chuan hoa). Vung bat nam duoi moi cham de cham nao cung tro dung doi cua no */}
      {vertices.map((v) => (
        <circle key={v.key} className="ft-radar-hit" cx={v.cx} cy={v.cy} r="10">
          <title>{v.title}</title>
        </circle>
      ))}
      {vertices.map((v) => (
        <circle key={v.key} className="ft-radar-dot" cx={v.cx} cy={v.cy} r="3.5" style={{ '--ft-radar-color': v.color }}>
          <title>{v.title}</title>
        </circle>
      ))}

      {labels.map((l, i) => (
        <text key={axes[i].key} className="ft-radar-label" textAnchor={l.anchor}>
          {l.lines.map((line, k) => (
            <tspan key={k} x={l.x} y={l.top + LINE * (k + 0.5)} dominantBaseline="central">{line}</tspan>
          ))}
        </text>
      ))}
    </svg>
  )
}
