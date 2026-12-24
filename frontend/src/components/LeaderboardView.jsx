import { useEffect, useState } from 'react'
import { API_BASE, authHeaders } from '../api'
import { useTranslation } from '../i18n'
import Avatar from './Avatar'
import BadgeFlair from './BadgeFlair'
import EmptyState from './EmptyState'
import ErrorState from './ErrorState'
import Loading from './Loading'
import CountUp from './CountUp'
import Podium from './Podium'
import { Icon } from './icons'

/**
 * Moc dau (thu 2, 00:00) va cuoi (thu 2 tuan sau) cua tuan, theo MUI GIO nguoi xem.
 *
 * offset: 0 = tuan nay, -1 = tuan truoc... Tinh o frontend roi gui moc ISO len backend
 * (toISOString tu doi ve UTC) nen "tuan" khop voi lich nguoi dung nhin thay.
 */
function weekRange(offset) {
  const d = new Date()
  d.setHours(0, 0, 0, 0)
  const dow = d.getDay() // 0 = CN, 1 = T2, ... 6 = T7
  const toMonday = dow === 0 ? -6 : 1 - dow
  d.setDate(d.getDate() + toMonday + offset * 7)
  const from = new Date(d)
  const to = new Date(d)
  to.setDate(to.getDate() + 7)
  const sunday = new Date(to)
  sunday.setDate(sunday.getDate() - 1)
  return { from, to, monday: from, sunday }
}

