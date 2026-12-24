import { shortTeamName } from '../utils'
import { useEffect, useState } from 'react'
import { API_BASE, authHeaders } from '../api'
import { useTranslation } from 'react-i18next'
import EmptyState from './EmptyState'
import ErrorState from './ErrorState'
import { Icon } from './icons'
import Loading from './Loading'
import PlayerAvatar, { PhotoCredits } from './PlayerAvatar'
import TeamMatches from './TeamMatches'

/*
 * Nhom vi tri (chi hien thi): football-data tra "Goalkeeper / Defence / Midfield / Offence" hoac vi tri chi tiet
 * ("Centre-Back", "Left Winger"...). Gom ve 4 nhom co ban + "khac" (giu nguyen ten goc), nhan theo ngon ngu dang chon.
 */
const POSITION_ORDER = ['gk', 'def', 'mid', 'att', 'other']
function positionGroup(position) {
  const p = String(position || '')
  if (/goal|keeper/i.test(p)) return 'gk'
  if (/defen|back/i.test(p)) return 'def'
  if (/midfield/i.test(p)) return 'mid'
  if (/offen|attack|forward|wing|striker/i.test(p)) return 'att'
  return 'other'
}

function groupSquadByPosition(squad) {
  const groups = {}
  squad.forEach((p) => {
    const key = positionGroup(p.position)
    if (!groups[key]) groups[key] = []
    groups[key].push(p)
  })
  return POSITION_ORDER.filter((key) => groups[key]).map((key) => ({ key, players: groups[key] }))
}

/*
 * Mau CLB tu truong `clubColors` co san (vd "Red / White", "Sky Blue / White"). Chi nhan ten mau biet chac;
 * khong nhan ra -> khong to mau CLB (dung mau thuong hieu). Khong bia mau, khong goi API.
 */
const CLUB_COLORS = {
  'sky blue': '#6cabdd', 'light blue': '#6cabdd', 'royal blue': '#1e40af', 'navy blue': '#13235b', 'dark blue': '#1e3a8a',
  navy: '#13235b', blue: '#1d4ed8', red: '#d71920', white: '#f4f6f8', black: '#111827', yellow: '#facc15', gold: '#d4a017',
  green: '#15803d', orange: '#f97316', claret: '#7a263a', maroon: '#7a1f2b', burgundy: '#800020', purple: '#6d28d9',
  violet: '#7c3aed', grey: '#9ca3af', gray: '#9ca3af', silver: '#c0c4cc', amber: '#f59e0b', brown: '#7c4a1e',
  pink: '#ec4899', cherry: '#b91c1c', granate: '#8b1e3f', garnet: '#8b1e3f',
}
const COLOR_KEYS = Object.keys(CLUB_COLORS).sort((a, b) => b.length - a.length)
function parseClubColors(text) {
  if (!text) return []
  return String(text)
    .split(/\s*(?:\/|,|\band\b|-)\s*/i)
    .map((part) => COLOR_KEYS.find((k) => part.toLowerCase().includes(k)))
    .filter(Boolean)
    .slice(0, 3)
    .map((k) => CLUB_COLORS[k])
}
const NEUTRAL = new Set(['#f4f6f8', '#111827'])

function playerSearchUrl(playerName, teamName) {
  // "&btnI=1" la tinh nang "I'm Feeling Lucky" cua Google -> tu dong nhay
  // thang vao ket qua dau tien thay vi hien trang danh sach ket qua.
  const query = `${playerName} ${teamName} site:transfermarkt.com`
  return `https://www.google.com/search?q=${encodeURIComponent(query)}&btnI=1`
}

