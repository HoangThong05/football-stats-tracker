import { useId, useState } from 'react'
import { normalizeText, shortTeamName } from '../utils'
import { useTranslation } from 'react-i18next'
import { useLiveTeamIds } from '../useLiveMatches'
import CountUp from './CountUp'
import DataFreshness from './DataFreshness'
import EmptyState from './EmptyState'
import FormDots, { parseForm } from './FormDots'
import LeagueArt, { LeagueTrophy } from './LeagueArt'
import { Icon } from './icons'

// Tra ve class huy hieu vi tri theo vung (suat cup chau Au / nguy hiem)
function posClass(position, total, zones) {
  if (!zones) return 'ft-pos'
  if (position <= zones.top) return 'ft-pos ft-pos-top'
  if (position > total - zones.bottom) return 'ft-pos ft-pos-bottom'
  return 'ft-pos'
}

/**
 * Class cho ca HANG: ke duong ranh gioi o day vung (sau suat cup / truoc nhom xuong hang)
 * va to nen mo cho nhung doi dang o vung nguy hiem.
 * Chi ap dung khi dang xem DAY DU bang (khong loc tim kiem) - loc roi thi thu tu khong con lien tuc.
 */
function rowClass(position, total, zones, isFullTable) {
  if (!zones || !isFullTable) return ''
  const classes = []
  if (position === zones.top) classes.push('ft-zone-edge-top')
  if (position === total - zones.bottom) classes.push('ft-zone-edge-bottom')
  if (position > total - zones.bottom) classes.push('ft-zone-danger')
  return classes.join(' ')
}

/** Hieu so co dau: +12 / 0 / -3 (chi trinh bay, so lieu giu nguyen). */
function signed(n) {
  return n > 0 ? `+${n}` : String(n)
}

/*
 * Cot "mo rong" (T/H/B/BT/BB/Phong do): man hinh hep mac dinh AN de cot DIEM luon nhin thay
 * ma khong phai cuon ngang. Nut "Xem du chi so" bat lai, luc do bang cuon ngang trong khung
 * cua no va cot #/Doi dinh ben trai (van biet dang xem doi nao).
 */
const EXT = 'ft-col-ext'