export default function LeaderboardView({ token, myName, onBack, onSelectUser }) {
  const { t, lang } = useTranslation()
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  // 'week' = theo tuan (mac dinh, la diem moi cua tinh nang), 'all' = toan mua
  const [period, setPeriod] = useState('week')
  // 0 = tuan nay, -1 = tuan truoc... (chi dung khi period === 'week')
  const [weekOffset, setWeekOffset] = useState(0)

  const week = weekRange(weekOffset)

  useEffect(() => {
    setLoading(true)
    setError(null)

    const url = period === 'week'
      ? `${API_BASE}/predictions/leaderboard/period?from=${encodeURIComponent(week.from.toISOString())}&to=${encodeURIComponent(week.to.toISOString())}`
      : `${API_BASE}/predictions/leaderboard`

    fetch(url, { headers: authHeaders(token) })
      .then((res) => {
        if (!res.ok) throw new Error(`Loi ${res.status}`)
        return res.json()
      })
      .then((data) => setRows(data))
      .catch((err) => setError(err))
      .finally(() => setLoading(false))
    // week.from/to doi theo weekOffset nen dua weekOffset vao dependency
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token, period, weekOffset])

  const dm = (d) => d.toLocaleDateString(lang === 'vi' ? 'vi-VN' : 'en-GB', { day: '2-digit', month: '2-digit' })
  const weekLabel = `${dm(week.monday)} – ${dm(week.sunday)}`

  const emptyMessage = period === 'week' ? t('lb_week_empty') : t('lb_empty')
  // Vi tri cua chinh minh - chi tim trong danh sach backend da tra ve (khong tinh lai)
  const me = myName ? rows.find((r) => r.name === myName) : null
  /*
   * Phase 8 Package 3: 3 hang dau len buc vinh danh, bang chi con tu nguoi thu 4 (khong lap). Thu tu / hang / diem giu
   * nguyen tu backend (dong hang van giu so hang backend tra ve).
   */
  const top = rows.slice(0, 3)
  const rest = rows.slice(3)
  const crownOf = (r) =>
    r.rank === 1 && period === 'all'
      ? t('lb_season_leader')
      : r.rank === 1 && period === 'week' && weekOffset < 0
        ? t('lb_week_champion')
        : null

  return (
    <div className="ft-fade ft-lb">
      <button className="btn btn-link ps-0 mb-3" onClick={onBack}>
        {t('back')}
      </button>

      <h3 className="ft-page-title">
        <Icon name="trophy" size={20} />
        {t('lb_title')}
      </h3>
      <div className="ft-predict-rules">
        <span className="ft-predict-rule is-exact">
          <b>3</b> {t('predict_rule_exact')}
        </span>
        <span className="ft-predict-rule is-outcome">
          <b>1</b> {t('predict_rule_outcome')}
        </span>
      </div>

      <div className="ft-lb-controls">
        {/* Nut chuyen Tuan nay / Toan mua */}
        <div className="ft-segmented" role="group" aria-label={t('lb_period_label')}>
          <button type="button" aria-pressed={period === 'week'} onClick={() => setPeriod('week')}>
            {t('lb_period_week')}
          </button>
          <button type="button" aria-pressed={period === 'all'} onClick={() => setPeriod('all')}>
            {t('lb_period_all')}
          </button>
        </div>

        {/* Dieu huong tuan - chi hien khi dang xem theo tuan */}
        {period === 'week' && (
          <div className="ft-lb-week">
            <button
              type="button"
              className="btn btn-sm btn-outline-secondary"
              title={t('lb_week_prev')}
              aria-label={t('lb_week_prev')}
              onClick={() => setWeekOffset((w) => w - 1)}
            >
              <Icon name="chevron-left" size={16} />
            </button>
            <span className="ft-lb-week-label">{weekLabel}</span>
            <button
              type="button"
              className="btn btn-sm btn-outline-secondary"
              title={t('lb_week_next')}
              aria-label={t('lb_week_next')}
              disabled={weekOffset >= 0}
              onClick={() => setWeekOffset((w) => Math.min(0, w + 1))}
            >
              <Icon name="chevron-right" size={16} />
            </button>
          </div>
        )}
      </div>

      {loading && <Loading />}
      {error && (
        <ErrorState error={error} />
      )}

      {!loading && !error && rows.length === 0 && <EmptyState icon="trophy">{emptyMessage}</EmptyState>}

      {!loading && !error && me && (
        <div className="ft-lb-me" role="status">
          <span className="ft-lb-me-label">{t('lb_your_rank')}</span>
          <span className="ft-lb-me-rank ft-num">#{me.rank}</span>
          <span className="ft-lb-me-pts">
            <CountUp value={me.totalPoints} className="ft-num" /> <small>{t('lb_col_points')}</small>
          </span>
        </div>
      )}

      {!loading && !error && top.length > 0 && (
        <Podium
          label={t('lb_podium')}
          pointsLabel={t('lb_col_points')}
          youLabel={t('lb_you')}
          items={top.map((r) => ({
            key: r.userId ?? r.name,
            rank: r.rank,
            name: r.name,
            avatarUrl: r.avatarUrl,
            points: r.totalPoints,
            meta: `${r.totalPredictions} ${t('lb_col_predictions').toLowerCase()}`,
            flair: r.featuredBadge,
            crown: crownOf(r),
            isMe: r.name === myName,
            onSelect: () => onSelectUser(r.userId),
          }))}
        />
      )}

      {!loading && !error && rest.length > 0 && (
        <div className="ft-card table-responsive">
          <table className="table align-middle mb-0 ft-lb-table">
            <caption className="visually-hidden">
              {t('lb_title')} — {period === 'week' ? `${t('lb_period_week')} ${weekLabel}` : t('lb_period_all')}
            </caption>
            <thead>
              <tr>
                <th scope="col" className="ft-col-pos">{t('lb_col_rank')}</th>
                <th scope="col">{t('lb_col_player')}</th>
                <th scope="col" className="text-center ft-lb-col-preds">{t('lb_col_predictions')}</th>
                <th scope="col" className="text-center ft-lb-col-pts">{t('lb_col_points')}</th>
              </tr>
            </thead>
            <tbody className="ft-stagger">
              {rest.map((r) => {
                const mine = r.name === myName
                return (
                  <tr key={r.name} className={mine ? 'is-me' : r.rank <= 3 ? `is-top is-top-${r.rank}` : undefined}>
                    <td className="ft-col-pos">
                      <span className="ft-pos-wrap">
                        <span className="ft-pos">{r.rank}</span>
                        {r.rank <= 3 && <Icon name="medal" size={18} className={`ft-medal ft-medal-${r.rank}`} />}
                      </span>
                    </td>
                    <td>
                      <span className="ft-lb-player-line">
                        {/* width auto: nut khong chiem het hang nen huy hieu "Ban" nam sat canh ten, khong bi day xuong dong */}
                        <button type="button" className="ft-lb-player" style={{ width: 'auto' }} onClick={() => onSelectUser(r.userId)}>
                          <Avatar name={r.name} src={r.avatarUrl} size={28} />
                          <span className="ft-name-link fw-medium text-truncate">{r.name}</span>
                          <BadgeFlair code={r.featuredBadge} />
                        </button>
                        {/* Dan dau: #1 toan mua = dan dau mua; #1 tuan DA QUA = nha vo dich tuan */}
                        {r.rank === 1 && period === 'all' && (
                          <span className="ft-lb-crown" title={t('lb_season_leader')}>
                            <Icon name="trophy" size={13} />
                            <span className="ft-lb-crown-label">{t('lb_season_leader')}</span>
                          </span>
                        )}
                        {r.rank === 1 && period === 'week' && weekOffset < 0 && (
                          <span className="ft-lb-crown" title={t('lb_week_champion')}>
                            <Icon name="trophy" size={13} />
                            <span className="ft-lb-crown-label">{t('lb_week_champion')}</span>
                          </span>
                        )}
                        {mine && <span className="ft-lb-you">{t('lb_you')}</span>}
                      </span>
                      {/* Man hinh hep: cot Luot doan an di, so luot nam duoi ten (diem luon nhin thay) */}
                      <span className="ft-lb-preds-sm">
                        {r.totalPredictions} {t('lb_col_predictions').toLowerCase()}
                      </span>
                    </td>
                    <td className="text-center ft-num ft-lb-col-preds">{r.totalPredictions}</td>
                    <td className="text-center ft-lb-col-pts">
                      <span className="ft-lb-points">{r.totalPoints}</span>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
