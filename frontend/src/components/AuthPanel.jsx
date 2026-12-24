import { useEffect, useId, useRef, useState } from 'react'
import { API_BASE } from '../api'
import { explainError, responseError } from '../errors'
import { useTranslation } from '../i18n'
import { toast } from '../ui/toast'
import GoogleLoginButton from './GoogleLoginButton'
import { Icon } from './icons'

/*
 * Token cua link khoi phuc: doc MOT lan luc nap trang, giu trong bo nho cua trang (khong storage, khong cache).
 * Khong doc tu URL trong luc tao AuthPanel: App co the go AuthPanel roi gan lai (vd /maintenance tra ve "dang bao tri"
 * sau lan ve dau -> doi sang nhanh man bao tri) ma URL thi da bi xoa token -> ban moi chi con form dang nhap.
 */
let pageRecoveryToken = new URLSearchParams(window.location.search).get('token') || ''
const RECOVERY_PATH = '/reset-password'

/** Link da dung xong: bo token khoi bo nho va dua URL ve trang chu (tai lai khong hien huong dan mo lai link). */
function finishRecoveryLink() {
  pageRecoveryToken = ''
  if (window.location.pathname === RECOVERY_PATH) window.history.replaceState({}, '', '/')
}

/*
 * Dang ky dang cho nhap ma (B1.1C): email + mat khau CHI nam trong bo nho cua trang (khong storage, khong cache), toi da
 * bang han cua ma. De ngoai AuthPanel vi panel co the bi go roi gan lai (vd bao tri vua bat -> doi nhanh giao dien) - mat
 * state thi nguoi dung phai xin ma moi va dung thoi gian cho gui lai.
 */
const SIGNUP_TTL_MS = 10 * 60 * 1000
let signupDraft = null
const liveSignup = () => (signupDraft && Date.now() < signupDraft.until ? signupDraft : null)

/*
 * Email trong credential Google dang cho xac nhan - CHI de hien thi va dien san, khong phai bang chung so huu:
 * link xac nhan chi toi duoc hop thu cua tai khoan do, may chu van tu kiem tra moi buoc.
 */
function googleEmail(credential) {
  try {
    const part = credential.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')
    const email = JSON.parse(atob(part)).email
    return typeof email === 'string' && email.includes('@') ? email : ''
  } catch {
    return ''
  }
}