/** @param live false = so lieu tinh (trang gioi thieu): khong hoi tran dang da */
export default function StandingsTable({ rows, zones, league, onSelectTeam, fetchedAt, live: trackLive = true }) {
  const { t } = useTranslation()
  const [query, setQuery] = useState('')
  const [allCols, setAllCols] = useState(false)
  const tableId = `ft-standings-${useId().replace(/:/g, '')}`
  /*
   * football-data.org CONG DIEM cho tran ngay khi bong con lan, khong doi het tran.
   * Mot doi vi the co the da nhay len 3 diem trong luc tran chua ket thuc - khong noi
   * ro thi nguoi xem tuong bang bi sai. Danh dau thang vao hang cua doi do.
   */
  const liveTeamIds = useLiveTeamIds(trackLive)

  const q = normalizeText(query.trim())
  const filtered = q ? rows.filter((r) => normalizeText(r.teamName).includes(q)) : rows
  const isFullTable = !q

  // Chi hien cot phong do khi thuc su co du lieu (dau mua giai se chua co)
  const hasForm = rows.some((r) => parseForm(r.form).length > 0)

  /*
   * Mua giai da khoi tranh chua?
   *
   * Chua doi nao da tran nao thi nguon du lieu tra ve vi tri 1 cho TAT CA cac doi -
   * cu the la ca 20 doi deu deo huy chuong vang, va vung "du cup chau Au" / "xuong hang"
   * deu duoc to mau trong khi chua co gi de xep hang. Cung nguyen tac voi cot phong do
   * o tren: chua co so lieu thi dung ve.
   */
  const seasonStarted = rows.some((r) => r.playedGames > 0)

  /*
   * Vung mau (suat cup chau Au / xuong hang) chi bat khi MOI doi da da it nhat 1 tran.
   *
   * Giua vong dau tien, doi da da thi len tren con lai xep bang diem nhau o duoi - thu tu
   * cua nhom duoi hoan toan khong phan anh gi. To do "khu vuc xuong hang" luc do la bia.
   */
  const allPlayed = rows.length > 0 && rows.every((r) => r.playedGames > 0)
  const activeZones = allPlayed ? zones : null

  /*
   * Huy chuong chi trao cho vi tri co DUY NHAT mot doi.
   *
   * Nguon du lieu xep moi doi chua da vao cung mot thu hang, nen sau vong dau dau tien
   * co 19 doi cung "hang 2" - trao huy chuong bac cho ca 19 doi thi vo nghia. Dieu kien
   * dung khong phai "mua giai da bat dau" ma la "vi tri nay co mot minh doi do".
   */
  const teamsAtPosition = rows.reduce((acc, r) => {
    acc[r.position] = (acc[r.position] || 0) + 1
    return acc
  }, {})

  // Moc de ve thanh diem: doi dan dau = thanh day. Tranh chia 0 luc dau mua.
  const maxPoints = rows.reduce((max, r) => Math.max(max, r.points), 0)

  /*
   * So thu hang HIEN THI, lien mach 1,2,3,4,5...
   *
   * Nguon du lieu gan CUNG "position" cho cac doi bang diem/hieu so (vd hai doi cung #4),
   * nhin ra tuong nhu app tinh sai. Bang xep hang khong co gio da nen khong biet "doi da
   * sau"; nhung nguon da sap cac doi hoa theo thu tu hop le (diem -> hieu so -> ban thang),
   * nen ta chi danh so lien mach theo dung thu tu do de khong lap so. Huy chuong / to vung
   * van dua vao "position" goc (xem teamsAtPosition) de KHONG trao khi con dang hoa.
   */
  const rankByTeam = new Map(rows.map((r, i) => [r.teamId, i + 1]))

  /*
   * Dong tom tat dau bang - CHI suy ra tu chinh cac hang dang co (khong goi them API):
   * so doi, so tran nhieu nhat da da, doi dan dau va diem.
   */
  const maxPlayed = rows.reduce((max, r) => Math.max(max, r.playedGames || 0), 0)
  const leader = seasonStarted && teamsAtPosition[rows[0]?.position] === 1 ? rows[0] : null

  const openTeam = (e, teamId) => {
    if (e.type === 'keydown') {
      if (e.key !== 'Enter' && e.key !== ' ') return
      e.preventDefault()
    }
    onSelectTeam(teamId)
  }

  // Ten cot day du cho trinh doc man hinh / tooltip (tieu de cot chi 1-2 chu)
  const th = (labelKey, fullKey, extra = '') => (
    <th scope="col" className={`text-center ft-col-num ${extra}`.trim()}>
      <abbr title={t(fullKey)}>{t(labelKey)}</abbr>
    </th>
  )

  return (
    <div className={allCols ? 'ft-standings-block is-all-cols' : 'ft-standings-block'}>
      {/*
        Khoi tom tat giai (Phase 8): ten giai, so doi / so tran, doi dan dau + diem + T/H/B.
        Moi con so lay tu chinh cac hang BXH dang co - khong goi them API, khong tinh lai thu hang.
        Chieu cao co dinh (--ft-hero-h) bang khung xuong -> khong nhay bo cuc khi du lieu ve.
      */}
      {rows.length > 0 && (
        <section className="ft-league-hero" data-league={league?.code} data-bs-theme="dark" aria-label={league?.name}>
          <LeagueArt code={league?.code} />
          <span className="ft-league-hero-emblem" aria-hidden="true">{league?.short}</span>
          <div className="ft-league-hero-main">
            <div className="ft-league-hero-title">
              <h2 className="ft-league-hero-name">{league?.name}</h2>
              <LeagueTrophy code={league?.code} />
            </div>
            <p className="ft-league-hero-meta m-0">
              <span>{t('football:standings.ctx_teams', { n: rows.length })}</span>
              {seasonStarted && <span>{t('football:standings.ctx_played', { count: maxPlayed })}</span>}
            </p>
          </div>
          {leader && (
            <button
              type="button"
              className="ft-league-hero-leader"
              onClick={() => onSelectTeam(leader.teamId)}
              title={leader.teamName}
            >
              {leader.crest && (
                <img className="ft-league-hero-crest" src={leader.crest} alt="" width="40" height="40" />
              )}
              <span className="ft-league-hero-body">
                <span className="ft-league-hero-label">
                  <Icon name="trophy" size={13} />
                  {t('football:standings.ctx_leader')}
                </span>
                <span className="ft-league-hero-team">{shortTeamName(leader.teamName)}</span>
                <span className="ft-league-hero-record">
                  <span><b>{leader.won}</b> <abbr title={t('football:compare.metric_won')}>{t('football:standings.col_won')}</abbr></span>
                  <span><b>{leader.draw}</b> <abbr title={t('football:compare.metric_draw')}>{t('football:standings.col_draw')}</abbr></span>
                  <span><b>{leader.lost}</b> <abbr title={t('football:compare.metric_lost')}>{t('football:standings.col_lost')}</abbr></span>
                </span>
              </span>
              <span className="ft-league-hero-pts">
                <CountUp value={leader.points} className="ft-league-hero-pts-num" />
                <small>{t('football:standings.col_points')}</small>
              </span>
            </button>
          )}
        </section>
      )}

      <div className="ft-table-toolbar">
        <label className="ft-search">
          <Icon name="search" size={16} className="ft-search-icon" />
          <input
            type="search"
            className="form-control"
            placeholder={t('football:standings.search_placeholder')}
            aria-label={t('football:standings.search_label')}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        {rows.length > 0 && (
          <button
            type="button"
            className="btn btn-sm btn-outline-secondary ft-cols-toggle"
            aria-pressed={allCols}
            aria-controls={tableId}
            onClick={() => setAllCols((v) => !v)}
          >
            <Icon name="columns" size={16} />
            <span>{allCols ? t('football:standings.cols_less') : t('football:standings.cols_all')}</span>
          </button>
        )}
      </div>

      {/*
        Phan biet hai truong hop deu ra danh sach rong, nhung ly do khac han nhau:
        - rows rong: giai/mua nay khong co du lieu (vd mua vua ket thuc, nha cung cap
          da rut khoi goi mien phi). Bao "khong tim thay doi nao khop """ luc do la
          vo nghia, vi nguoi dung co go gi vao o tim dau.
        - rows co nhung loc khong ra: go sai ten doi.
      */}
      {rows.length === 0 ? (
        <EmptyState icon="trophy">{t('football:standings.empty_season')}</EmptyState>
      ) : filtered.length === 0 ? (
        <EmptyState icon="search">
          {t('football:standings.no_match_prefix')} “{query}”.
        </EmptyState>
      ) : (
        <>
          {!seasonStarted && (
            <p className="text-secondary small mb-2">{t('football:standings.not_started')}</p>
          )}
          <div className="ft-card table-responsive ft-sticky-head">
            <table id={tableId} className="table table-hover align-middle ft-standings">
              <caption className="visually-hidden">
                {t('football:view.standings')} {league?.name}
              </caption>
              <thead>
                <tr>
                  <th scope="col" className="ft-col-pos">{t('football:standings.col_pos')}</th>
                  <th scope="col" className="ft-col-team">{t('football:standings.col_team')}</th>
                  {th('football:standings.col_played', 'football:compare.metric_played')}
                  {th('football:standings.col_won', 'football:compare.metric_won', EXT)}
                  {th('football:standings.col_draw', 'football:compare.metric_draw', EXT)}
                  {th('football:standings.col_lost', 'football:compare.metric_lost', EXT)}
                  {th('football:standings.col_gf', 'football:compare.metric_gf', EXT)}
                  {th('football:standings.col_ga', 'football:compare.metric_ga', EXT)}
                  {th('football:standings.col_gd', 'football:compare.metric_gd')}
                  <th scope="col" className="text-center ft-col-pts">{t('football:standings.col_points')}</th>
                  {hasForm && (
                    <th scope="col" className={`text-center ft-col-form ${EXT}`}>
                      {t('football:standings.col_form')}
                    </th>
                  )}
                </tr>
              </thead>
              <tbody className="ft-stagger">
                {filtered.map((r) => {
                  const medal = teamsAtPosition[r.position] === 1 && r.position <= 3 ? r.position : null
                  const live = liveTeamIds.has(r.teamId)
                  return (
                    <tr
                      key={r.teamId}
                      role="button"
                      tabIndex={0}
                      aria-label={`${rankByTeam.get(r.teamId)}. ${r.teamName}, ${r.points} ${t('football:standings.col_points')}`}
                      onClick={(e) => openTeam(e, r.teamId)}
                      onKeyDown={(e) => openTeam(e, r.teamId)}
                      className={rowClass(r.position, rows.length, activeZones, isFullTable)}
                    >
                      <td className="ft-col-pos">
                        {/* So hang (co mau vung) cho MOI doi; top 3 (khong dong hang) them huy chuong SVG */}
                        <span className="ft-pos-wrap">
                          <span className={posClass(r.position, rows.length, activeZones)}>
                            {rankByTeam.get(r.teamId)}
                          </span>
                          {medal && <Icon name="medal" size={18} className={`ft-medal ft-medal-${medal}`} />}
                        </span>
                      </td>
                      <td className="ft-team-cell ft-col-team">
                        <div className="ft-team-line">
                          {r.crest && <img src={r.crest} alt="" width="22" height="22" loading="lazy" />}
                          <span className="ft-team-name" title={r.teamName}>
                            {shortTeamName(r.teamName)}
                          </span>
                          {live && (
                            <span className="ft-live-chip" title={t('football:standings.live_hint')}>
                              <span className="ft-live-dot" aria-hidden="true" />
                              <span className="ft-live-chip-label">{t('football:ticker.live')}</span>
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="text-center ft-num ft-col-num">{r.playedGames}</td>
                      <td className={`text-center ft-num ft-col-num ${EXT}`}>{r.won}</td>
                      <td className={`text-center ft-num ft-col-num ${EXT}`}>{r.draw}</td>
                      <td className={`text-center ft-num ft-col-num ${EXT}`}>{r.lost}</td>
                      <td className={`text-center ft-num ft-col-num ${EXT}`}>{r.goalsFor}</td>
                      <td className={`text-center ft-num ft-col-num ${EXT}`}>{r.goalsAgainst}</td>
                      <td className="text-center ft-num ft-col-num ft-col-gd">{signed(r.goalDifference)}</td>
                      {/*
                        Chi cot DIEM dem tang dan: dem het moi cot se thanh mo mat.
                        Thanh mo duoi con so cho thay khoang cach diem so voi doi dau bang -
                        doc duoc ca bang trong mot cai liec, khong phai tru nham.
                      */}
                      <td
                        className="text-center ft-num ft-points-cell ft-col-pts"
                        style={{ '--ft-pts-ratio': maxPoints ? r.points / maxPoints : 0 }}
                      >
                        <CountUp value={r.points} />
                      </td>
                      {hasForm && (
                        <td className={`text-center ft-col-form ${EXT}`}>
                          <FormDots form={r.form} />
                        </td>
                      )}
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>

          {((activeZones && !q) || fetchedAt) && (
            <div className="ft-legend d-flex align-items-center gap-4 mt-2 ps-1 text-secondary flex-wrap">
              {activeZones && !q && (
                <>
                  <span>
                    <span className="dot ft-legend-qualify" />
                    {zones.top === 8 ? t('football:standings.legend_ucl_top') : t('football:standings.legend_euro_top')}
                  </span>
                  <span>
                    <span className="dot ft-legend-relegate" />
                    {zones.top === 8 ? t('football:standings.legend_eliminated') : t('football:standings.legend_relegation')}
                  </span>
                </>
              )}
              {/* Cap nhat luc... day sang phai, cung hang voi chu thich mau */}
              <span className="ms-auto"><DataFreshness fetchedAt={fetchedAt} /></span>
            </div>
          )}
        </>
      )}
    </div>
  )
}
