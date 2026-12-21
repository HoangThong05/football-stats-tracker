import { useState, useEffect } from 'react'
import { API_BASE, authHeaders } from '../api'
import { describeError } from '../errors'
import { useTranslation } from '../i18n'
import { shortTeamName } from '../utils'
import RoomChat from './RoomChat'
import BadgeFlair from './BadgeFlair'
import { confirmDialog } from './ConfirmDialog'
import EmptyState from './EmptyState'
import { Icon } from './icons'

function translateError(code, t) {
  if (!code) return null
  const key = `ml_err_${code}`
  const translated = t(key)
  return translated !== key ? translated : describeError(code, t)
}

export default function MiniLeague({ token, onBack, onSelectUser, myUserId }) {
  const { t, lang } = useTranslation()
  const [leagues, setLeagues] = useState([])
  const [selected, setSelected] = useState(null)
  const [leaderboard, setLeaderboard] = useState(null)
  // Du doan cua ca phong - backend chi tra ve tran DA lan banh
  const [picks, setPicks] = useState([])
  const [newName, setNewName] = useState('')
  const [joinCode, setJoinCode] = useState('')
  const [loading, setLoading] = useState(false)
  const [msg, setMsg] = useState(null)

  /*
   * F-49 (Phase 6): truoc day co them mot effect [] goi lai fetchMyLeagues luc mount -> /leagues/my
   * goi 2 lan, moi lan dat `selected` moi -> bang diem + du doan cua phong cung bi goi 2 lan.
   * Effect [token] nay da chay luc mount va chay lai khi doi tai khoan - du cho moi truong hop.
   */
  useEffect(() => { if (token) fetchMyLeagues() }, [token])

  useEffect(() => { if (selected) fetchLeaderboard(selected.id) }, [selected])

  async function fetchMyLeagues() {
    const res = await fetch(`${API_BASE}/leagues/my`, { headers: authHeaders(token) })
    if (res.ok) {
      const data = await res.json()
      setLeagues(data)
      if (data.length > 0 && !selected) {
        setSelected(data[0])
      }
    }
  }

  async function fetchLeaderboard(id) {
    setLeaderboard(null)
    setPicks([])
    const res = await fetch(`${API_BASE}/leagues/${id}/leaderboard`, { headers: authHeaders(token) })
    if (res.ok) setLeaderboard(await res.json())

    // Phan phu: hong thi bang diem van hien binh thuong
    fetch(`${API_BASE}/leagues/${id}/picks`, { headers: authHeaders(token) })
      .then((r) => (r.ok ? r.json() : []))
      .then(setPicks)
      .catch(() => {})
  }

  async function refreshAndSelect(targetId) {
    const res = await fetch(`${API_BASE}/leagues/my`, { headers: authHeaders(token) })
    if (res.ok) {
      const data = await res.json()
      setLeagues(data)
      const target = data.find(l => l.id === targetId)
      if (target) setSelected(target)
    }
  }

  async function createLeague() {
    if (!newName.trim()) return
    setLoading(true)
    const res = await fetch(`${API_BASE}/leagues`, {
      method: 'POST',
      headers: { ...authHeaders(token), 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: newName.trim() })
    })
    if (res.ok) {
      const league = await res.json()
      setMsg({ type: 'ok', text: `${t('ml_create_success')} ${league.inviteCode}` })
      setNewName('')
      await refreshAndSelect(league.id)
    } else {
      const err = await res.json().catch(() => ({}))
      setMsg({ type: 'err', text: translateError(err.message, t) || t('ml_create_error') })
    }
    setLoading(false)
  }

  async function joinLeague() {
    if (!joinCode.trim()) return
    setLoading(true)
    const res = await fetch(`${API_BASE}/leagues/join`, {
      method: 'POST',
      headers: { ...authHeaders(token), 'Content-Type': 'application/json' },
      body: JSON.stringify({ inviteCode: joinCode.trim().toUpperCase() })
    })
    if (res.ok) {
      const league = await res.json()
      setMsg({ type: 'ok', text: `${t('ml_join_success')} "${league.name}"` })
      setJoinCode('')
      await refreshAndSelect(league.id)
    } else {
      const err = await res.json().catch(() => ({}))
      setMsg({ type: 'err', text: translateError(err.message, t) || t('ml_join_error') })
    }
    setLoading(false)
  }

  async function leaveLeague(id) {
    if (!(await confirmDialog({ message: t('ml_confirm_leave'), confirmText: t('ml_leave_btn'), danger: true }))) return
    const res = await fetch(`${API_BASE}/leagues/${id}/leave`, {
      method: 'DELETE', headers: authHeaders(token)
    })
    if (res.ok) {
      setMsg({ type: 'ok', text: t('ml_leave_success') })
      setSelected(null)
      setLeaderboard(null)
      const res2 = await fetch(`${API_BASE}/leagues/my`, { headers: authHeaders(token) })
      if (res2.ok) {
        const data = await res2.json()
        setLeagues(data)
        if (data.length > 0) setSelected(data[0])
      }
    } else {
      const err = await res.json().catch(() => ({}))
      setMsg({ type: 'err', text: translateError(err.message, t) || t('err_unknown') })
    }
  }

  async function deleteLeague(id) {
    if (!(await confirmDialog({ message: t('ml_confirm_delete'), confirmText: t('ml_delete_btn'), danger: true }))) return
    const res = await fetch(`${API_BASE}/leagues/${id}`, {
      method: 'DELETE', headers: authHeaders(token)
    })
    if (res.ok) {
      setMsg({ type: 'ok', text: t('ml_delete_success') })
      setSelected(null)
      setLeaderboard(null)
      const res2 = await fetch(`${API_BASE}/leagues/my`, { headers: authHeaders(token) })
      if (res2.ok) {
        const data = await res2.json()
        setLeagues(data)
        if (data.length > 0) setSelected(data[0])
      }
    } else {
      const err = await res.json().catch(() => ({}))
      setMsg({ type: 'err', text: translateError(err.message, t) || t('err_unknown') })
    }
  }