export default function AuthPanel({ onSuccess }) {
  const { t } = useTranslation()
  const uid = useId()
  // Mo lai /reset-password ma khong con token (tai lai trang, nut lui/tien) -> huong dan mo lai link hoac xin link moi
  const [reopened, setReopened] = useState(() => !pageRecoveryToken && window.location.pathname === RECOVERY_PATH)
  const [mode, setMode] = useState(() => (pageRecoveryToken ? 'reset' : reopened ? 'forgot' : liveSignup() ? 'verify' : 'login'))
  // Ma 6 so dang go (chi chu so)
  const [otp, setOtp] = useState('')
  const [resetToken] = useState(() => pageRecoveryToken)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirmPassword, setShowConfirmPassword] = useState(false)
  const [error, setError] = useState(null)
  const [success, setSuccess] = useState(null)
  const [submitting, setSubmitting] = useState(false)
  // Token Google dang cho xac nhan bang mat khau (mode 'link', SR-01). Chi o bo nho, doi man la bo.
  const [linkCredential, setLinkCredential] = useState(null)
  // Man xac nhan tai khoan: 'choose' (chon email / mat khau) hoac 'password'. Email chi de hien thi.
  const [linkStep, setLinkStep] = useState('choose')
  const [linkEmail, setLinkEmail] = useState('')
  // Token Google cho buoc khoi phuc bang Google (mode 'recover'). Chi o bo nho.
  const [recoverCredential, setRecoverCredential] = useState(null)

  /*
   * Link khoi phuc nam tren URL: doc xong thi xoa khoi thanh dia chi va lich su trinh duyet, de khong ai mo lai / chep
   * nham duoc tu lich su. Token van o state cua man nay den khi dong (cung cach App xoa ?post / ?dm).
   */
  useEffect(() => {
    if (resetToken) window.history.replaceState({}, '', window.location.pathname)
  }, [resetToken])
  /*
   * Gui xong thi thay han form bang man xac nhan, khong con nut de bam nham.
   * Moi lan bam la backend sinh token moi de len token cu -> bam hai lan thi link
   * trong thu DAU TIEN chet. Nguoi dung hay mo thu den truoc, bam vao, gap bao loi
   * "link khong hop le" trong khi thu dung dang nam ngay duoi.
   */
  const [sentTo, setSentTo] = useState(null)
  const [resendIn, setResendIn] = useState(0)

  useEffect(() => {
    if (resendIn <= 0) return undefined
    const id = setTimeout(() => setResendIn((s) => s - 1), 1000)
    return () => clearTimeout(id)
  }, [resendIn])

  const errMap = {
    invalid_credentials: t('auth_invalid_credentials'),
    email_exists: t('auth_email_exists'),
    invalid_email: t('auth_invalid_email'),
    password_too_short: t('pw_too_short'),
    token_invalid: t('auth_token_invalid'),
    token_expired: t('auth_token_expired'),
    // Dung ca hai duong dang nhap: mat khau va Google deu tra ma nay khi bi khoa
    account_disabled: t('auth_account_disabled'),
    rate_limited: t('auth_rate_limited'),
    google_account_mismatch: t('auth_google_mismatch'),
    google_email_mismatch: t('auth_recover_email_mismatch'),
    google_recovery_unavailable: t('auth_recover_unavailable'),
    ...(mode === 'recover' && {
      invalid_google_token: t('auth_recover_google_expired'),
      // May chu chua co duong nay (vd Vercel cap nhat truoc Render): khong co gi bi doi, link van con
      'HTTP 404': t('auth_recover_not_ready'),
    }),
    code_invalid: t('auth_verify_code_invalid'),
    code_expired: t('auth_verify_code_expired'),
    code_attempts_exceeded: t('auth_verify_attempts'),
    otp_cooldown: t('auth_verify_cooldown'),
    otp_unavailable: t('auth_verify_unavailable'),
    ...((mode === 'register' || mode === 'verify') && {
      // May chu chua co duong dang ky moi (Vercel cap nhat truoc Render): KHONG quay ve duong cu
      'HTTP 404': t('auth_register_not_ready'),
    }),
    ...(mode === 'link' && {
      invalid_credentials: t('auth_link_wrong_password'),
      invalid_google_token: t('auth_link_expired'),
    }),
  }

  const switchMode = (next) => {
    signupDraft = null
    setOtp('')
    setMode(next)
    setReopened(false)
    setError(null)
    setSuccess(null)
    setSentTo(null)
    setResendIn(0)
    setPassword('')
    setConfirmPassword('')
    setLinkCredential(null)
    setLinkStep('choose')
    setLinkEmail('')
    setRecoverCredential(null)
  }

  const startLink = (credential) => {
    switchMode('link')
    setLinkCredential(credential)
    setLinkEmail(googleEmail(credential))
  }

  // Chan gui trung: hai cu bam trong cung mot nhip deu doc `submitting` cu, nen khoa bang ref
  const sendingRef = useRef(false)
  const sendForgot = async (target = email) => {
    if (sendingRef.current) return
    sendingRef.current = true
    setError(null)
    setSubmitting(true)
    try {
      const res = await fetch(`${API_BASE}/auth/forgot-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: target }),
      })
      if (!res.ok) throw await responseError(res)
      /*
       * Bao da gui ma KHONG noi email do co ton tai hay khong. Noi ra thi ai cung
       * do duoc email nao da dang ky, chi bang cach go thu tung dia chi vao o nay.
       */
      setSentTo(target)
      setResendIn(60)
    } catch (err) {
      setError(explainError(err, t, errMap))
    } finally {
      sendingRef.current = false
      setSubmitting(false)
    }
  }

  /** Buoc 1 dang ky (va gui lai ma): chi gui email. Mat khau o lai trong bo nho trang. */
  const startSignup = async (target, pw) => {
    const res = await fetch(`${API_BASE}/auth/register/start`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: target }),
    })
    if (!res.ok) throw await responseError(res)
    const data = await res.json().catch(() => ({}))
    signupDraft = { email: target.trim().toLowerCase(), password: pw, until: Date.now() + SIGNUP_TTL_MS }
    setOtp('')
    setResendIn(Number(data.resendInSeconds) || 60)
  }

  const resendCode = async () => {
    const draft = liveSignup()
    if (!draft || sendingRef.current) return
    sendingRef.current = true
    setError(null)
    setSuccess(null)
    setSubmitting(true)
    try {
      await startSignup(draft.email, draft.password)
      setSuccess(t('auth_verify_resent'))
    } catch (err) {
      setError(explainError(err, t, errMap))
    } finally {
      sendingRef.current = false
      setSubmitting(false)
    }
  }

  /** Doi email: ve buoc 1, giu email va mat khau da go. */
  const changeSignupEmail = () => {
    const draft = liveSignup()
    switchMode('register')
    if (draft) {
      setEmail(draft.email)
      setPassword(draft.password)
      setConfirmPassword(draft.password)
    }
  }

  const submit = async (e) => {
    e.preventDefault()
    setError(null)
    setSuccess(null)

    if (mode === 'forgot') {
      await sendForgot()
      return
    }
    if (mode === 'verify' && !/^\d{6}$/.test(otp)) {
      setError(t('auth_verify_code_short'))
      return
    }
    if (mode === 'register' && password !== confirmPassword) {
      setError(t('auth_password_mismatch'))
      return
    }
    if (mode === 'reset' && password !== confirmPassword) {
      setError(t('auth_password_mismatch'))
      return
    }

    // Hai cu bam trong cung mot nhip deu doc `submitting` cu -> khoa bang ref
    if (sendingRef.current) return
    sendingRef.current = true
    setSubmitting(true)

    try {
      if (mode === 'register') {
        await startSignup(email, password)
        setMode('verify')
        setPassword('')
        setConfirmPassword('')

      } else if (mode === 'verify') {
        const draft = liveSignup()
        if (!draft) {
          // Qua han trong bo nho trang (10 phut): bat dau lai, khong doan
          switchMode('register')
          setError(t('auth_verify_code_expired'))
          return
        }
        const res = await fetch(`${API_BASE}/auth/register/verify`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: draft.email, code: otp, password: draft.password }),
        })
        if (!res.ok) throw await responseError(res)
        const data = await res.json()
        signupDraft = null
        toast.success(t('auth_register_done'))
        onSuccess(data)

      } else if (mode === 'login' || mode === 'link') {
        const res = await fetch(`${API_BASE}/auth/${mode === 'link' ? 'google' : 'login'}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(mode === 'link' ? { credential: linkCredential, password } : { email, password }),
        })
        if (!res.ok) throw await responseError(res)
        const data = await res.json()
        // Chi bao sau khi may chu xac nhan da lien ket (200), khong bao truoc
        if (mode === 'link') toast.success(t('auth_link_done'))
        // Chuyen nguyen ca AuthResponse: them truong moi o backend thi khong phai sua chuoi tham so o day
        onSuccess(data)

      } else if (mode === 'recover') {
        const res = await fetch(`${API_BASE}/auth/recover-with-google`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token: resetToken, credential: recoverCredential, confirm: true }),
        })
        if (!res.ok) throw await responseError(res)
        const data = await res.json()
        // Chi bao sau khi may chu da khoi phuc xong (200)
        finishRecoveryLink()
        toast.success(t('auth_recover_done'))
        onSuccess(data)

      } else if (mode === 'reset') {
        const res = await fetch(`${API_BASE}/auth/reset-password`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ token: resetToken, newPassword: password }),
        })
        if (!res.ok) throw await responseError(res)
        finishRecoveryLink()
        setSuccess(t('auth_reset_success'))
        setTimeout(() => switchMode('login'), 2000)
      }
    } catch (err) {
      setError(explainError(err, t, errMap))
    } finally {
      sendingRef.current = false
      setSubmitting(false)
    }
  }

  // Xac nhan qua email = luong khoi phuc san co, gui toi dung email cua lan dang nhap Google nay
  const confirmByEmail = () => {
    if (linkEmail) sendForgot(linkEmail)
    else switchMode('forgot')
  }

  if (mode === 'link' && sentTo) {
    return (
      <div className="ft-card ft-auth">
        <div className="ft-auth-head" data-bs-theme="dark">
          <div className="ft-auth-icon"><Icon name="mail" size={24} /></div>
          <h2 className="ft-auth-title">{t('auth_link_sent_title')}</h2>
          <p className="ft-auth-lead">{t('auth_link_sent_lead').replace('{email}', sentTo)}</p>
          <p className="ft-auth-sub">{t('auth_link_sent_next')}</p>
        </div>

        {error && <div className="alert alert-danger ft-auth-alert mb-3" role="alert">{error}</div>}

        <button type="button" className="btn btn-outline-secondary ft-auth-submit"
          disabled={resendIn > 0 || submitting} aria-busy={submitting} onClick={() => sendForgot(sentTo)}>
          {resendIn > 0 ? t('auth_forgot_resend_wait').replace('{s}', resendIn) : t('auth_forgot_resend')}
        </button>
        <div className="ft-auth-foot">
          <button type="button" className="btn btn-link ft-auth-link" onClick={() => switchMode('login')}>
            {t('auth_link_cancel')}
          </button>
        </div>
      </div>
    )
  }

  if (mode === 'link' && linkStep === 'choose') {
    return (
      <div className="ft-card ft-auth">
        <div className="ft-auth-head" data-bs-theme="dark">
          <div className="ft-auth-icon"><Icon name="lock" size={24} /></div>
          <h2 className="ft-auth-title">{t('auth_link_title')}</h2>
          <p className="ft-auth-sub">{t('auth_link_subtitle')}</p>
          {linkEmail && <p className="ft-auth-email"><Icon name="mail" size={16} /><span>{linkEmail}</span></p>}
        </div>

        {error && <div className="alert alert-danger ft-auth-alert mb-3" role="alert">{error}</div>}

        <div className="d-flex flex-column gap-2">
          <button type="button" className="btn btn-primary ft-auth-submit" autoFocus
            disabled={submitting} aria-busy={submitting} onClick={confirmByEmail}>
            {submitting ? t('auth_submitting') : t('auth_link_by_email')}
          </button>
          <button type="button" className="btn btn-outline-secondary ft-auth-submit"
            disabled={submitting} onClick={() => { setError(null); setLinkStep('password') }}>
            {t('auth_link_by_password')}
          </button>
        </div>
        <p className="ft-auth-sub mt-3 mb-0 text-center">{t('auth_link_once')}</p>

        <div className="ft-auth-foot">
          <button type="button" className="btn btn-link ft-auth-link" onClick={() => switchMode('login')}>
            {t('auth_link_cancel')}
          </button>
        </div>
      </div>
    )
  }

  const forgotSent = mode === 'forgot' && sentTo

  if (forgotSent) {
    return (
      <div className="ft-card ft-auth">
        <div className="ft-auth-head" data-bs-theme="dark">
          <div className="ft-auth-icon"><Icon name="mail" size={24} /></div>
          <h2 className="ft-auth-title">{t('auth_forgot_sent_title')}</h2>
          <p className="ft-auth-lead">{t('auth_forgot_sent_short').replace('{email}', sentTo)}</p>
          <p className="ft-auth-sub">{t('auth_forgot_sent_spam')}</p>
        </div>

        {error && <div className="alert alert-danger ft-auth-alert mb-3" role="alert">{error}</div>}

        <button type="button" className="btn btn-primary ft-auth-submit"
          onClick={() => switchMode('login')}>
          {t('auth_login_now')}
        </button>
        <div className="ft-auth-foot">
          <button type="button" className="btn btn-link ft-auth-link"
            disabled={resendIn > 0 || submitting} onClick={() => sendForgot()}>
            {resendIn > 0
              ? t('auth_forgot_resend_wait').replace('{s}', resendIn)
              : t('auth_forgot_resend')}
          </button>
        </div>
      </div>
    )
  }

  const icon = { login: 'user', register: 'user', verify: 'mail', forgot: 'key', reset: 'lock', link: 'lock', recover: 'lock' }[mode]
  const title = {
    login: t('auth_login_title'),
    register: t('auth_register_title'),
    forgot: t('auth_forgot_title'),
    reset: t('auth_reset_title'),
    link: t('auth_link_title'),
    recover: t('auth_recover_title'),
    verify: t('auth_verify_title'),
  }[mode]
  const subtitle = {
    login: t('auth_login_subtitle'),
    register: t('auth_register_subtitle'),
    forgot: reopened ? t('auth_recover_link_reopen') : t('auth_forgot_subtitle'),
    reset: t('auth_reset_subtitle'),
    link: linkEmail ? t('auth_link_password_sub').replace('{email}', linkEmail) : t('auth_link_password_sub_plain'),
    recover: t('auth_recover_subtitle'),
    verify: t('auth_verify_lead'),
  }[mode]

  return (
    <div className="ft-card ft-auth">
      <div className="ft-auth-head" data-bs-theme="dark">
        <div className="ft-auth-icon" key={mode}><Icon name={icon} size={24} /></div>
        <h2 className="ft-auth-title">{title}</h2>
        <p className="ft-auth-sub">{subtitle}</p>
        {mode === 'verify' && liveSignup() && (
          <p className="ft-auth-email"><Icon name="mail" size={16} /><span>{liveSignup().email}</span></p>
        )}
      </div>

      <form onSubmit={submit} className="d-flex flex-column gap-3">
        {mode === 'verify' && (
          <div>
            <label className="form-label ft-auth-label" htmlFor={`${uid}-otp`}>{t('auth_verify_code_label')}</label>
            {/* Mot o duy nhat: dan ca ma, dien tu dong tren dien thoai, trinh doc man hinh doc mot lan */}
            <input id={`${uid}-otp`} className="form-control ft-auth-otp" type="text" inputMode="numeric"
              autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} placeholder="000000" autoFocus required
              aria-describedby={`${uid}-otp-hint`}
              value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))} />
            <p className="ft-auth-sub mt-2 mb-0" id={`${uid}-otp-hint`}>{t('auth_verify_hint')}</p>
          </div>
        )}

        {mode !== 'reset' && mode !== 'link' && mode !== 'recover' && mode !== 'verify' && (
          <div>
            <label className="form-label ft-auth-label" htmlFor={`${uid}-email`}>{t('auth_email_label')}</label>
            <input id={`${uid}-email`} type="email" autoComplete="email" className="form-control" placeholder="ban@example.com"
              value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus />
          </div>
        )}

        {mode !== 'forgot' && mode !== 'recover' && mode !== 'verify' && (
          <div>
            <div className="ft-auth-label-row">
              <label className="form-label ft-auth-label" htmlFor={`${uid}-password`}>
                {mode === 'reset' ? t('auth_new_password_label') : t('auth_password_label')}
              </label>
              {mode === 'login' && (
                <button type="button" className="btn btn-link ft-auth-link"
                  onClick={() => switchMode('forgot')}>
                  {t('auth_forgot')}
                </button>
              )}
            </div>
            <div className="input-group">
              <input key={mode === 'link' ? 'link' : 'password'} id={`${uid}-password`} type={showPassword ? 'text' : 'password'} className="form-control"
                autoComplete={mode === 'login' || mode === 'link' ? 'current-password' : 'new-password'}
                autoFocus={mode === 'link'}
                placeholder={mode === 'register' ? t('auth_password_placeholder_register') : t('auth_password_placeholder_login')}
                value={password} onChange={(e) => setPassword(e.target.value)} required minLength={6} />
              <button type="button" className="btn btn-outline-secondary ft-auth-eye"
                aria-label={showPassword ? t('hide_password') : t('show_password')} aria-pressed={showPassword}
                onClick={() => setShowPassword((v) => !v)}>
                <Icon name={showPassword ? 'eye-off' : 'eye'} size={18} />
              </button>
            </div>
          </div>
        )}

        {(mode === 'register' || mode === 'reset') && (
          <div>
            <label className="form-label ft-auth-label" htmlFor={`${uid}-confirm`}>{t('auth_confirm_password_label')}</label>
            <div className="input-group">
              <input id={`${uid}-confirm`} type={showConfirmPassword ? 'text' : 'password'} className="form-control"
                autoComplete="new-password"
                placeholder={t('auth_confirm_placeholder')}
                value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)}
                required minLength={6} />
              <button type="button" className="btn btn-outline-secondary ft-auth-eye"
                aria-label={showConfirmPassword ? t('hide_password') : t('show_password')} aria-pressed={showConfirmPassword}
                onClick={() => setShowConfirmPassword((v) => !v)}>
                <Icon name={showConfirmPassword ? 'eye-off' : 'eye'} size={18} />
              </button>
            </div>
          </div>
        )}

        {mode === 'recover' && (
          <ul className="ft-auth-sub mb-0 ps-3 text-start">
            <li>{t('auth_recover_effect_password')}</li>
            <li>{t('auth_recover_effect_devices')}</li>
            <li>{t('auth_recover_effect_next')}</li>
          </ul>
        )}

        {error && <div className="alert alert-danger ft-auth-alert" role="alert">{error}</div>}
        {success && (
          <div className="alert alert-success ft-auth-alert" role="status">
            {success}
          </div>
        )}

        <button type="submit" className="btn btn-primary ft-auth-submit" disabled={submitting} aria-busy={submitting}>
          {submitting ? t('auth_submitting') : {
            login: t('auth_login_btn'),
            register: t('auth_register_continue'),
            verify: t('auth_verify_btn'),
            forgot: t('auth_forgot_guide_btn'),
            reset: t('auth_reset_btn'),
            link: t('auth_link_btn'),
            recover: t('auth_recover_btn'),
          }[mode]}
        </button>
      </form>

      {/* Chi hien o man dang nhap/dang ky - man dat lai mat khau thi khong lien quan.
          Nut Google tra ve MA loi tho nen phai qua errMap, khong hien thang cho nguoi dung. */}
      {/* Man dat lai mat khau: cach thu hai - lay lai tai khoan bang Google, khong can nghi ra mat khau */}
      {mode === 'reset' && !success && (
        <>
          <GoogleLoginButton onCredential={(credential) => { switchMode('recover'); setRecoverCredential(credential) }} />
          <p className="ft-auth-sub mt-2 mb-0">{t('auth_recover_hint')}</p>
        </>
      )}

      {(mode === 'login' || mode === 'register') && (
        <GoogleLoginButton
          onSuccess={onSuccess}
          onError={(code) => setError(explainError(code, t, errMap))}
          onLinkRequired={startLink}
        />
      )}

      <div className="ft-auth-foot">
        {mode === 'login' && (
          <>
            <span>{t('auth_no_account')} </span>
            <button type="button" className="btn btn-link ft-auth-link" onClick={() => switchMode('register')}>
              {t('auth_signup_now')}
            </button>
          </>
        )}
        {mode === 'verify' && (
          <div className="d-flex justify-content-center flex-wrap gap-3">
            <button type="button" className="btn btn-link ft-auth-link" disabled={resendIn > 0 || submitting} onClick={resendCode}>
              {resendIn > 0 ? t('auth_forgot_resend_wait').replace('{s}', resendIn) : t('auth_verify_resend')}
            </button>
            <button type="button" className="btn btn-link ft-auth-link" disabled={submitting} onClick={changeSignupEmail}>
              {t('auth_verify_change_email')}
            </button>
          </div>
        )}
        {mode === 'recover' && (
          <button type="button" className="btn btn-link ft-auth-link" onClick={() => switchMode('reset')}>
            {t('auth_recover_back')}
          </button>
        )}
        {mode === 'link' && (
          <button type="button" className="btn btn-link ft-auth-link"
            onClick={() => { setError(null); setPassword(''); setLinkStep('choose') }}>
            {t('auth_link_choose_other')}
          </button>
        )}
        {(mode === 'register' || mode === 'forgot') && (
          <>
            <span>{t('auth_has_account')} </span>
            <button type="button" className="btn btn-link ft-auth-link" onClick={() => switchMode('login')}>
              {t('auth_login_now')}
            </button>
          </>
        )}
      </div>
    </div>
  )
}