import { useEffect, useState } from 'react'
import { API_BASE, authHeaders } from '../api'
import { useTranslation } from '../i18n'
import EmptyState from './EmptyState'
import PointsAreaChart from './PointsAreaChart'

/**
 * Bieu do tong diem tich luy cua CHINH MINH.
 * @param history danh sach /predictions/mine ma trang cha DA tai (trang Lich su) -> khong goi lai API;
 *                bo trong (trang Ho so) -> tu tai theo token.
 */
export default function PredictionPointsChart({ token, history: loaded }) {
  const { t } = useTranslation()
  const [own, setOwn] = useState([])
  const history = loaded ?? own

  useEffect(() => {
    if (loaded) return
    if (!token) {
      setOwn([])
      return
    }
    fetch(`${API_BASE}/predictions/mine`, { headers: authHeaders(token) })
      .then((res) => (res.ok ? res.json() : []))
      .then((data) => setOwn(data))
      .catch(() => setOwn([]))
  }, [token, loaded])

  // Diem tung du doan da cham, cu -> moi
  const scored = [...history]
    .filter((h) => h.points != null)
    .sort((a, b) => new Date(a.utcDate) - new Date(b.utcDate))
  const points = scored.map((h) => h.points)

  // Chua du doan tran nao: man hinh chua no da co thong bao rieng
  if (history.length === 0) return null

  // Duoi 3 diem du lieu thi duong ke chua thanh hinh -> noi ro con thieu gi thay vi an lang le
  if (points.length < 3) {
    return (
      <div className="mb-3">
        <EmptyState icon="history">{t('myp_chart_need_more').replace('{n}', points.length)}</EmptyState>
      </div>
    )
  }

  const dayOf = (h) => {
    const d = new Date(h.utcDate)
    return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`
  }

  const total = points.reduce((sum, p) => sum + p, 0)

  return (
    <div className="ft-card p-3 mb-3">
      <div className="fw-semibold mb-1">{t('myp_chart_points_title')}</div>
      <PointsAreaChart
        points={points}
        ariaLabel={t('myp_chart_points_title')}
        startLabel={dayOf(scored[0])}
        endLabel={dayOf(scored[scored.length - 1])}
      />
      <div className="text-secondary small mt-2">
        {t('myp_points_cumulative_total')}{' '}
        <strong className="text-body ft-num">{total} {t('myp_points_suffix')}</strong>
      </div>
    </div>
  )
}
