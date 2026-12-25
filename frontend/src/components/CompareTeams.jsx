import { shortTeamName } from '../utils'
import { useEffect, useState } from 'react'
import { COMPARE_METRICS } from '../constants'
import { useTranslation } from 'react-i18next'
import EmptyState from './EmptyState'
import { buildRadarModel } from '../radarMetrics'
import FormDots from './FormDots'
import HeadToHead from './HeadToHead'
import RadarChart from './RadarChart'
import { Icon } from './icons'

/*
 * Cac chi so co the ve THANH doi xung (gia tri luon >= 0, lon hon = nhieu hon).
 * Vi tri (hang 1 la tot nhat) va hieu so (co the am) chi hien so - ve thanh cho chung se
 * de doc nham. Cong thuc / chi so / luat "ben nao tot hon" giu nguyen COMPARE_METRICS.
 */
const BAR_KEYS = new Set(['playedGames', 'won', 'draw', 'lost', 'goalsFor', 'goalsAgainst', 'points'])

/** @param headToHead false = khong hien (va khong tai) lich su doi dau - trang gioi thieu dung so lieu tinh */
export default function CompareTeams({ rows, onSelectTeam, headToHead = true }) {
  const { t } = useTranslation()
  const [idA, setIdA] = useState(null)
  const [idB, setIdB] = useState(null)

  // Doi giai -> chon lai 2 doi dau bang lam mac dinh
  useEffect(() => {
    setIdA(rows[0]?.teamId ?? null)
    setIdB(rows[1]?.teamId ?? null)
  }, [rows])

  if (rows.length < 2) {
    return <EmptyState icon="columns">{t('football:compare.not_enough_data')}</EmptyState>
  }

  const teamA = rows.find((r) => r.teamId === idA)
  const teamB = rows.find((r) => r.teamId === idB)
  if (!teamA || !teamB) return null

  // Tra ve 'A' | 'B' | null: ben nao tot hon o chi so nay
  const winnerOf = (metric) => {
    if (!metric.better) return null
    const a = teamA[metric.key]
    const b = teamB[metric.key]
    if (a === b) return null
    const aWins = metric.better === 'high' ? a > b : a < b
    return aWins ? 'A' : 'B'
  }

  const sideClass = (metric, side) => {
    const w = winnerOf(metric)
    if (w === side) return 'is-better'
    if (w) return 'is-worse'
    return ''
  }

  // Moc chuan hoa lay tu CA GIAI (rows), khong phai chi hai doi dang chon
  const radar = buildRadarModel(rows, t)
  const radarA = radar.build(teamA)
  const radarB = radar.build(teamB)

  const picker = (side, id, setId, team) => (
    <div className={`ft-vs-team ft-vs-${side}`}>
      <label className="ft-vs-select">
        <span className="visually-hidden">{side === 'a' ? t('football:compare.pick_a') : t('football:compare.pick_b')}</span>
        <select className="form-select form-select-sm" value={id ?? ''} onChange={(e) => setId(Number(e.target.value))}>
          {rows.map((r) => (
            <option key={r.teamId} value={r.teamId}>
              {shortTeamName(r.teamName)}
            </option>
          ))}
        </select>
      </label>
      <button
        type="button"
        className="ft-vs-identity"
        onClick={() => onSelectTeam(team.teamId)}
        title={team.teamName}
      >
        <span className="ft-vs-crest">{team.crest && <img src={team.crest} alt="" width="72" height="72" />}</span>
        <span className="ft-vs-name">{shortTeamName(team.teamName)}</span>
      </button>
      <div className="ft-vs-meta">
        <span className="ft-vs-stat">
          <b className="ft-num">#{team.position}</b>
          <small>{t('football:compare.metric_position')}</small>
        </span>
        <span className="ft-vs-stat">
          <b className="ft-num">{team.points}</b>
          <small>{t('football:standings.col_points')}</small>
        </span>
      </div>
      <FormDots form={team.form} />
    </div>
  )

  return (
    <div className="ft-compare">
      <div className="ft-vs-header" data-bs-theme="dark">
        {picker('a', idA, setIdA, teamA)}
        <span className="ft-vs-badge" aria-hidden="true">{t('football:matches.vs')}</span>
        {picker('b', idB, setIdB, teamB)}
      </div>

      {idA === idB && (
        <div className="alert alert-warning py-2">{t('football:compare.same_team_warning')}</div>
      )}

      <div className="ft-card ft-compare-card">
        <table className="ft-compare-table">
          <caption className="visually-hidden">
            {shortTeamName(teamA.teamName)} – {shortTeamName(teamB.teamName)}
          </caption>
          <thead className="visually-hidden">
            <tr>
              <th scope="col">{shortTeamName(teamA.teamName)}</th>
              <th scope="col">{t('football:compare.metric_col')}</th>
              <th scope="col">{shortTeamName(teamB.teamName)}</th>
            </tr>
          </thead>
          <tbody className="ft-stagger">
            {COMPARE_METRICS.map((m, rowIndex) => {
              const a = teamA[m.key]
              const b = teamB[m.key]
              const bar = BAR_KEYS.has(m.key)
              const max = bar ? Math.max(a, b, 1) : 1
              const fmt = (v) => (m.key === 'goalDifference' && v > 0 ? `+${v}` : v)
              return (
                <tr key={m.key} style={{ '--ft-row-i': rowIndex }}>
                  <td className={`ft-cmp-side ft-cmp-a ${sideClass(m, 'A')}`}>
                    {bar && <span className="ft-cmp-bar" style={{ '--ft-cmp': a / max }} aria-hidden="true" />}
                    <span className="ft-cmp-val">{fmt(a)}</span>
                  </td>
                  <th scope="row" className="ft-cmp-label">{t(m.labelKey)}</th>
                  <td className={`ft-cmp-side ft-cmp-b ${sideClass(m, 'B')}`}>
                    <span className="ft-cmp-val">{fmt(b)}</span>
                    {bar && <span className="ft-cmp-bar" style={{ '--ft-cmp': b / max }} aria-hidden="true" />}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      <p className="ft-legend text-secondary mt-2 ps-1">
        {/* Mot cau hoan chinh trong ban dich, phan to xanh danh dau bang <hl>...</hl> (khong ghep manh cau, khong can <Trans>) */}
        {t('football:compare.legend').split(/<\/?hl>/).map((part, i) => (i === 1 ? <span key={i} className="fw-bold text-success">{part}</span> : part))}
      </p>

      {radar.hasData && (
        <div className="ft-card p-3 mb-3">
          <div className="ft-section-title">
            <Icon name="shield" size={16} />
            {t('football:radar.title')}
          </div>
          <div className="ft-radar-wrap">
            <RadarChart
              axes={radar.axes}
              ariaLabel={`${t('football:radar.title')}: ${shortTeamName(teamA.teamName)} / ${shortTeamName(teamB.teamName)}`}
              series={[
                {
                  name: shortTeamName(teamA.teamName),
                  color: 'var(--ft-radar-a)',
                  values: radarA.values,
                  raw: radarA.raw,
                },
                {
                  name: shortTeamName(teamB.teamName),
                  color: 'var(--ft-radar-b)',
                  values: radarB.values,
                  raw: radarB.raw,
                },
              ]}
            />

            <div className="ft-radar-legend">
              <span className="ft-radar-key" style={{ '--ft-radar-color': 'var(--ft-radar-a)' }}>
                {shortTeamName(teamA.teamName)}
              </span>
              <span className="ft-radar-key" style={{ '--ft-radar-color': 'var(--ft-radar-b)' }}>
                {shortTeamName(teamB.teamName)}
              </span>
            </div>
          </div>
          {/*
            Phase 6: gia tri that cua tung truc - truoc day chi xem duoc bang ro chuot vao dinh (tooltip
            <title>), man hinh cam ung va ban phim khong toi duoc. So lieu y het tooltip (radar.build).
          */}
          <details className="ft-radar-values">
            <summary>{t('football:radar.values')}</summary>
            <table className="table table-sm mb-0">
              <caption className="visually-hidden">{t('football:radar.title')}</caption>
              <thead>
                <tr>
                  <th scope="col">{t('football:compare.metric_col')}</th>
                  <th scope="col" className="text-end">{shortTeamName(teamA.teamName)}</th>
                  <th scope="col" className="text-end">{shortTeamName(teamB.teamName)}</th>
                </tr>
              </thead>
              <tbody>
                {radar.axes.map((axis, i) => (
                  <tr key={axis.key}>
                    <th scope="row">{axis.label}</th>
                    <td className="text-end ft-num">{radarA.raw[i]}</td>
                    <td className="text-end ft-num">{radarB.raw[i]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {/* Giai thich cach doc bieu do: dua vao muc "Xem so lieu" de khoi do chu duoi hinh */}
            <p className="ft-legend text-secondary mb-0 mt-2">{t('football:radar.note')}</p>
          </details>
        </div>
      )}

      {headToHead && <HeadToHead teamAId={idA} teamBId={idB} perspectiveTeamId={idA} />}
    </div>
  )
}
