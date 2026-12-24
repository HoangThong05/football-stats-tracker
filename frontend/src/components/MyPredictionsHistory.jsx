import { useEffect, useState } from 'react'
import { API_BASE, authHeaders } from '../api'
import { formatKickoff, shortTeamName } from '../utils'
import { useTranslation } from '../i18n'
import { LEAGUES } from '../constants'
import ErrorState from './ErrorState'
import Loading from './Loading'
import BarChart from './BarChart'
import Badges from './Badges'
import EmptyState from './EmptyState'
import PredictionPointsChart from './PredictionPointsChart'
import { Icon } from './icons'
import CountUp from './CountUp'

/*
 * Ket qua cham diem doc tu so diem backend tra ve (KHONG tinh lai):
 * 3 hoac 6 (x2) = dung ti so · 1 hoac 2 (x2) = dung ket qua · 0 = truot · null = chua cham.
 * Giong het quy uoc mau cu (pointsBadgeClass).
 */
function outcomeOf(points) {
  if (points == null) return null
  if (points === 3 || points === 6) return 'exact'
  if (points === 1 || points === 2) return 'outcome'
  return 'miss'
}

export default function MyPredictionsHistory({ token, onBack }) {
  const { t, lang } = useTranslation()
  const [history, setHistory] = useState([])
  // true ngay tu dau: khong thi khung hinh dau tien ve nham "chua du doan tran nao"
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  // Huy hieu cua tai khoan: null = dang tai
  const [badges, setBadges] = useState(null)
  const [badgesError, setBadgesError] = useState(null)
  const [leagueFilter, setLeagueFilter] = useState('ALL')
  const [page, setPage] = useState(0)
  const PAGE_SIZE = 15

  /*
   * MOT request lich su cho ca trang (bieu do dung chung du lieu nay). Doi tai khoan: xoa du lieu cu ngay va bo
   * qua phan hoi den muon cua tai khoan truoc.
   */
  useEffect(() => {
    let stale = false
    setLoading(true)
    setError(null)
    setHistory([])

    fetch(`${API_BASE}/predictions/mine`, { headers: authHeaders(token) })
      .then((res) => {
        if (!res.ok) throw new Error(`Loi ${res.status}`)
        return res.json()
      })
      .then((data) => { if (!stale) setHistory(data) })
      .catch((err) => { if (!stale) setError(err) })
      .finally(() => { if (!stale) setLoading(false) })
    return () => { stale = true }
  }, [token])

  // Huy hieu tai rieng: hong thi chi khoi huy hieu bao loi, lich su van dung binh thuong
  useEffect(() => {
    let stale = false
    setBadges(null)
    setBadgesError(null)

    fetch(`${API_BASE}/predictions/badges`, { headers: authHeaders(token) })
      .then((res) => {
        if (!res.ok) throw new Error(`Loi ${res.status}`)
        return res.json()
      })
      .then((data) => { if (!stale) setBadges(Array.isArray(data) ? data : []) })
      .catch((err) => { if (!stale) setBadgesError(err) })
    return () => { stale = true }
  }, [token])

  const scored = history.filter((h) => h.points != null)
  const totalPoints = scored.reduce((sum, h) => sum + h.points, 0)
  const countOf = (o) => scored.filter((h) => outcomeOf(h.points) === o).length

  // Ty le doan dung (diem > 0) theo tung giai da co du doan cham diem.
  const accuracyByLeague = LEAGUES.map((l) => {
    const rows = scored.filter((h) => h.competition === l.code)
    if (rows.length === 0) return null
    const correct = rows.filter((h) => h.points > 0).length
    return { code: l.code, name: l.name, correct, count: rows.length, value: Math.round((correct / rows.length) * 100) }
  }).filter(Boolean)

  // Loc theo giai (chi liet ke giai co du doan) + phan trang cho danh sach
  const leaguesInHistory = LEAGUES.filter((l) => history.some((h) => h.competition === l.code))
  const filtered = leagueFilter === 'ALL' ? history : history.filter((h) => h.competition === leagueFilter)
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const pageSafe = Math.min(page, totalPages - 1)
  const pageItems = filtered.slice(pageSafe * PAGE_SIZE, (pageSafe + 1) * PAGE_SIZE)

  return (
    <div className="ft-fade ft-myp">
      <button className="btn btn-link ps-0 mb-3" onClick={onBack}>
        {t('back')}
      </button>

      <h3 className="ft-page-title">
        <Icon name="history" size={20} />
        {t('myp_title')}
      </h3>

      {scored.length > 0 && (
        <dl className="ft-myp-stats" data-bs-theme="dark">
          <div className="ft-myp-stat is-total">
            <dt>{t('myp_stat_points')}</dt>
            {/* Dem len khi tong diem (da cham tu may chu) thay doi - khong bao diem truoc */}
            <dd><CountUp value={totalPoints} /></dd>
          </div>
          <div className="ft-myp-stat">
            <dt>{t('myp_stat_scored')}</dt>
            <dd>{scored.length}</dd>
          </div>
          <div className="ft-myp-stat is-exact">
            <dt>{t('myp_stat_exact')}</dt>
            <dd>{countOf('exact')}</dd>
          </div>
          <div className="ft-myp-stat is-outcome">
            <dt>{t('myp_stat_outcome')}</dt>
            <dd>{countOf('outcome')}</dd>
          </div>
          <div className="ft-myp-stat is-miss">
            <dt>{t('myp_stat_miss')}</dt>
            <dd>{countOf('miss')}</dd>
          </div>
        </dl>
      )}

      {loading && <Loading />}
      {error && (
        <ErrorState error={error} />
      )}

      {!loading && !error && history.length === 0 && <EmptyState icon="history">{t('myp_empty')}</EmptyState>}

      {!loading && !error && <PredictionPointsChart history={history} />}

      {!loading && !error && accuracyByLeague.length >= 2 && (
        <div className="ft-card p-3 mb-3">
          <div className="fw-semibold">{t('myp_chart_accuracy_title')}</div>
          <p className="text-secondary small mb-3">{t('myp_chart_accuracy_hint')}</p>
          <BarChart
            data={accuracyByLeague.map((l) => ({
              code: l.code,
              label: l.name,
              value: l.value,
              note: `${l.correct}/${l.count} ${t('myp_chart_accuracy_matches')}`,
            }))}
            max={100}
            valueFormatter={(v) => `${v}%`}
            ariaLabel={t('myp_chart_accuracy_title')}
          />
        </div>
      )}

      {!loading && !error && history.length > 0 && (
        <>
          <div className="ft-myp-toolbar">
            <label className="ft-myp-filter">
              <span className="visually-hidden">{t('myp_filter_label')}</span>
              <select
                className="form-select form-select-sm"
                value={leagueFilter}
                onChange={(e) => {
                  setLeagueFilter(e.target.value)
                  setPage(0)
                }}
              >
                <option value="ALL">{t('myp_filter_all')}</option>
                {leaguesInHistory.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.name}
                  </option>
                ))}
              </select>
            </label>
            <span className="text-secondary small ms-auto">
              {filtered.length} {t('myp_results')}
            </span>
          </div>

          <ul className="ft-myp-list ft-stagger">
            {pageItems.map((h) => {
              const o = outcomeOf(h.points)
              const pending = h.points == null
              const past = new Date(h.utcDate) < new Date()
              const doubled = h.points === 2 || h.points === 6
              return (
                <li key={h.matchId} className={`ft-myp-row is-${o || (past ? 'awaiting' : 'upcoming')}`}>
                  <div className="ft-myp-meta" data-league={h.competition}>
                    <span className="ft-myp-comp">{h.competition}</span>
                    <span className="ft-myp-date">{formatKickoff(h.utcDate, lang)}</span>
                  </div>

                  <div className="ft-myp-team ft-myp-home">
                    <span className="ft-myp-name" title={h.homeTeam}>{shortTeamName(h.homeTeam)}</span>
                    {h.homeCrest && <img src={h.homeCrest} alt="" width="22" height="22" loading="lazy" />}
                  </div>

                  <div className="ft-myp-scores">
                    <span className="ft-myp-score is-guess" title={t('myp_your_guess')}>
                      <span className="ft-myp-score-label">{t('myp_your_guess')}</span>
                      <span className="ft-myp-score-num">
                        {h.predictedHomeScore}–{h.predictedAwayScore}
                      </span>
                    </span>
                    {!pending && (
                      <span className="ft-myp-score is-actual" title={t('myp_result_prefix')}>
                        <span className="ft-myp-score-label">{t('myp_result_prefix')}</span>
                        <span className="ft-myp-score-num">
                          {h.actualHomeScore}–{h.actualAwayScore}
                        </span>
                      </span>
                    )}
                  </div>

                  <div className="ft-myp-team ft-myp-away">
                    {h.awayCrest && <img src={h.awayCrest} alt="" width="22" height="22" loading="lazy" />}
                    <span className="ft-myp-name" title={h.awayTeam}>{shortTeamName(h.awayTeam)}</span>
                  </div>

                  <div className="ft-myp-result">
                    {pending ? (
                      // Da qua gio nhung chua cham diem -> tran chua duoc dong bo ket qua
                      // (vd dong bo tung chet luc het quota). Job sua tran cu se cham bu.
                      <span className="ft-pstatus is-none ft-myp-pending">
                        <Icon name="history" size={13} />
                        {past ? t('myp_awaiting_result') : t('myp_not_played')}
                      </span>
                    ) : (
                      <>
                        <span className={`ft-myp-points is-${o}`}>
                          <Icon name={o === 'exact' ? 'target' : o === 'outcome' ? 'check' : 'close'} size={14} />
                          +{h.points} <small>{t('myp_points_suffix')}</small>
                        </span>
                        <span className="ft-myp-outcome">{t(`myp_stat_${o}`)}</span>
                        {doubled && (
                          <span className="ft-x2-chip" title={t('x2_earned')}>×2</span>
                        )}
                      </>
                    )}
                  </div>
                </li>
              )
            })}
          </ul>

          {totalPages > 1 && (
            <div className="ft-pager">
              <button
                type="button"
                className="btn btn-sm btn-outline-secondary"
                disabled={pageSafe === 0}
                onClick={() => setPage(pageSafe - 1)}
                aria-label={t('myp_page_prev')}
              >
                <Icon name="chevron-left" size={16} />
              </button>
              <span className="small">
                {t('myp_page')} {pageSafe + 1}/{totalPages}
              </span>
              <button
                type="button"
                className="btn btn-sm btn-outline-secondary"
                disabled={pageSafe >= totalPages - 1}
                onClick={() => setPage(pageSafe + 1)}
                aria-label={t('myp_page_next')}
              >
                <Icon name="chevron-right" size={16} />
              </button>
            </div>
          )}
        </>
      )}

      {/* Thanh tich cua ca tai khoan (khong gan voi tran nao). Dat cuoi trang: tai xong sau cung khong day danh sach.
          Chi xem - ghim huy hieu o trang Ho so. */}
      {!loading && (
        <div className="ft-myp-badges">
          {badgesError ? (
            <ErrorState error={badgesError} prefix={t('myp_badges_error')} />
          ) : badges ? (
            <Badges badges={badges} />
          ) : (
            <Loading rows={2} />
          )}
        </div>
      )}
    </div>
  )
}