export default function TeamDetail({ teamId, onBack, token, favorites, onFavoritesChange, onSelectMatch }) {
  const { t } = useTranslation()
  const [team, setTeam] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [followBusy, setFollowBusy] = useState(false)
  // Chi bat khi BAT theo doi (khong bat luc bo theo doi): an mung, khong phai bao tang
  const [followBurst, setFollowBurst] = useState(false)
  /*
   * Phase 8 Package 2: tran cua doi tai SONG SONG voi thong tin doi (cung 2 request nhu cu) va ca trang hien MOT lan
   * khi ca hai xong -> phan tran khong con day doi hinh xuong sau khi da hien (CLS), trang hien som hon (khong tuan tu).
   */
  const [matchesSettled, setMatchesSettled] = useState(false)

  useEffect(() => {
    setLoading(true)
    setError(null)
    setTeam(null)
    setMatchesSettled(false)

    fetch(`${API_BASE}/teams/${teamId}`)
      .then((res) => {
        if (!res.ok) {
          if (res.status === 404) throw new Error('team_no_detail')
          throw new Error(`Loi ${res.status}`)
        }
        return res.json()
      })
      .then((data) => {
        // F-37 (Phase 6): phan hoi khong phai doi bong (rong / sai dang) -> bao "chua co du lieu" nhu 404
        if (!data || typeof data !== 'object' || Array.isArray(data)) {
          throw new Error('team_no_detail')
        }
        setTeam(data)
      })
      .catch((err) => setError(err))
      .finally(() => setLoading(false))
  }, [teamId])

  const isFollowing = favorites.some((f) => f.teamId === teamId)

  const toggleFollow = () => {
    if (!team) return
    setFollowBusy(true)

    const request = isFollowing
      ? fetch(`${API_BASE}/favorites/${teamId}`, { method: 'DELETE', headers: authHeaders(token) })
      : fetch(`${API_BASE}/favorites`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...authHeaders(token) },
          body: JSON.stringify({ teamId, teamName: team.name, teamCrest: team.crest }),
        })

    request
      .then((res) => {
        if (!res.ok) throw new Error(`Loi ${res.status}`)
        if (!isFollowing) setFollowBurst(true)
        onFavoritesChange()
      })
      .finally(() => setFollowBusy(false))
  }

  const colors = parseClubColors(team?.clubColors)
  const vivid = colors.filter((c) => !NEUTRAL.has(c))
  const accent = vivid[0] || null
  const accent2 = vivid[1] || colors.find((c) => c !== accent) || accent

  return (
    <div className="ft-fade ft-team-page">
      <button className="btn btn-link ps-0 mb-3" onClick={onBack}>
        {t('common:back.standings')}
      </button>

      {(loading || (team && !matchesSettled)) && !error && <Loading />}
      {error && (
        <ErrorState error={error} known={{ team_no_detail: t('football:team.no_detail') }} />
      )}

      {!error && (
        <div hidden={loading || !team || !matchesSettled}>
          {team && (
          <section
            className={`ft-club-hero${accent ? ' has-club-color' : ''}`}
            data-bs-theme="dark"
            style={accent ? { '--ft-club-1': accent, '--ft-club-2': accent2 } : undefined}
            aria-labelledby="ft-club-name"
          >
            <span className="ft-club-crest">
              {team.crest && <img src={team.crest} alt="" width="96" height="96" />}
            </span>
            <div className="ft-club-main">
              <h2 id="ft-club-name" className="ft-club-name" title={team.name}>{shortTeamName(team.name)}</h2>
              <ul className="ft-club-facts">
                {team.venue && (
                  <li>
                    <Icon name="stadium" size={15} />
                    <span className="visually-hidden">{t('football:team.venue_prefix')}</span> {team.venue}
                  </li>
                )}
                {team.founded != null && (
                  <li>
                    <Icon name="calendar" size={15} /> {t('football:team.founded_prefix')} <span className="ft-num">{team.founded}</span>
                  </li>
                )}
                {team.coachName && (
                  <li>
                    <Icon name="user" size={15} /> {t('football:team.coach_prefix')} {team.coachName}
                  </li>
                )}
                {team.clubColors && (
                  <li>
                    {colors.length > 0 ? (
                      <span className="ft-club-swatches" aria-hidden="true">
                        {colors.map((c, i) => <span key={i} style={{ background: c }} />)}
                      </span>
                    ) : (
                      <Icon name="shirt" size={15} />
                    )}
                    {team.clubColors}
                  </li>
                )}
              </ul>
              {team.website && (
                <a className="ft-club-site" href={team.website} target="_blank" rel="noreferrer">
                  {t('football:team.website')} <Icon name="external" size={14} className="ft-icon-inline" />
                </a>
              )}
            </div>

            <div className="ft-club-action">
              {token ? (
                /*
                 * Vong tia phai la the RIENG ben canh nut, khong the dung ::before cua nut:
                 * .btn co overflow:hidden (de gon song khong tran ra) nen vong tia lan
                 * ra ngoai se bi cat cut.
                 */
                <span className="ft-follow-wrap">
                  <button
                    className={`btn fw-semibold ft-follow-btn${
                      isFollowing ? ' btn-warning' : ' btn-outline-light'
                    }${followBurst ? ' ft-follow-burst' : ''}`}
                    onClick={toggleFollow}
                    disabled={followBusy}
                  >
                    <Icon name={isFollowing ? 'check' : 'star'} size={16} className="ft-icon-inline" /> {isFollowing ? t('football:team.following') : t('football:team.follow')}
                  </button>
                  {followBurst && (
                    <span
                      className="ft-follow-ring"
                      aria-hidden="true"
                      onAnimationEnd={() => setFollowBurst(false)}
                    />
                  )}
                </span>
              ) : (
                <span className="ft-club-login">{t('football:team.login_to_follow')}</span>
              )}
            </div>
          </section>
          )}

          <TeamMatches
            teamId={teamId}
            teamName={team?.name}
            onSelectMatch={onSelectMatch}
            onSettled={() => setMatchesSettled(true)}
          />

          {/*
            F-37 (Phase 6): API co the khong tra `squad` (thieu du lieu) - truoc day doc .length cua
            undefined lam vo ca trang. Thieu du lieu va doi hinh rong deu hien cung thong bao
            "chua co doi hinh" (nguon du lieu khong co), khong bia cau thu.
          */}
          {!team ? null : !Array.isArray(team.squad) || team.squad.length === 0 ? (
            <>
              <h3 className="ft-club-section">{t('football:team.squad')}</h3>
              <EmptyState icon="community">{t('football:team.squad_unavailable')}</EmptyState>
            </>
          ) : (
            <>
              <h3 className="ft-club-section">
                {t('football:team.squad')} <span className="ft-club-section-count ft-num">{team.squad.length}</span>
              </h3>
              {groupSquadByPosition(team.squad).map((group) => (
                <section key={group.key} className="ft-squad-group" aria-label={t(`football:team.pos_${group.key}`)}>
                  <h4 className="ft-squad-title">
                    {t(`football:team.pos_${group.key}`)} <span className="ft-num">{group.players.length}</span>
                  </h4>
                  <ul className="ft-squad-grid ft-stagger">
                    {group.players.map((p) => (
                      <li key={p.id}>
                        <a
                          href={playerSearchUrl(p.name, team.name)}
                          target="_blank"
                          rel="noreferrer"
                          className="ft-squad-card"
                        >
                          {/* Phase 7: avatar dung chung - anh da xac minh (id + ten) hoac chu cai dau.
                              p.photoUrl cua backend (ghep theo ten, P-07c) co chu dich khong dung. */}
                          <PlayerAvatar name={p.name} playerId={p.id} size={64} />
                          <span className="ft-squad-text">
                            <span className="ft-squad-name">{p.name}</span>
                            <span className="ft-squad-meta">
                              {p.nationality && <span>{p.nationality}</span>}
                              {p.age != null && (
                                <span>
                                  <span className="ft-num">{p.age}</span> {t('football:team.player_age_suffix')}
                                </span>
                              )}
                              {group.key === 'other' && p.position && <span>{p.position}</span>}
                            </span>
                          </span>
                          {p.jerseyNumber != null && <span className="ft-squad-number ft-num">{p.jerseyNumber}</span>}
                        </a>
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
              <PhotoCredits players={team.squad.map((p) => ({ id: p.id, name: p.name }))} />
            </>
          )}
        </div>
      )}
    </div>
  )
}