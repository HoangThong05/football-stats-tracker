import { placeLabel, pointAt } from '../RadarChart'

const RINGS = [0.25, 0.5, 0.75, 1]
const LINE = 15

/**
 * Radar 5 truc cua mot nguoi choi. Truc thieu du lieu (value null) van co cho nhung nan dut, khong co dinh va duong noi
 * DUNG LAI hai ben no: khong ve ve 0, khong to kin hinh nhu mot bo chi so du.
 */
export default function AbilityRadar({ axes, label }) {
  const n = axes.length
  const labels = axes.map((a, i) => placeLabel(a.label, i, n))
  const half = Math.max(...labels.map((l) => l.reach)) + 2
  const top = Math.min(...labels.map((l) => l.top))
  const bottom = Math.max(...labels.map((l) => l.bottom))
  const at = (i) => pointAt(axes[i].value / 100, i, n).join(',')
  const complete = axes.every((a) => a.value != null)
  const edges = axes.map((a, i) => [i, (i + 1) % n]).filter(([a, b]) => axes[a].value != null && axes[b].value != null)

  return (
    <svg className="ft-ability" viewBox={`${-half} ${top} ${half * 2} ${bottom - top}`} role="img" aria-label={label}>
      {RINGS.map((r) => (
        <polygon key={r} className="ft-ability-grid" points={axes.map((a, i) => pointAt(r, i, n).join(',')).join(' ')} />
      ))}
      {axes.map((a, i) => {
        const [x, y] = pointAt(1, i, n)
        return <line key={a.key} className={`ft-ability-spoke${a.value == null ? ' is-missing' : ''}`} x1="0" y1="0" x2={x} y2={y} />
      })}
      <g className="ft-ability-shape">
        {complete && <polygon className="ft-ability-area" points={axes.map((a, i) => at(i)).join(' ')} />}
        {edges.map(([a, b]) => <polyline key={a} className="ft-ability-edge" points={`${at(a)} ${at(b)}`} />)}
        {axes.map((a, i) => {
          if (a.value == null) return null
          const [cx, cy] = pointAt(a.value / 100, i, n)
          return <circle key={a.key} className="ft-ability-dot" cx={cx} cy={cy} r="3" />
        })}
      </g>
      {labels.map((l, i) => (
        <text key={axes[i].key} className={`ft-ability-label${axes[i].value == null ? ' is-missing' : ''}`} textAnchor={l.anchor}>
          {l.lines.map((line, k) => (
            <tspan key={k} x={l.x} y={l.top + LINE * (k + 0.5)} dominantBaseline="central">{line}</tspan>
          ))}
        </text>
      ))}
    </svg>
  )
}
