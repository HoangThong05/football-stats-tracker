import { useEffect, useRef, useState } from 'react'
import { API_BASE, authHeaders } from '../api'
import { shortTeamName } from '../utils'
import { explainError, responseError } from '../errors'
import { useTranslation } from 'react-i18next'
import EmptyState from './EmptyState'
import { Icon } from './icons'
import { formatDate, formatTime } from '../i18n/format'

/** Gioi han cua nut tang/giam - trung voi thuoc tinh min/max san co cua o nhap (0..20). */
const STEP_MIN = 0
const STEP_MAX = 20
/** Muc tran may chu chap nhan (PredictionService.MAX_SCORE). */
const SERVER_MAX = 99

/**
 * Vi sao ti so chua gui duoc? null = hop le: so nguyen 0..SERVER_MAX.
 * `badInput`: o number chua chu chua thanh so thi value van la ''.
 * F-66: phai chan so le TAI DAY - may chu nhan 1.5 va lang le cat con 1 thay vi bao loi.
 * @returns {{ sides: string[], msg: string } | null}
 */
function scoreProblem(draft, names, card, t) {
  const inputs = card?.querySelectorAll('.ft-stepper-input') || []
  const bad = ['home', 'away'].map((side, i) => {
    const raw = draft?.[side]
    const n = Number(raw)
    if (inputs[i]?.validity?.badInput) return { side, kind: 'not_number' }
    if (raw === '' || Number.isNaN(n)) return { side, kind: 'missing' }
    if (n < 0) return { side, kind: 'negative' }
    if (!Number.isInteger(n)) return { side, kind: 'not_integer' }
    return n > SERVER_MAX ? { side, kind: 'too_high' } : null
  }).filter(Boolean)
  if (bad.length === 0) return null
  const both = bad.length === 2 && bad.every((b) => b.kind === 'missing')
  const first = bad.find((b) => b.kind !== 'missing') || bad[0]
  return {
    sides: bad.map((b) => b.side),
    msg: both ? t('predictions:predict.err_missing_both') : t(`predictions:predict.err_${first.kind}`, { team: names[first.side], max: SERVER_MAX }),
  }
}

