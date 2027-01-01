import { useEffect, useRef, useState } from 'react'
import { API_BASE, authHeaders } from '../api'
import { explainError, responseError } from '../errors'
import { useTranslation } from 'react-i18next'
import { shortTeamName } from '../utils'
import RoomChat from './RoomChat'
import BadgeFlair from './BadgeFlair'
import { confirmDialog } from './ConfirmDialog'
import { toast } from '../ui/toast'
import EmptyState from './EmptyState'
import ErrorState from './ErrorState'
import Loading from './Loading'
import { Icon } from './icons'
import Podium from './Podium'
import { formatDate } from '../i18n/format'

// Ma loi nghiep vu cua API phong -> cau rieng. Con lai (mat mang, 5xx...) errors.js phan theo ma HTTP
const ERROR_CODES = ['already_joined', 'rate_limited', 'invite_code_invalid', 'league_not_found', 'owner_cannot_leave',
  'not_a_member', 'not_owner', 'room_name_blank', 'user_not_found']
const knownErrors = (t) => Object.fromEntries(ERROR_CODES.map((c) => [c, t(`miniLeague:ml.err_${c}`)]))

export default function MiniLeague({ token, isAdmin, onBack, onSelectUser, myUserId }) {
  const { t, i18n: { language: lang } } = useTranslation()
  const [leagues, setLeagues] = useState([])
  const [loaded, setLoaded] = useState(false) // chua tai xong thi khong noi "chua tham gia phong nao"
  const [listError, setListError] = useState(null)
  const [selected, setSelected] = useState(null)
  const [leaderboard, setLeaderboard] = useState(null)
  const [boardError, setBoardError] = useState(null)
  const boardSeq = useRef(0)
  // Du doan cua ca phong - backend chi tra ve tran DA lan banh
  const [picks, setPicks] = useState([])
  const [newName, setNewName] = useState('')
  const [joinCode, setJoinCode] = useState('')
  const [loading, setLoading] = useState(false)
  const busy = useRef(false) // chan bam/Enter lap truoc khi giao dien kip khoa nut
  const msgRef = useRef(null)
  const [msg, setMsg] = useState(null)
  const [copiedCode, setCopiedCode] = useState(null) // ma moi vua sao chep - doi phong thi nut tu ve nhu cu

  /*
   * F-49 (Phase 6): truoc day co them mot effect [] goi lai fetchMyLeagues luc mount -> /leagues/my
   * goi 2 lan, moi lan dat `selected` moi -> bang diem + du doan cua phong cung bi goi 2 lan.
   * Effect [token] nay da chay luc mount va chay lai khi doi tai khoan - du cho moi truong hop.
   */
  useEffect(() => { if (token) loadRooms().then((data) => { if (data) keepSelection(data) }) }, [token])

  useEffect(() => { if (selected) fetchLeaderboard(selected.id) }, [selected])

  // Nut roi/xoa nam xa dau trang tren dien thoai: keo thong bao vao tam nhin. Nut vua bam da bien mat
  // (tai lai xong) thi dua tieu diem ban phim ve thong bao thay vi roi ve dau trang
  useEffect(() => {
    msgRef.current?.scrollIntoView({ block: 'nearest' })
    if (document.activeElement === document.body) msgRef.current?.focus({ preventScroll: true })
  }, [msg])

  /** Tai danh sach phong. Loi -> null va giu nguyen danh sach dang hien. */
  async function loadRooms() {
    try {
      const res = await fetch(`${API_BASE}/leagues/my`, { headers: authHeaders(token) })
      if (!res.ok) throw await responseError(res)
      const data = await res.json()
      setLeagues(data)
      setListError(null)
      return data
    } catch (err) {
      setListError(err)
      return null
    } finally {
      setLoaded(true)
    }
  }

  // Phong dang xem khong con trong danh sach (hoac chua chon phong nao) -> phong dau
  function keepSelection(data) {
    if (!data.some((l) => l.id === selected?.id)) setSelected(data[0] || null)
  }

  /** Nguoi dung bam "Tai lai danh sach phong" / "Thu lai". */
  async function reloadRooms() {
    if (busy.current) return
    busy.current = true
    setLoading(true)
    const data = await loadRooms()
    if (data) {
      keepSelection(data)
      setMsg({ type: 'ok', text: t('miniLeague:ml.rooms_reloaded') })
    } else if (leagues.length > 0) {
      setMsg({ type: 'err', text: t('miniLeague:ml.rooms_reload_failed'), reload: true })
    }
    busy.current = false
    setLoading(false)
  }

  async function fetchLeaderboard(id) {
    const seq = ++boardSeq.current // doi phong giua chung: cau tra loi cua phong truoc bi bo
    const current = () => seq === boardSeq.current
    setLeaderboard(null)
    setBoardError(null)
    setPicks([])
    try {
      const res = await fetch(`${API_BASE}/leagues/${id}/leaderboard`, { headers: authHeaders(token) })
      if (!res.ok) throw await responseError(res)
      const data = await res.json()
      if (current()) setLeaderboard(data)
    } catch (err) {
      if (current()) setBoardError(err)
    }
    if (!current()) return

    // Phan phu: hong thi bang diem van hien binh thuong
    fetch(`${API_BASE}/leagues/${id}/picks`, { headers: authHeaders(token) })
      .then((r) => (r.ok ? r.json() : []))
      .then((data) => { if (current()) setPicks(data) })
      .catch(() => {})
  }

  /**
   * Gui MOT thao tac ghi (tao / tham gia / roi / xoa): khoa nut trong luc cho va LUON mo lai (F-63).
   * Khong bao gio tu gui lai. Loi khong co ma HTTP = khong nhan duoc cau tra loi: may chu co the DA lam xong,
   * nen khong noi "that bai" ma de nguoi dung tai lai danh sach phong de kiem tra truoc khi thu lai.
   */
  async function mutate(path, options, onDone) {
    if (busy.current) return
    busy.current = true
    setLoading(true)
    setMsg(null)
    try {
      const res = await fetch(`${API_BASE}/leagues${path}`, options)
      if (!res.ok) throw await responseError(res)
      await onDone(res)
    } catch (err) {
      const text = explainError(err, t, knownErrors(t))
      setMsg(err.status ? { type: 'err', text } : { type: 'err', text: t('miniLeague:ml.unsure'), reload: true })
    } finally {
      busy.current = false
      setLoading(false)
    }
  }

  const postJson = (body) => ({
    method: 'POST',
    headers: { ...authHeaders(token), 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  })

  // Vao phong vua tao / vua tham gia. Tai lai danh sach hong thi them thang phong backend vua tra ve
  async function showNewRoom(league) {
    const data = await loadRooms()
    if (!data) setLeagues((list) => [...list.filter((l) => l.id !== league.id), league])
    setSelected(data?.find((l) => l.id === league.id) || league)
  }

  async function createLeague() {
    if (!newName.trim()) return
    await mutate('', postJson({ name: newName.trim() }), async (res) => {
      const league = await res.json()
      setMsg({ type: 'ok', text: `${t('miniLeague:ml.create_success')} ${league.inviteCode}` })
      setNewName('')
      await showNewRoom(league)
    })
  }

  async function joinLeague() {
    if (!joinCode.trim()) return
    await mutate('/join', postJson({ inviteCode: joinCode.trim().toUpperCase() }), async (res) => {
      const league = await res.json()
      setMsg({ type: 'ok', text: `${t('miniLeague:ml.join_success')} "${league.name}"` })
      setJoinCode('')
      await showNewRoom(league)
    })
  }

  // Roi / xoa xong: bo phong do khoi danh sach roi tai lai; tai lai hong thi van con danh sach dung
  async function dropRoom(id, path, success) {
    await mutate(path, { method: 'DELETE', headers: authHeaders(token) }, async () => {
      const rest = leagues.filter((l) => l.id !== id)
      setMsg({ type: 'ok', text: success })
      setLeagues(rest)
      setSelected(null)
      setLeaderboard(null)
      const data = await loadRooms()
      setSelected((data || rest)[0] || null)
    })
  }

  async function leaveLeague(id) {
    if (!(await confirmDialog({ message: t('miniLeague:ml.confirm_leave'), confirmText: t('miniLeague:ml.leave_btn'), danger: true }))) return
    await dropRoom(id, `/${id}/leave`, t('miniLeague:ml.leave_success'))
  }

  async function deleteLeague(id) {
    if (!(await confirmDialog({ message: t('miniLeague:ml.confirm_delete'), confirmText: t('miniLeague:ml.delete_btn'), danger: true }))) return
    await dropRoom(id, `/${id}`, t('miniLeague:ml.delete_success'))
  }

  // Bao bang toast: hien ngay ca khi dang cuon xa dau trang. Trinh duyet chan bo nho tam -> noi ro de chep tay
  async function copyInvite(code) {
    try {
      await navigator.clipboard.writeText(code)
      setCopiedCode(code)
      toast.success(t('miniLeague:ml.copy_success'))
    } catch {
      toast.error(t('miniLeague:ml.copy_failed'))
    }
  }

  if (!token) {
    return (
      <div>
        <button className="btn btn-link ps-0 mb-3" onClick={onBack}>
          {t('common:back.standings')}
        </button>
        <EmptyState icon="shield">{t('miniLeague:ml.login_hint')}</EmptyState>
      </div>
    )
  }

  /** Ket qua cham diem cua mot du doan trong phong (doc tu points backend, khong tinh lai). */
  /** Ky tu dau ten phong (o nhan dien phong) - chi trang tri. */
  const monogram = (name) => (String(name || '?').trim().charAt(0) || '?').toUpperCase()
  const roleChip = (isOwner) => (
    <span className={`ft-ml-role ${isOwner ? 'is-owner' : 'is-member'}`}>
      <Icon name={isOwner ? 'key' : 'user'} size={12} />
      {isOwner ? t('miniLeague:ml.role_owner') : t('miniLeague:ml.role_member')}
    </span>
  )

  const pickOutcome = (pts) =>
    pts == null ? 'pending' : pts === 3 || pts === 6 ? 'exact' : pts === 1 || pts === 2 ? 'outcome' : 'miss'

  return (
    <div className="ft-ml">
      <button className="btn btn-link ps-0 mb-3" onClick={onBack}>
        {t('common:back.standings')}
      </button>

      <h3 className="ft-page-title">
        <Icon name="shield" size={20} />
        {t('common:nav.mini_league')}
      </h3>

      {msg && (
        <div ref={msgRef} tabIndex={-1} className={`ft-ml-msg ${msg.type === 'ok' ? 'is-ok' : 'is-err'}`} role={msg.type === 'ok' ? 'status' : 'alert'}>
          <Icon name={msg.type === 'ok' ? 'check' : 'alert'} size={18} />
          <span>{msg.text}</span>
          {msg.reload && (
            <button type="button" className="btn btn-sm btn-outline-secondary" aria-busy={loading || undefined} onClick={reloadRooms}>
              {t('miniLeague:ml.reload_rooms')}
            </button>
          )}
          <button type="button" className="ft-ml-msg-x" onClick={() => setMsg(null)} aria-label={t('notifications:ann.dismiss')}>
            <Icon name="close" size={16} />
          </button>
        </div>
      )}

      <details className="ft-ml-intro">
        <summary>{t('miniLeague:ml.intro_title')}</summary>
        <p className="mb-2">{t('miniLeague:ml.intro_what')}</p>
        <ol className="ft-ml-steps">
          <li>{t('miniLeague:ml.intro_step1')}</li>
          <li>{t('miniLeague:ml.intro_step2')}</li>
          <li>{t('miniLeague:ml.intro_step3')}</li>
        </ol>
      </details>

      {/* Tai khoan quan tri khong thi dau: khong tao / vao phong. Phong da o tu truoc van xem, nhan tin, roi / xoa duoc */}
      {isAdmin && (
        <div className="ft-predict-notice is-login" role="status">
          <Icon name="admin" size={18} />
          <span>{t('miniLeague:ml.admin_hint')}</span>
        </div>
      )}
      {!isAdmin && (
      <div className="ft-ml-actions">
        <section className="ft-ml-action">
          <h4 className="ft-ml-action-title">
            <Icon name="plus" size={16} />
            {t('miniLeague:ml.create_title')}
          </h4>
          <input className="form-control" value={newName}
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && createLeague()}
            aria-label={t('miniLeague:ml.create_title')}
            placeholder={t('miniLeague:ml.create_placeholder')} />
          <button type="button" className="btn btn-primary fw-semibold"
            onClick={createLeague} disabled={loading || !newName.trim()}>
            {t('miniLeague:ml.create_btn')}
          </button>
        </section>

        <section className="ft-ml-action">
          <h4 className="ft-ml-action-title">
            <Icon name="key" size={16} />
            {t('miniLeague:ml.join_title')}
          </h4>
          <input className="form-control ft-ml-code-input" value={joinCode}
            onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
            onKeyDown={(e) => e.key === 'Enter' && joinLeague()}
            aria-label={t('miniLeague:ml.join_title')}
            placeholder={t('miniLeague:ml.join_placeholder')} maxLength={6} />
          <button type="button" className="btn btn-primary fw-semibold"
            onClick={joinLeague} disabled={loading || joinCode.length !== 6}>
            {t('miniLeague:ml.join_btn')}
          </button>
        </section>
      </div>
      )}

      {leagues.length > 0 && (
        <div className="mb-3">
          <h4 className="ft-ml-section-title">{t('miniLeague:ml.my_rooms')}</h4>
          <div className="ft-ml-rooms" role="group" aria-label={t('miniLeague:ml.my_rooms')}>
            {leagues.map((l) => (
              <button key={l.id} type="button"
                className={l.id === selected?.id ? 'ft-ml-room active' : 'ft-ml-room'}
                aria-pressed={l.id === selected?.id}
                title={l.name}
                onClick={() => setSelected(l)}>
                <span className="ft-ml-room-mono" aria-hidden="true">{monogram(l.name)}</span>
                <span className="ft-ml-room-text">
                  <span className="ft-ml-room-name">{l.name}</span>
                  <span className="ft-ml-room-meta">
                    <span className="ft-ml-room-count">
                      <Icon name="community" size={13} /> {l.memberCount} {t('miniLeague:ml.members_count')}
                    </span>
                    {roleChip(l.isOwner)}
                  </span>
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {selected && (
        <section className="ft-ml-detail">
          <header className="ft-ml-detail-head" data-bs-theme="dark">
            <span className="ft-ml-detail-mono" aria-hidden="true">{monogram(selected.name)}</span>
            <div className="ft-ml-detail-id">
              <h4 className="ft-ml-detail-name">{selected.name}</h4>
              <span className="ft-ml-detail-meta">
                <span className="ft-ml-room-count">
                  <Icon name="community" size={14} /> {selected.memberCount} {t('miniLeague:ml.members_count')}
                </span>
                {roleChip(selected.isOwner)}
              </span>
            </div>
            <div className="ft-ml-detail-act">
              {selected.isOwner ? (
                <button type="button" className="btn btn-sm btn-outline-danger" disabled={loading} onClick={() => deleteLeague(selected.id)}>
                  {t('miniLeague:ml.delete_btn')}
                </button>
              ) : (
                <button type="button" className="btn btn-sm btn-outline-secondary" disabled={loading} onClick={() => leaveLeague(selected.id)}>
                  {t('miniLeague:ml.leave_btn')}
                </button>
              )}
            </div>
            <div className="ft-ml-invite">
              <span className="ft-ml-invite-label">{t('miniLeague:ml.invite_code')}</span>
              <code className="ft-ml-invite-code">{selected.inviteCode}</code>
              <button type="button" className="btn btn-sm btn-outline-secondary ft-ml-copy"
                onClick={() => copyInvite(selected.inviteCode)}>
                <Icon name={copiedCode === selected.inviteCode ? 'check' : 'copy'} size={15} />
                {copiedCode === selected.inviteCode ? t('miniLeague:ml.copied') : t('miniLeague:ml.copy_btn')}
              </button>
            </div>
          </header>

          {boardError ? (
            <div className="ft-ml-error">
              <ErrorState error={boardError} known={knownErrors(t)} />
              <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => fetchLeaderboard(selected.id)}>
                {t('miniLeague:ml.retry')}
              </button>
            </div>
          ) : !leaderboard ? (
            <Loading rows={Math.min(Math.max(selected.memberCount || 3, 2), 8)} />
          ) : leaderboard.entries.length === 0 ? (
            <EmptyState icon="trophy">{t('miniLeague:ml.no_predictions')}</EmptyState>
          ) : (
            <>
            <Podium
              label={t('miniLeague:ml.podium')}
              pointsLabel={t('miniLeague:ml.col_points')}
              youLabel={t('predictions:lb.you')}
              items={leaderboard.entries.slice(0, 3).map((e) => ({
                key: e.userId ?? e.name,
                rank: e.rank,
                name: e.name,
                avatarUrl: null,
                points: e.totalPoints,
                meta: `${e.exactScores} ${t('miniLeague:ml.col_exact').toLowerCase()} · ${e.scoredPredictions} ${t('miniLeague:ml.col_played').toLowerCase()}`,
                flair: e.featuredBadge,
                isMe: myUserId != null && Number(e.userId) === Number(myUserId),
                onSelect: () => onSelectUser(e.userId),
              }))}
            />
            {leaderboard.entries.length > 3 && (
            <div className="table-responsive ft-ml-table-wrap">
              <table className="table align-middle mb-0 ft-ml-table">
                <caption className="visually-hidden">
                  {t('miniLeague:ml.board_caption', { name: selected.name })}
                </caption>
                <thead>
                  <tr>
                    <th scope="col" className="ft-col-pos">{t('miniLeague:ml.col_rank')}</th>
                    <th scope="col">{t('miniLeague:ml.col_member')}</th>
                    <th scope="col" className="text-center d-none d-sm-table-cell">{t('miniLeague:ml.col_played')}</th>
                    <th scope="col" className="text-center d-none d-sm-table-cell">{t('miniLeague:ml.col_exact')}</th>
                    <th scope="col" className="text-center ft-ml-col-pts">{t('miniLeague:ml.col_points')}</th>
                  </tr>
                </thead>
                <tbody>
                  {leaderboard.entries.slice(3).map((e) => {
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
                              onClick={() => onSelectUser(e.userId)}>
                              {e.name}
                            </button>
                            <BadgeFlair code={e.featuredBadge} />
                            {mine && <span className="ft-lb-you">{t('predictions:lb.you')}</span>}
                          </span>
                          {/* Man hinh hep: so tran / dung ti so nam duoi ten (cot rieng bi an) */}
                          <span className="ft-ml-member-sub d-sm-none">
                            {e.scoredPredictions} {t('miniLeague:ml.col_played').toLowerCase()} · {e.exactScores} {t('miniLeague:ml.col_exact').toLowerCase()}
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
            </>
          )}

          <RoomChat key={selected.id} token={token} leagueId={selected.id} roomName={selected.name}
            myUserId={myUserId} onSelectUser={onSelectUser} />

          {picks.length > 0 && (
            <div className="mt-4">
              <h4 className="ft-ml-section-title">
                <Icon name="eye" size={16} />
                {t('miniLeague:ml.picks_title')}
              </h4>
              <p className="text-secondary small mb-3">{t('miniLeague:ml.picks_note')}</p>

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
                        {m.competition} · {formatDate(new Date(m.utcDate), lang)}
                      </span>
                    </div>

                    <ul className="ft-ml-pick-list">
                      {m.picks.map((p) => {
                        const o = pickOutcome(p.points)
                        return (
                          <li key={p.name} className="ft-ml-pick">
                            <span className="ft-ml-pick-name">
                              {p.name}
                              <BadgeFlair code={p.featuredBadge} />
                            </span>
                            <span className="ft-ml-pick-guess">{p.homeScore}–{p.awayScore}</span>
                            <span className={`ft-ml-pick-pts is-${o}`}>
                              {p.points == null ? '…' : `+${p.points}`}
                            </span>
                            {(p.points === 2 || p.points === 6) && (
                              <span className="ft-x2-chip" title={t('predictions:x2.earned')}>{t('predictions:x2.mark')}</span>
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

      {!loaded && <Loading rows={6} />}
      {loaded && leagues.length === 0 && (listError ? (
        <div className="ft-ml-error">
          {/* Thao go trong luc thu lai -> loi lan sau duoc trinh doc man hinh doc lai */}
          {!loading && <ErrorState error={listError} known={knownErrors(t)} />}
          <button type="button" className="btn btn-sm btn-outline-secondary" aria-busy={loading || undefined} onClick={reloadRooms}>
            {t('miniLeague:ml.retry')}
          </button>
        </div>
      ) : <EmptyState icon="shield">{t('miniLeague:ml.empty')}</EmptyState>)}
    </div>
  )
}
