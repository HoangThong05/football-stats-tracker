import { useEffect, useRef, useState } from 'react'
import { API_BASE } from '../api'
import { useTranslation } from 'react-i18next'

/**
 * Nut "Dang nhap bang Google", dung Google Identity Services.
 *
 * LUONG: Google cho nguoi dung chon tai khoan -> tra ve mot ID token -> ta gui token do
 * len backend -> backend XAC MINH chu ky roi phat JWT cua app. Frontend khong tu tin
 * bat ky thong tin nao trong token, chi lam nguoi chuyen thu.
 *
 * Tu an di khi backend chua cau hinh GOOGLE_CLIENT_ID - hien nut roi bam vao moi bao
 * loi thi te hon la khong hien.
 */

const GSI_SRC = 'https://accounts.google.com/gsi/client'

/*
 * initialize() cua Google chi goi MOT lan cho ca trang (goi lai moi lan nut gan vao -> Google canh bao
 * "initialize() is called multiple times"). Callback chung chuyen ket qua cho nut dang hien tren man hinh.
 */
let gsiClientId = null
let activeGoogleCallback = null
function initGoogleOnce(clientId) {
  if (gsiClientId === clientId) return
  gsiClientId = clientId
  window.google.accounts.id.initialize({
    client_id: clientId,
    callback: (response) => activeGoogleCallback?.(response),
  })
}

/** Nap script cua Google dung MOT lan cho ca trang, du co bao nhieu nut. */
let gsiPromise = null
function loadGoogleScript() {
  if (gsiPromise) return gsiPromise

  gsiPromise = new Promise((resolve, reject) => {
    if (window.google?.accounts?.id) {
      resolve()
      return
    }
    const script = document.createElement('script')
    script.src = GSI_SRC
    script.async = true
    script.defer = true
    script.onload = resolve
    script.onerror = reject
    document.head.appendChild(script)
  })

  return gsiPromise
}

/**
 * @param onCredential (credential) => void - neu co: KHONG tu dang nhap, chi trao token Google cho man cha (khoi phuc tai
 *        khoan bang Google). Token chi di qua bo nho.
 * @param onLinkRequired (credential) => void - email nay da co tai khoan mat khau (409 google_link_required): man cha hoi
 *        mat khau roi gui lai CHINH token nay. Token chi di qua bo nho, khong luu lai o dau.
 * @param onConfirmRequired (credential) => void - tai khoan MOI, chua tao (409 google_signup_confirmation_required): man cha
 *        hoi xac nhan Dieu khoan / 18+ roi gui lai chinh token nay. Token chi di qua bo nho.
 */
export default function GoogleLoginButton({ onSuccess, onError, onLinkRequired, onConfirmRequired, onCredential }) {
  const { t, i18n: { language } } = useTranslation()
  const boxRef = useRef(null)
  const [clientId, setClientId] = useState(null)
  const [failed, setFailed] = useState(false)

  /*
   * Giu callback moi nhat trong ref thay vi cho vao dependency cua effect ve nut.
   *
   * Nut cua Google chi nen ve MOT lan. Neu effect phu thuoc thang onSuccess/onError thi
   * moi lan cha (AuthPanel) render lai - tuc moi phim go vao o email - ham inline onError
   * lai la tham chieu moi, effect chay lai va ve lai nut. Google ve nut chung truoc roi
   * moi doi sang nut ca nhan hoa, nen ve lai lien tuc thanh ra nhap nhay.
   */
  const onSuccessRef = useRef(onSuccess)
  const onErrorRef = useRef(onError)
  const onLinkRequiredRef = useRef(onLinkRequired)
  const onConfirmRequiredRef = useRef(onConfirmRequired)
  const onCredentialRef = useRef(onCredential)
  useEffect(() => {
    onSuccessRef.current = onSuccess
    onErrorRef.current = onError
    onLinkRequiredRef.current = onLinkRequired
    onConfirmRequiredRef.current = onConfirmRequired
    onCredentialRef.current = onCredential
  })

  /*
   * Hoi backend xem tinh nang co duoc bat khong, thay vi doc bien moi truong cua
   * frontend. Nhu vay chi phai cau hinh Client ID o MOT noi - lech nhau giua hai ben
   * se ra loi "invalid audience" rat kho doan.
   */
  useEffect(() => {
    let cancelled = false

    fetch(`${API_BASE}/auth/google/enabled`)
      .then((res) => (res.ok ? res.json() : { enabled: false }))
      .then((data) => {
        if (!cancelled) setClientId(data.enabled ? data.clientId : null)
      })
      .catch(() => {
        if (!cancelled) setClientId(null)
      })

    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    if (!clientId || !boxRef.current) return undefined

    let cancelled = false
    let handle = null

    loadGoogleScript()
      .then(() => {
        if (cancelled || !boxRef.current) return

        initGoogleOnce(clientId)
        handle = (response) => {
          if (onCredentialRef.current) {
            onCredentialRef.current(response.credential)
            return
          }
          fetch(`${API_BASE}/auth/google`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ credential: response.credential }),
          })
            .then(async (res) => {
              const data = await res.json().catch(() => ({}))
              if (data.message === 'google_link_required') {
                onLinkRequiredRef.current(response.credential)
                return null
              }
              if (data.message === 'google_signup_confirmation_required') {
                onConfirmRequiredRef.current(response.credential)
                return null
              }
              if (!res.ok) throw new Error(data.message || 'google_login_failed')
              return data
            })
            .then((data) => data && onSuccessRef.current(data))
            // Tra ve MA loi tho; AuthPanel doi sang cau tieng Viet qua errMap cua no
            .catch((err) => onErrorRef.current?.(err.message))
        }
        activeGoogleCallback = handle

        /*
         * shape 'rectangular' + KHONG dat width co dinh.
         *
         * Truoc day dat shape 'pill' kem width 320: Google ve nut bo tron BEN TRONG mot
         * khung rong 320px cua chinh no, thanh ra hai duong vien long nhau. Bo width di
         * thi nut tu vua khung cua minh, con hinh chu nhat bo goc thi dong bo voi o nhap
         * va nut xanh phia tren.
         */
        // locale: chu tren nut theo ngon ngu cua app (khong theo trinh duyet); ve lai khi doi ngon ngu
        boxRef.current.replaceChildren()
        window.google.accounts.id.renderButton(boxRef.current, {
          theme: 'outline',
          size: 'large',
          shape: 'rectangular',
          text: 'signin_with',
          locale: language === 'en' ? 'en' : 'vi',
        })
      })
      .catch(() => {
        // Chan quang cao hoac mat mang -> khong nap duoc script, an nut di
        if (!cancelled) setFailed(true)
      })

    return () => {
      cancelled = true
      if (activeGoogleCallback === handle) activeGoogleCallback = null
    }
    // Chi phu thuoc clientId + ngon ngu: nut ve mot lan, khong ve lai theo tung phim go
  }, [clientId, language])

  if (!clientId || failed) return null

  return (
    <div className="ft-google-login">
      <div className="ft-google-divider">
        <span>{t('account:auth.or')}</span>
      </div>
      <div ref={boxRef} className="ft-google-button" />
    </div>
  )
}