if (!token) {
    return (
      <div>
        <button className="btn btn-link ps-0 mb-3" onClick={onBack}>
          {t('back_standings')}
        </button>
        <EmptyState icon="shield">{t('ml_login_hint')}</EmptyState>
      </div>
    )
  }

  /** Ket qua cham diem cua mot du doan trong phong (doc tu points backend, khong tinh lai). */
  const pickOutcome = (pts) =>
    pts == null ? 'pending' : pts === 3 || pts === 6 ? 'exact' : pts === 1 || pts === 2 ? 'outcome' : 'miss'

  return (
    <div className="ft-ml">
      <button className="btn btn-link ps-0 mb-3" onClick={onBack}>
        {t('back_standings')}
      </button>

      <h3 className="ft-page-title">
        <Icon name="shield" size={20} />
        {t('ml_intro_title')}
      </h3>

      {msg && (
        <div className={`ft-ml-msg ${msg.type === 'ok' ? 'is-ok' : 'is-err'}`} role={msg.type === 'ok' ? 'status' : 'alert'}>
          <Icon name={msg.type === 'ok' ? 'check' : 'alert'} size={18} />
          <span>{msg.text}</span>
          <button type="button" className="ft-ml-msg-x" onClick={() => setMsg(null)} aria-label={t('ann_dismiss')}>
            <Icon name="close" size={16} />
          </button>
        </div>
      )}

      <div className="ft-ml-intro">
        <p className="mb-2">{t('ml_intro_what')}</p>
        <ol className="ft-ml-steps">
          <li>{t('ml_intro_step1')}</li>
          <li>{t('ml_intro_step2')}</li>
          <li>{t('ml_intro_step3')}</li>
        </ol>
      </div>

      <div className="ft-ml-actions">
        <section className="ft-ml-action">
          <h4 className="ft-ml-action-title">
            <Icon name="plus" size={16} />
            {t('ml_create_title')}
          </h4>
          <input className="form-control" value={newName}
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && createLeague()}
            aria-label={t('ml_create_title')}
            placeholder={t('ml_create_placeholder')} />
          <button type="button" className="btn btn-primary fw-semibold"
            onClick={createLeague} disabled={loading || !newName.trim()}>
            {t('ml_create_btn')}
          </button>
        </section>

        <section className="ft-ml-action">
          <h4 className="ft-ml-action-title">
            <Icon name="key" size={16} />
            {t('ml_join_title')}
          </h4>
          <input className="form-control ft-ml-code-input" value={joinCode}
            onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
            onKeyDown={(e) => e.key === 'Enter' && joinLeague()}
            aria-label={t('ml_join_title')}
            placeholder={t('ml_join_placeholder')} maxLength={6} />
          <button type="button" className="btn btn-primary fw-semibold"
            onClick={joinLeague} disabled={loading || joinCode.length !== 6}>
            {t('ml_join_btn')}
          </button>
        </section>
      </div>

      {leagues.length > 0 && (
        <div className="mb-3">
          <h4 className="ft-ml-section-title">{t('ml_my_rooms')}</h4>
          <div className="ft-ml-rooms" role="group" aria-label={t('ml_my_rooms')}>
            {leagues.map((l) => (
              <button key={l.id} type="button"
                className={l.id === selected?.id ? 'ft-ml-room active' : 'ft-ml-room'}
                aria-pressed={l.id === selected?.id}
                onClick={() => setSelected(l)}>
                <span className="ft-ml-room-name">{l.name}</span>
                <span className="ft-ml-room-count">{l.memberCount} {t('ml_members_count')}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {selected && (
        <section className="ft-ml-detail">
          <header className="ft-ml-detail-head">
            <div className="ft-ml-detail-id">
              <h4 className="ft-ml-detail-name" title={selected.name}>{selected.name}</h4>
              <div className="ft-ml-invite">
                <span className="ft-ml-invite-label">{t('ml_invite_code')}</span>
                <code className="ft-ml-invite-code">{selected.inviteCode}</code>
                <button type="button" className="btn btn-sm btn-outline-secondary"
                  onClick={() => {
                    navigator.clipboard.writeText(selected.inviteCode)
                    setMsg({ type: 'ok', text: t('ml_copy_success') })
                  }}>
                  {t('ml_copy_btn')}
                </button>
              </div>
            </div>
            <div>
              {selected.isOwner ? (
                <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => deleteLeague(selected.id)}>
                  {t('ml_delete_btn')}
                </button>
              ) : (
                <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => leaveLeague(selected.id)}>
                  {t('ml_leave_btn')}
                </button>
              )}
            </div>
          </header>

          {!leaderboard ? (
            <p className="text-secondary text-center mb-0" role="status">{t('ml_loading')}</p>
          ) : leaderboard.entries.length === 0 ? (
            <EmptyState icon="trophy">{t('ml_no_predictions')}</EmptyState>
          ) : (
            <div className="table-responsive ft-ml-table-wrap">
              <table className="table align-middle mb-0 ft-ml-table">
                <caption className="visually-hidden">
                  {t('ml_board_caption').replace('{name}', selected.name)}
                </caption>
                <thead>
                  <tr>
                    <th scope="col" className="ft-col-pos">{t('ml_col_rank')}</th>
                    <th scope="col">{t('ml_col_member')}</th>
                    <th scope="col" className="text-center d-none d-sm-table-cell">{t('ml_col_played')}</th>
                    <th scope="col" className="text-center d-none d-sm-table-cell">{t('ml_col_exact')}</th>
                    <th scope="col" className="text-center ft-ml-col-pts">{t('ml_col_points')}</th>
                  </tr>
                </thead>
                <tbody>
                  {leaderboard.entries.map((e) => {
                    const mine = myUserId != null && Number(e.userId) === Number(myUserId)
                    return (
                      <tr key={e.name} className={mine ? 'is-me' : undefined}>
                        <td className="ft-col-pos">
                          <span className="ft-pos-wrap">
                            <span className="ft-pos">{e.rank}</span>
                            {e.rank <= 3 && <Icon name="medal" size={18} className={`ft-medal ft-medal-${e.rank}`} />}
                          </span>
                        </td>
                        <td>
                          <span className="ft-ml-member">
                            <button type="button" className="ft-name-link ft-ml-member-name"
                              onClick={() => onSelectUser(e.userId)} title={e.name}>
                              {e.name}
                            </button>
                            <BadgeFlair code={e.featuredBadge} />
                            {mine && <span className="ft-lb-you">{t('lb_you')}</span>}
                          </span>
                          {/* Man hinh hep: so tran / dung ti so nam duoi ten (cot rieng bi an) */}
                          <span className="ft-ml-member-sub d-sm-none">
                            {e.scoredPredictions} {t('ml_col_played').toLowerCase()} · {e.exactScores} {t('ml_col_exact').toLowerCase()}
                          </span>
                        </td>
                        <td className="text-center ft-num d-none d-sm-table-cell">{e.scoredPredictions}</td>
                        <td className="text-center ft-num d-none d-sm-table-cell">{e.exactScores}</td>
                        <td className="text-center ft-ml-col-pts">
                          <span className="ft-lb-points">{e.totalPoints}</span>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}

          <RoomChat token={token} leagueId={selected.id} myUserId={myUserId}
            onSelectUser={onSelectUser} />

          {picks.length > 0 && (
            <div className="mt-4">
              <h4 className="ft-ml-section-title">
                <Icon name="eye" size={16} />
                {t('ml_picks_title')}
              </h4>
              <p className="text-secondary small mb-3">{t('ml_picks_note')}</p>

              <ul className="ft-ml-picks">
                {picks.map((m) => (
                  <li key={m.matchId} className="ft-ml-pick-match">
                    <div className="ft-ml-pick-head">
                      <span className="ft-ml-pick-teams">
                        <span className="ft-ml-pick-team" title={m.homeTeam}>{shortTeamName(m.homeTeam)}</span>
                        <span className="ft-ml-pick-score">
                          {m.actualHomeScore ?? '-'}–{m.actualAwayScore ?? '-'}
                        </span>
                        <span className="ft-ml-pick-team" title={m.awayTeam}>{shortTeamName(m.awayTeam)}</span>
                      </span>
                      <span className="ft-ml-pick-meta" data-league={m.competition}>
                        {m.competition} · {new Date(m.utcDate).toLocaleDateString(lang === 'vi' ? 'vi-VN' : 'en-GB')}
                      </span>
                    </div>

                    <ul className="ft-ml-pick-list">
                      {m.picks.map((p) => {
                        const o = pickOutcome(p.points)
                        return (
                          <li key={p.name} className="ft-ml-pick">
                            <span className="ft-ml-pick-name" title={p.name}>
                              {p.name}
                              <BadgeFlair code={p.featuredBadge} />
                            </span>
                            <span className="ft-ml-pick-guess">{p.homeScore}–{p.awayScore}</span>
                            <span className={`ft-ml-pick-pts is-${o}`}>
                              {p.points == null ? '…' : `+${p.points}`}
                            </span>
                            {(p.points === 2 || p.points === 6) && (
                              <span className="ft-x2-chip" title={t('x2_earned')}>×2</span>
                            )}
                          </li>
                        )
                      })}
                    </ul>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}

      {leagues.length === 0 && <EmptyState icon="shield">{t('ml_empty')}</EmptyState>}
    </div>
  )
}
