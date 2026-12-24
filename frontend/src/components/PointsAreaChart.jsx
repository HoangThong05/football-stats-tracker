import { useTranslation } from 'react-i18next'

/** Buoc chia truc dep (1, 2, 5, 10, 20...) de co khoang 2-4 vach, luon la so nguyen. */
function niceStep(max) {
  const raw = Math.max(max / 3, 1)
  const pow = 10 ** Math.floor(Math.log10(raw))
  return [1, 2, 5, 10].map((k) => k * pow).find((s) => s >= raw)
}

/**
 * Bieu do VUNG tong diem tich luy.
 *
 * @param {number[]} points diem tung du doan da cham, theo thu tu cu -> moi.
 *                          Ham tu cong don thanh duong tich luy.
 * @param {string} startLabel, endLabel nhan truc X (vd ngay dau / ngay cuoi); bo trong -> "Luot 1" / "Luot n"
 *
 * Dung chung cho ho so cua chinh minh va ho so cong khai cua nguoi khac.
 * SVG keo gian theo be ngang; moi chu va cham deu la HTML de khong bi meo theo.
 */
export default function PointsAreaChart({ points, ariaLabel, startLabel, endLabel }) {
  const { t } = useTranslation()
  let running = 0
  const cumulative = points.map((p) => {
    running += p
    return running
  })
  const total = running
  const n = cumulative.length
  const step = niceStep(total)
  const top = Math.max(Math.ceil(total / step), 1) * step
  const ticks = Array.from({ length: top / step + 1 }, (_, i) => i * step)

  // Toa do theo % cua vung ve (viewBox 100 x 100)
  const x = (i) => (n === 1 ? 50 : (i / (n - 1)) * 100)
  const y = (v) => 100 - (v / top) * 100
  const line = `M ${cumulative.map((v, i) => `${x(i)} ${y(v)}`).join(' L ')}`
  const area = `${line} L ${x(n - 1)} 100 L ${x(0)} 100 Z`
  const summary = t('predictions:myp.chart_points_summary', { n: n, total: total })

  return (
    <div className="ft-area-chart" role="img" aria-label={`${ariaLabel}: ${summary}`}>
      <div className="ft-area-plot">
        {ticks.map((v) => (
          <span key={v} className="ft-area-tick" style={{ top: `${y(v)}%` }}>
            <span className="ft-num">{v}</span>
          </span>
        ))}
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="ft-area-svg" aria-hidden="true">
          <path className="ft-area-fill" d={area} />
          <path className="ft-area-line" d={line} vectorEffect="non-scaling-stroke" />
        </svg>
        <span className="ft-area-end" style={{ left: `${x(n - 1)}%`, top: `${y(total)}%` }} />
      </div>
      <div className="ft-area-xaxis">
        <span>{startLabel || t('predictions:myp.chart_first')}</span>
        <span>{endLabel || t('predictions:myp.chart_last', { n: n })}</span>
      </div>
    </div>
  )
}
