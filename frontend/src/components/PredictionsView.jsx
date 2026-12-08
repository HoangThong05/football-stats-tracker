import { useEffect, useRef, useState } from 'react'
import { API_BASE, authHeaders } from '../api'
import { shortTeamName } from '../utils'
import { useTranslation } from '../i18n'
import EmptyState from './EmptyState'
import { Icon } from './icons'

/** Gioi han cua nut tang/giam - trung voi thuoc tinh min/max san co cua o nhap (0..20). */
const STEP_MIN = 0
const STEP_MAX = 20

/** Khoa ngay theo gio may nguoi dung de nhom tran cung ngay (giu nguyen thu tu backend). */
function dayKey(utcDate) {
  const d = new Date(utcDate)
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`
}

/**
 * O nhap ti so mot doi: [-] [so] [+].
 * Van la input type=number go tay duoc nhu cu; hai nut chi cong/tru 1 trong 0..20.
 */
function ScoreStepper({ value, onChange, disabled, label, t }) {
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
    <div className="ft-stepper">
      <button
        type="button"
        className="ft-stepper-btn"
        onClick={() => step(-1)}
        disabled={disabled || (n != null && n <= STEP_MIN)}
        aria-label={`${t('predict_dec')} — ${label}`}
      >
        <span aria-hidden="true">−</span>
      </button>
      <input
        type="number"
        inputMode="numeric"
        min={STEP_MIN}
        max={STEP_MAX}
        className="form-control ft-stepper-input"
        value={value}
        disabled={disabled}
        aria-label={label}
        onChange={(e) => onChange(e.target.value)}
      />
      <button
        type="button"
        className="ft-stepper-btn"
        onClick={() => step(1)}
        disabled={disabled || (n != null && n >= STEP_MAX)}
        aria-label={`${t('predict_inc')} — ${label}`}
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
export default function PredictionsView({ matches, token, onRefresh, onSelectMatch }) {
  const { t, lang } = useTranslation()
  const locale = lang === 'en' ? 'en-GB' : 'vi-VN'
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
  // Loi cua tung tran: { id, msg } - msg tuy ly do (ti so sai / tran da bat dau)
  const [error, setError] = useState(null)
  // Tran dang dat x2 tuan nay (null = chua dung luot). Cho banner.
  const [currentDouble, setCurrentDouble] = useState(null)
  const [doublingId, setDoublingId] = useState(null)
  const [x2Error, setX2Error] = useState(null)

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
    if (!token) {
      setCurrentDouble(null)
      return
    }
    fetch(`${API_BASE}/predictions/double/current-week`, { headers: authHeaders(token) })
      .then((res) => (res.status === 204 ? null : res.ok ? res.json() : null))
      .then(setCurrentDouble)
      .catch(() => {})
  }

  useEffect(fetchCurrentDouble, [token])

  const setDraft = (matchId, field, value) => {
    setDrafts((prev) => ({ ...prev, [matchId]: { ...prev[matchId], [field]: value } }))
    if (justSavedId === matchId) setJustSavedId(null)
  }

  const submit = (matchId) => {
    if (inFlight.current.has(matchId)) return
    const draft = drafts[matchId]
    const home = Number(draft?.home)
    const away = Number(draft?.away)
    if (draft?.home === '' || draft?.away === '' || Number.isNaN(home) || Number.isNaN(away) || home < 0 || away < 0) {
      setError({ id: matchId, msg: t('predict_invalid_score') })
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
        setError({
          id: matchId,
          msg: res.status === 409 ? t('predict_started') : t('predict_invalid_score'),
        })
      })
      .catch(() => setError({ id: matchId, msg: t('predict_invalid_score') }))
      .finally(() => {
        inFlight.current.delete(matchId)
        setSavingId(null)
      })
  }

  // Ma loi tu backend -> cau tieng nguoi dung doc duoc
  const x2ErrMap = {
    must_predict_first: t('predict_x2_need_predict'),
    match_started: t('predict_x2_started'),
    not_current_week: t('predict_x2_not_week'),
    double_used_this_week: t('predict_x2_locked'),
    rate_limited: t('auth_rate_limited'),
  }

  const toggleDouble = (m) => {
    setDoublingId(m.matchId)
    setX2Error(null)
    fetch(`${API_BASE}/predictions/double`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders(token) },
      body: JSON.stringify({ matchId: m.matchId, doubled: !m.myDoubled }),
    })
      .then(async (res) => {
        if (!res.ok) {
          const body = await res.json().catch(() => ({}))
          throw new Error(body.message || `Error ${res.status}`)
        }
      })
      .then(() => {
        onRefresh()
        fetchCurrentDouble()
      })
      .catch((err) => setX2Error(x2ErrMap[err.message] || err.message))
      .finally(() => setDoublingId(null))
  }

  if (matches.length === 0) {
    return <EmptyState icon="today">{t('predict_empty')}</EmptyState>
  }

  const hasEligible = matches.some((m) => m.weekEligible)
  const timeOf = (utcDate) => new Date(utcDate).toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' })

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
      {/* Luat cham diem - dua len dau de doc truoc khi doan (noi dung giu nguyen) */}
      <div className="ft-predict-rules">
        <span className="ft-predict-rule is-exact">
          <b>3</b> {t('predict_rule_exact')}
        </span>
        <span className="ft-predict-rule is-outcome">
          <b>1</b> {t('predict_rule_outcome')}
        </span>
        <span className="ft-predict-rule-note">{t('predict_rule_deadline')}</span>
      </div>

      {!token && (
        <div className="ft-predict-notice is-login" role="status">
          <Icon name="lock" size={18} />
          <span>{t('predict_login_hint')}</span>
        </div>
      )}

      {/* Luot x2 tuan nay - hien moi lan mo tab cho toi khi da dung */}
      {token && currentDouble && (
        <div className="ft-predict-notice is-x2" role="status">
          <span className="ft-x2-chip" aria-hidden="true">×2</span>
          <span>
            {t('predict_x2_used').replace(
              '{match}',
              `${shortTeamName(currentDouble.homeTeam)} - ${shortTeamName(currentDouble.awayTeam)}`,
            )}
          </span>
        </div>
      )}
      {token && !currentDouble && hasEligible && (
        <div className="ft-predict-notice is-x2" role="status">
          <span className="ft-x2-chip" aria-hidden="true">×2</span>
          <span>{t('predict_x2_available')}</span>
        </div>
      )}

      {x2Error && (
        <div className="ft-predict-notice is-error" role="alert">
          <Icon name="alert" size={18} />
          <span>{x2Error}</span>
          <button type="button" className="ft-predict-notice-x" onClick={() => setX2Error(null)} aria-label={t('ann_dismiss')}>
            <Icon name="close" size={16} />
          </button>
        </div>
      )}

      <div className="ft-predict-groups ft-stagger">
        {groups.map((g) => (
          <section key={g.key} className="ft-predict-group">
            <h3 className="ft-predict-group-head">
              {g.date.toLocaleDateString(locale, { weekday: 'long', day: '2-digit', month: '2-digit' })}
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
                const err = error && error.id === m.matchId ? error.msg : null

                let state = 'none'
                if (started) state = 'locked'
                // Vua luu thanh cong (chua sua lai) -> da luu, ke ca truoc khi danh sach tai lai xong
                else if (justSavedId === m.matchId || (already && !dirty)) state = 'saved'
                else if (dirty) state = 'dirty'

                const homeName = shortTeamName(m.homeTeam)
                const awayName = shortTeamName(m.awayTeam)

                return (
                  <li key={m.matchId} className={`ft-pcard is-${state}${m.myDoubled ? ' is-doubled' : ''}`}>
                    <button
                      type="button"
                      className="ft-pcard-when"
                      onClick={() => onSelectMatch(m.matchId)}
                      aria-label={`${t('predict_open_match')}: ${homeName} – ${awayName}`}
                    >
                      <span className="ft-pcard-time">{timeOf(m.utcDate)}</span>
                      {m.matchday != null && (
                        <span className="ft-pcard-md">
                          {t('matchday_label')} {m.matchday}
                        </span>
                      )}
                    </button>

                    <div className="ft-pcard-team ft-pcard-home">
                      <span className="ft-pcard-name" title={m.homeTeam}>{homeName}</span>
                      {m.homeCrest && <img src={m.homeCrest} alt="" width="28" height="28" loading="lazy" />}
                    </div>

                    {token ? (
                      <div className="ft-pcard-score" role="group" aria-label={`${homeName} – ${awayName}`}>
                        <ScoreStepper
                          t={t}
                          value={draft.home}
                          disabled={started || saving}
                          label={t('predict_goals_of').replace('{team}', homeName)}
                          onChange={(v) => setDraft(m.matchId, 'home', v)}
                        />
                        <span className="ft-pcard-sep" aria-hidden="true">–</span>
                        <ScoreStepper
                          t={t}
                          value={draft.away}
                          disabled={started || saving}
                          label={t('predict_goals_of').replace('{team}', awayName)}
                          onChange={(v) => setDraft(m.matchId, 'away', v)}
                        />
                      </div>
                    ) : (
                      <span className="ft-pcard-score ft-pcard-vs">{t('matches_vs')}</span>
                    )}

                    <div className="ft-pcard-team ft-pcard-away">
                      {m.awayCrest && <img src={m.awayCrest} alt="" width="28" height="28" loading="lazy" />}
                      <span className="ft-pcard-name" title={m.awayTeam}>{awayName}</span>
                    </div>

                    <div className="ft-pcard-side">
                      <div className="ft-pcard-status">
                        {state === 'locked' && (
                          <span className="ft-pstatus is-locked">
                            <Icon name="lock" size={12} />
                            {t('predict_status_locked')}
                          </span>
                        )}
                        {token && state === 'saved' && (
                          <span className="ft-pstatus is-saved">
                            {justSavedId === m.matchId ? t('predict_saved_ok') : t('predict_status_saved')}
                          </span>
                        )}
                        {token && state === 'dirty' && <span className="ft-pstatus is-dirty">{t('predict_status_unsaved')}</span>}
                        {token && state === 'none' && <span className="ft-pstatus is-none">{t('predict_status_none')}</span>}
                        {m.myDoubled && (
                          <span className="ft-x2-chip" title={t('predict_x2_on_hint')}>×2</span>
                        )}
                        {!started && (
                          <span className="ft-pcard-deadline">
                            {t('predict_locks_at').replace('{time}', timeOf(m.utcDate))}
                          </span>
                        )}
                      </div>

                      {token && !started && (
                        <div className="ft-pcard-actions">
                          <button
                            type="button"
                            className={state === 'saved' ? 'btn btn-sm btn-outline-secondary' : 'btn btn-sm btn-primary'}
                            onClick={() => submit(m.matchId)}
                            disabled={saving}
                            aria-busy={saving ? 'true' : undefined}
                          >
                            {saving ? (
                              <>
                                <span className="spinner-border spinner-border-sm" aria-hidden="true" />
                                <span className="visually-hidden">{t('predict_saving')}</span>
                              </>
                            ) : already ? (
                              t('predict_update_btn')
                            ) : (
                              t('predict_submit_btn')
                            )}
                          </button>
                          {/* Nut x2: chi khi DA du doan va tran trong tuan nay */}
                          {already && m.weekEligible && (
                            <button
                              type="button"
                              className={m.myDoubled ? 'btn btn-sm ft-x2-btn is-on' : 'btn btn-sm ft-x2-btn'}
                              onClick={() => toggleDouble(m)}
                              disabled={doublingId === m.matchId}
                              aria-pressed={m.myDoubled}
                              title={m.myDoubled ? t('predict_x2_off_hint') : t('predict_x2_on_hint')}
                            >
                              {t('predict_x2_btn')}
                            </button>
                          )}
                        </div>
                      )}
                    </div>

                    {err && (
                      <div className="ft-pcard-error" role="alert">
                        <Icon name="alert" size={14} />
                        {err}
                      </div>
                    )}
                  </li>
                )
              })}
            </ul>
          </section>
        ))}
      </div>

      <p className="ft-legend text-secondary mt-2 ps-1">{t('predict_scoring_rule')}</p>
    </div>
  )
}