/** Khoa ngay theo gio may nguoi dung de nhom tran cung ngay (giu nguyen thu tu backend). */
function dayKey(utcDate) {
  const d = new Date(utcDate)
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`
}

/**
 * O nhap ti so mot doi: [-] [so] [+].
 * Van la input type=number go tay duoc nhu cu; hai nut chi cong/tru 1 trong 0..20.
 */
export function ScoreStepper({ value, onChange, disabled, label, invalid, errorId, t }) {
  const n = value === '' || value == null ? null : Number(value)
  const step = (d) => {
    // O trong: [+] -> 1, [-] -> 0 (dat nhanh ti so 0)
    if (n == null || Number.isNaN(n)) {
      onChange(String(d > 0 ? 1 : 0))
      return
    }
    onChange(String(Math.min(STEP_MAX, Math.max(STEP_MIN, n + d))))
  }
  return (
    <div className={`ft-stepper${invalid ? ' is-invalid' : ''}`}>
      <button
        type="button"
        className="ft-stepper-btn"
        onClick={() => step(-1)}
        disabled={disabled || (n != null && n <= STEP_MIN)}
        aria-label={`${t('predictions:predict.dec')} — ${label}`}
      >
        <span aria-hidden="true">−</span>
      </button>
      <input
        type="number"
        inputMode="numeric"
        min={STEP_MIN}
        max={STEP_MAX}
        className="form-control ft-stepper-input"
        placeholder="–"
        value={value}
        disabled={disabled}
        aria-label={label}
        aria-invalid={invalid || undefined}
        aria-describedby={invalid ? errorId : undefined}
        onChange={(e) => onChange(e.target.value)}
      />
      <button
        type="button"
        className="ft-stepper-btn"
        onClick={() => step(1)}
        disabled={disabled || (n != null && n >= STEP_MAX)}
        aria-label={`${t('predictions:predict.inc')} — ${label}`}
      >
        <span aria-hidden="true">+</span>
      </button>
    </div>
  )
}

/**
 * Tab Du doan (Phase 4).
 *
 * Nghiep vu GIU NGUYEN: cung request POST /predictions va /predictions/double, cung kiem tra
 * ti so phia client, cung cach khoa khi tran da lan bong (may chu van la noi quyet dinh - 409),
 * cung onRefresh sau khi luu. Chi doi cach trinh bay:
 * - Nhom tran theo ngay, moi tran mot the; gio bong lan = han chot (khong dem nguoc).
 * - O ti so co nut -/+; nhan cho trinh doc man hinh.
 * - Chip trang thai suy ra tu du lieu san co: chua du doan / da luu / chua luu (sua ma chua
 *   bam luu) / da khoa / x2.
 */
export default function PredictionsView({ matches, token, isAdmin, onRefresh, onSelectMatch }) {
  // Tai khoan quan tri chi xem (may chu cung chan: admin_cannot_compete)
  const canPredict = !!token && !isAdmin
  const { t, i18n: { language: lang } } = useTranslation()
    // Luu ti so dang nhap cho tung tran: { [matchId]: { home: '2', away: '1' } }
  const [drafts, setDrafts] = useState({})
  const [savingId, setSavingId] = useState(null)
  /*
   * Chan gui trung: bam dup lien tiep xay ra TRUOC khi React ve lai nut "disabled" -> truoc day
   * co the gui 2 POST. Ref doi ngay lap tuc nen lan bam thu hai bi bo qua.
   */
  const inFlight = useRef(new Set())
  // Tran vua luu thanh cong (hien "Da luu" ngay, khong cho tai lai)
  const [justSavedId, setJustSavedId] = useState(null)
  // Loi cua tung tran (luu du doan hoac dat x2): { id, msg, sides? } - sides = o ti so can sua
  const [error, setError] = useState(null)
  // Tran dang dat x2 tuan nay (null = chua dung luot). Cho banner.
  const [currentDouble, setCurrentDouble] = useState(null)
  const [doublingId, setDoublingId] = useState(null)
  // Tran vua BAT x2 thanh cong (may chu da xac nhan) -> hieu ung kich hoat mot lan
  const [justDoubledId, setJustDoubledId] = useState(null)

  useEffect(() => {
    const initial = {}
    for (const m of matches) {
      initial[m.matchId] = {
        home: m.myHomeScore ?? '',
        away: m.myAwayScore ?? '',
      }
    }
    setDrafts(initial)
  }, [matches])

  // Trang thai luot x2 tuan nay - dung MOT lan chung cho ca 6 giai
  const fetchCurrentDouble = () => {
    if (!canPredict) {
      setCurrentDouble(null)
      return
    }
    fetch(`${API_BASE}/predictions/double/current-week`, { headers: authHeaders(token) })
      .then((res) => (res.status === 204 ? null : res.ok ? res.json() : null))
      .then(setCurrentDouble)
      .catch(() => {})
  }

  useEffect(fetchCurrentDouble, [token, canPredict])

  const setDraft = (matchId, field, value) => {
    setDrafts((prev) => ({ ...prev, [matchId]: { ...prev[matchId], [field]: value } }))
    if (justSavedId === matchId) setJustSavedId(null)
    if (error?.id === matchId) setError(null)
  }

  const submit = (matchId, names, card) => {
    if (inFlight.current.has(matchId)) return
    const draft = drafts[matchId]
    const home = Number(draft?.home)
    const away = Number(draft?.away)
    const problem = scoreProblem(draft, names, card, t)
    if (problem) {
      setError({ id: matchId, ...problem })
      return
    }

    setError(null)
    setSavingId(matchId)
    inFlight.current.add(matchId)

    fetch(`${API_BASE}/predictions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders(token) },
      body: JSON.stringify({ matchId, homeScore: home, awayScore: away }),
    })
      .then((res) => {
        if (res.ok) {
          setJustSavedId(matchId)
          onRefresh()
          return
        }
        // 409 = tran da bat dau (may chu chan). Phan biet voi ti so sai (400) de
        // khong bao nham "ti so khong hop le" khi nguoi dung nhap ti so binh thuong.
        const known = {
          409: t('predictions:predict.started'),
          404: t('predictions:predict.match_unavailable'),
          400: t('predictions:predict.invalid_score'),
        }
        setError({ id: matchId, msg: known[res.status] || explainError(new Error(`HTTP ${res.status}`), t) })
      })
      .catch((err) => setError({ id: matchId, msg: explainError(err, t) }))
      .finally(() => {
        inFlight.current.delete(matchId)
        setSavingId(null)
      })
  }

  // Ma loi tu backend -> cau tieng nguoi dung doc duoc
  const x2ErrMap = {
    must_predict_first: t('predictions:predict.x2_need_predict'),
    match_started: t('predictions:predict.x2_started'),
    not_current_week: t('predictions:predict.x2_not_week'),
    double_used_this_week: t('predictions:predict.x2_locked'),
    rate_limited: t('account:auth.rate_limited'),
  }

  const toggleDouble = (m) => {
    setDoublingId(m.matchId)
    setError(null)
    fetch(`${API_BASE}/predictions/double`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders(token) },
      body: JSON.stringify({ matchId: m.matchId, doubled: !m.myDoubled }),
    })
      .then(async (res) => {
        if (!res.ok) throw await responseError(res)
      })
      .then(() => {
        setJustDoubledId(m.myDoubled ? null : m.matchId)
        onRefresh()
        fetchCurrentDouble()
      })
      .catch((err) => setError({ id: m.matchId, msg: explainError(err, t, x2ErrMap) }))
      .finally(() => setDoublingId(null))
  }

  if (matches.length === 0) {
    return <EmptyState icon="today">{t('predictions:predict.empty')}</EmptyState>
  }

  const hasEligible = matches.some((m) => m.weekEligible)
  // Luot x2 da gan vao mot tran DA bat dau -> khong chuyen duoc nua (luat may chu). Chi doi cach hien, nut van gui
  // nhu cu va may chu van la noi quyet dinh.
  const x2Spent = matches.some((m) => m.myDoubled && m.utcDate && new Date(m.utcDate).getTime() <= Date.now())
  const timeOf = (utcDate) => formatTime(new Date(utcDate), lang, { hour: '2-digit', minute: '2-digit' })

  const groups = []
  const byKey = new Map()
  for (const m of matches) {
    const key = dayKey(m.utcDate)
    let g = byKey.get(key)
    if (!g) {
      g = { key, date: new Date(m.utcDate), items: [] }
      byKey.set(key, g)
      groups.push(g)
    }
    g.items.push(m)
  }

  return (
    <div className="ft-predict">
      {/* Phase 8 Package 3: luat cham diem + luot x2 gom thanh MOT dai dau trang (noi dung luat giu nguyen) */}
      <div className="ft-predict-head" data-bs-theme="dark">
        <div className="ft-predict-rules">
          <span className="ft-predict-rule is-exact">
            <b>3</b> {t('predictions:predict.rule_exact')}
          </span>
          <span className="ft-predict-rule is-outcome">
            <b>1</b> {t('predictions:predict.rule_outcome')}
          </span>
          <span className="ft-predict-rule-note">
            <Icon name="lock" size={13} /> {t('predictions:predict.rule_deadline')}
          </span>
        </div>
        {canPredict && (currentDouble || hasEligible) && (
          <div className={`ft-predict-x2 ${currentDouble ? 'is-used' : 'is-available'}`} role="status">
            <span className="ft-x2-mark" aria-hidden="true">{t('predictions:x2.mark')}</span>
            <span>
              {currentDouble
                ? t('predictions:predict.x2_used', { match: `${shortTeamName(currentDouble.homeTeam)} - ${shortTeamName(currentDouble.awayTeam)}` })
                : t('predictions:predict.x2_short')}
            </span>
          </div>
        )}
      </div>

      {!token && (
        <div className="ft-predict-notice is-login" role="status">
          <Icon name="lock" size={18} />
          <span>{t('predictions:predict.login_hint')}</span>
        </div>
      )}
      {isAdmin && (
        <div className="ft-predict-notice is-login" role="status">
          <Icon name="admin" size={18} />
          <span>{t('predictions:predict.admin_hint')}</span>
        </div>
      )}

      <div className="ft-predict-groups ft-stagger">
        {groups.map((g) => (
          <section key={g.key} className="ft-predict-group">
            <h3 className="ft-predict-group-head">
              {formatDate(g.date, lang, { weekday: 'long', day: '2-digit', month: '2-digit' })}
            </h3>
            <ul className="ft-predict-list">
              {g.items.map((m) => {
                const draft = drafts[m.matchId] || { home: '', away: '' }
                const already = m.myHomeScore != null
                // Tran da lan bong -> khoa o nhap, an nut. Phong khi danh sach con sot tran
                // vua bat dau: de nguoi dung go so roi bam moi bao loi thi rat kho hieu.
                const started = m.utcDate && new Date(m.utcDate).getTime() <= Date.now()
                const saving = savingId === m.matchId
                const dirty = already
                  ? String(draft.home) !== String(m.myHomeScore) || String(draft.away) !== String(m.myAwayScore)
                  : draft.home !== '' || draft.away !== ''
                const err = error && error.id === m.matchId ? error : null
                const errId = `ft-pcard-err-${m.matchId}`

                let state = 'none'
                if (started) state = 'locked'
                // Vua luu thanh cong (chua sua lai) -> da luu, ke ca truoc khi danh sach tai lai xong
                else if (justSavedId === m.matchId || (already && !dirty)) state = 'saved'
                else if (dirty) state = 'dirty'

                const homeName = shortTeamName(m.homeTeam)
                const awayName = shortTeamName(m.awayTeam)
                const matchName = `${homeName} – ${awayName}`

                const x2State = m.myDoubled ? 'on' : x2Spent ? 'spent' : already ? 'available' : 'needs-pick'

                return (
                  <li
                    key={m.matchId}
                    className={`ft-pcard is-${state}${m.myDoubled ? ' is-doubled' : ''}${justSavedId === m.matchId ? ' is-just-saved' : ''}`}
                  >
                    <div className="ft-pcard-top">
                      <button
                        type="button"
                        className="ft-pcard-when"
                        onClick={() => onSelectMatch(m.matchId)}
                        aria-label={`${t('predictions:predict.open_match')}: ${matchName}`}
                      >
                        <span className="ft-pcard-time ft-num">{timeOf(m.utcDate)}</span>
                        {m.matchday != null && (
                          <span className="ft-pcard-md">
                            {t('football:matchday.label')} {m.matchday}
                          </span>
                        )}
                      </button>
                      <div className="ft-pcard-status">
                        {state === 'locked' && (
                          <span className="ft-pstatus is-locked">
                            <Icon name="lock" size={13} />
                            {t('predictions:predict.status_locked')}
                          </span>
                        )}
                        {canPredict && state === 'saved' && (
                          <span className="ft-pstatus is-saved">
                            <Icon name="check" size={13} />
                            {justSavedId === m.matchId ? t('predictions:predict.saved_ok') : t('predictions:predict.status_saved')}
                          </span>
                        )}
                        {canPredict && state === 'dirty' && (
                          <span className="ft-pstatus is-dirty">
                            <Icon name="edit" size={13} />
                            {t('predictions:predict.status_unsaved')}
                          </span>
                        )}
                        {canPredict && state === 'none' && <span className="ft-pstatus is-none">{t('predictions:predict.status_none')}</span>}
                        {m.myDoubled && (
                          <span className="ft-x2-chip" title={t('predictions:predict.x2_on_hint')}>{t('predictions:x2.mark')}</span>
                        )}
                      </div>
                    </div>

                    <div className="ft-pcard-main">
                      <div className="ft-pcard-team ft-pcard-home">
                        <span className="ft-pcard-name" title={m.homeTeam}>{homeName}</span>
                        <span className="ft-pcard-crest">
                          {/* Thieu logo tu nguon du lieu -> khien trung tinh, khong de o trong (nhin nhu loi) */}
                          {m.homeCrest
                            ? <img src={m.homeCrest} alt="" width="32" height="32" loading="lazy" />
                            : <Icon name="shield" size={22} className="ft-crest-empty" />}
                        </span>
                      </div>

                      {canPredict ? (
                        <div className="ft-pcard-score" role="group" aria-label={matchName}>
                          <ScoreStepper
                            t={t}
                            value={draft.home}
                            disabled={started || saving}
                            label={t('predictions:predict.goals_of', { team: homeName })}
                            invalid={err?.sides?.includes('home')}
                            errorId={errId}
                            onChange={(v) => setDraft(m.matchId, 'home', v)}
                          />
                          <span className="ft-pcard-sep" aria-hidden="true">–</span>
                          <ScoreStepper
                            t={t}
                            value={draft.away}
                            disabled={started || saving}
                            label={t('predictions:predict.goals_of', { team: awayName })}
                            invalid={err?.sides?.includes('away')}
                            errorId={errId}
                            onChange={(v) => setDraft(m.matchId, 'away', v)}
                          />
                        </div>
                      ) : (
                        <span className="ft-pcard-score ft-pcard-vs">{t('football:matches.vs')}</span>
                      )}

                      <div className="ft-pcard-team ft-pcard-away">
                        <span className="ft-pcard-crest">
                          {m.awayCrest
                            ? <img src={m.awayCrest} alt="" width="32" height="32" loading="lazy" />
                            : <Icon name="shield" size={22} className="ft-crest-empty" />}
                        </span>
                        <span className="ft-pcard-name" title={m.awayTeam}>{awayName}</span>
                      </div>
                    </div>

                    {!started && (
                      <div className="ft-pcard-foot">
                        <span className="ft-pcard-deadline">
                          <Icon name="lock" size={13} />
                          {t('predictions:predict.locks_at', { time: timeOf(m.utcDate) })}
                        </span>
                        {canPredict && (
                        <div className="ft-pcard-actions">
                          {/* x2: chi bam duoc khi DA du doan va tran trong tuan nay (luat cu). Chua du doan -> o x2 mo
                              (giai thich bang title), giu cho de nut luu khong nhay. Ngoai tuan nay -> khong hien. */}
                          {m.weekEligible && x2State === 'needs-pick' && (
                            <span className="ft-x2-btn is-needs-pick" title={t('predictions:predict.x2_need_predict')} aria-hidden="true">
                              {t('predictions:x2.mark')}
                            </span>
                          )}
                          {already && m.weekEligible && (
                            <button
                              type="button"
                              className={`btn ft-x2-btn is-${x2State}${justDoubledId === m.matchId && m.myDoubled ? ' is-activated' : ''}`}
                              onClick={() => toggleDouble(m)}
                              disabled={doublingId === m.matchId}
                              aria-busy={doublingId === m.matchId ? 'true' : undefined}
                              aria-pressed={m.myDoubled}
                              aria-label={`${t('predictions:predict.x2_btn')} — ${t('predictions:predict.x2_for', { match: matchName })}`}
                              title={m.myDoubled ? t('predictions:predict.x2_off_hint') : x2State === 'spent' ? t('predictions:predict.x2_locked') : t('predictions:predict.x2_on_hint')}
                            >
                              {x2State === 'spent' && <Icon name="lock" size={12} />}
                              {t('predictions:x2.mark')}
                            </button>
                          )}
                          <button
                            type="button"
                            className={state === 'saved' ? 'btn btn-outline-secondary ft-pcard-save' : 'btn btn-primary ft-pcard-save'}
                            onClick={(e) => submit(m.matchId, { home: homeName, away: awayName }, e.currentTarget.closest('.ft-pcard'))}
                            disabled={saving}
                            aria-busy={saving ? 'true' : undefined}
                          >
                            {saving ? (
                              <>
                                <span className="spinner-border spinner-border-sm" aria-hidden="true" />
                                <span className="visually-hidden">{t('predictions:predict.saving')}</span>
                              </>
                            ) : already ? (
                              t('predictions:predict.update_btn')
                            ) : (
                              t('predictions:predict.submit_btn')
                            )}
                          </button>
                        </div>
                        )}
                      </div>
                    )}

                    {err && (
                      <div id={errId} className="ft-pcard-error" role="alert">
                        <Icon name="alert" size={16} />
                        <span>{err.msg}</span>
                      </div>
                    )}
                  </li>
                )
              })}
            </ul>
          </section>
        ))}
      </div>

    </div>
  )
}
