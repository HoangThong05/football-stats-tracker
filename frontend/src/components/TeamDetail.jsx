import { shortTeamName } from '../utils'
import { useEffect, useState } from 'react'
import { API_BASE, authHeaders } from '../api'
import { useTranslation } from '../i18n'
import Loading from './Loading'
import TeamMatches from './TeamMatches'

const POSITION_LABELS = {
  Goalkeeper: 'Thủ môn',
  Defender: 'Hậu vệ',
  Midfielder: 'Tiền vệ',
  Attacker: 'Tiền đạo',
}
const POSITION_ORDER = ['Goalkeeper', 'Defender', 'Midfielder', 'Attacker']

function groupSquadByPosition(squad) {
  const groups = {}
  squad.forEach((p) => {
    const key = p.position || 'Khác'
    if (!groups[key]) groups[key] = []
    groups[key].push(p)
  })
  return POSITION_ORDER.filter((pos) => groups[pos])
    .map((pos) => ({ position: pos, label: POSITION_LABELS[pos] || pos, players: groups[pos] }))
    .concat(
      Object.keys(groups)
        .filter((k) => !POSITION_ORDER.includes(k))
        .map((k) => ({ position: k, label: k, players: groups[k] }))
    )
}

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

  useEffect(() => {
    setLoading(true)
    setError(null)
    setTeam(null)

    fetch(`${API_BASE}/teams/${teamId}`)
      .then((res) => {
        if (!res.ok) {
          if (res.status === 404) throw new Error('Đội bóng này chưa có dữ liệu chi tiết')
          throw new Error(`Loi ${res.status}`)
        }
        return res.json()
      })
      .then((data) => {
        // F-37 (Phase 6): phan hoi khong phai doi bong (rong / sai dang) -> bao "chua co du lieu" nhu 404
        if (!data || typeof data !== 'object' || Array.isArray(data)) {
          throw new Error('Đội bóng này chưa có dữ liệu chi tiết')
        }
        setTeam(data)
      })
      .catch((err) => setError(err.message))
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

  return (
    <div className="ft-fade">
      <button className="btn btn-link ps-0 mb-3" onClick={onBack}>
        {t('back_standings')}
      </button>

      {loading && <Loading />}
      {error && (
        <div className="alert alert-danger">
          {t('error_generic')} {error}
        </div>
      )}

      {!loading && !error && team && (
        <>
          <div className="ft-team-hero p-4 mb-4">
            <div className="d-flex align-items-center gap-4 flex-wrap">
              {team.crest && <img src={team.crest} alt="" className="crest-big" />}
              <div className="flex-grow-1">
                <h2 className="h3 mb-2 fw-bold" title={team.name}>{shortTeamName(team.name)}</h2>
                <div className="d-flex flex-wrap column-gap-4 row-gap-1">
                  {team.venue && (
                    <div className="text-muted small">
                      {t('team_venue_prefix')} {team.venue}
                    </div>
                  )}
                  {team.founded != null && (
                    <div className="text-muted small">
                      {t('team_founded_prefix')} {team.founded}
                    </div>
                  )}
                  {team.clubColors && <div className="text-muted small">🎽 {team.clubColors}</div>}
                  {team.coachName && (
                    <div className="text-muted small">
                      {t('team_coach_prefix')} {team.coachName}
                    </div>
                  )}
                </div>
                {team.website && (
                  <div className="small mt-2">
                    <a href={team.website} target="_blank" rel="noreferrer">
                      {t('team_website')}
                    </a>
                  </div>
                )}
              </div>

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
                    {isFollowing ? t('team_following') : t('team_follow')}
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
                <span className="text-muted small">{t('team_login_to_follow')}</span>
              )}
            </div>
          </div>

          <TeamMatches teamId={teamId} teamName={team.name} onSelectMatch={onSelectMatch} />

          {/*
            F-37 (Phase 6): API co the khong tra `squad` (thieu du lieu) - truoc day doc .length cua
            undefined lam vo ca trang. Thieu du lieu va doi hinh rong deu hien cung thong bao
            "chua co doi hinh" (nguon du lieu khong co), khong bia cau thu.
          */}
          {!Array.isArray(team.squad) || team.squad.length === 0 ? (
            <>
              <h3 className="h5 mb-3">{t('team_squad')}</h3>
              <div className="alert alert-secondary d-flex align-items-start gap-2">
                <span style={{ fontSize: '1.3rem', lineHeight: 1 }}>👥</span>
                <span>{t('team_squad_unavailable')}</span>
              </div>
            </>
          ) : (
            <>
              <h3 className="h5 mb-3">{t('team_squad')}</h3>
              {groupSquadByPosition(team.squad).map((group) => (
                <div key={group.position} className="mb-4">
                  <h6 className="fw-bold text-uppercase small text-secondary mb-3" style={{ letterSpacing: '1px' }}>
                    {group.label}
                  </h6>
                  <div className="row g-3">
                    {group.players.map((p) => (
                      <div key={p.id} className="col-6 col-md-3">
                        <a href={playerSearchUrl(p.name, team.name)} target="_blank" rel="noreferrer" className="text-decoration-none">
                          <div className="ft-card p-3 text-center h-100">
                            {p.photoUrl ? (
                              <img
                                src={p.photoUrl}
                                alt={p.name}
                                className="rounded-circle mb-2"
                                style={{ width: 72, height: 72, objectFit: 'cover' }}
                                loading="lazy"
                              />
                            ) : (
                              /* Nguon du lieu hien tai khong co anh cau thu -> dung chu cai dau ten,
                                 nhin gon hon la mot loat o xam giong het nhau */
                              <div className="ft-player-avatar mb-2" aria-hidden="true">
                                {p.name.charAt(0).toUpperCase()}
                              </div>
                            )}
                            {p.jerseyNumber != null && (
                              <div className="fw-bold small text-secondary mb-1">#{p.jerseyNumber}</div>
                            )}
                            <div className="fw-semibold small text-body">{p.name}</div>
                            {p.nationality && (
                              <div className="text-secondary small text-truncate">{p.nationality}</div>
                            )}
                            {p.age != null && (
                              <div className="text-secondary small">
                                <span className="ft-num">{p.age}</span> {t('team_player_age_suffix')}
                              </div>
                            )}
                          </div>
                        </a>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </>
          )}
        </>
      )}
    </div>
  )
}