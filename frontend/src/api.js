export const API_BASE = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080/api'

// Nguoi dung thuong DANG bi chan boi bao tri? App.jsx cap nhat qua setMaintenanceBlocked.
// Khi true, lop boc fetch o duoi KHONG goi mang cac endpoint du lieu nua (tra 503 gia),
// de khong spam request + console do + goi Render suot thoi gian bao tri (vd coming-soon ca thang).
let maintenanceBlocked = false
export function setMaintenanceBlocked(value) {
  maintenanceBlocked = !!value
}

/*
 * F3 - cong khoi dong: luc mo app CHUA biet co dang bao tri hay khong. Truoc day request du lieu di thang ra mang cung luc
 * voi /maintenance -> khach/nguoi dung thuong nhan mot loat 503 + console do. Gio cac request du lieu CHO den khi App da
 * ap trang thai bao tri (releaseMaintenanceGate goi SAU setMaintenanceBlocked), roi moi danh gia lai: bi chan -> 503 gia
 * nhu cu, khong bi chan -> di that. /maintenance va /auth/ khong bao gio phai cho.
 *
 * Trang thai: 'unknown' (dang cho) | 'resolved' (da biet) | 'unavailable' (/maintenance loi hoac qua han cho).
 * 'unavailable' giu chinh sach CU: cho qua (backend van tu chan bang 503) - nen luc nay KHONG bao dam 0 request bao ve.
 *
 * Han cho 30 s: lon hon nhieu thoi gian /maintenance tra loi khi Render dang chay (~0,1-0,3 s), phu phan lon thoi gian
 * Render thuc day (cac request du lieu luc do cung phai doi chinh may chu do), va NHO hon nhip poll ngan nhat (45 s) nen
 * moi nguon chi co toi da mot request dang cho. Moi request chi duoc tha dung mot lan.
 */
const STARTUP_WAIT_MS = 30_000
let readiness = 'unknown'
let waiters = []
let gateTimer = null

export function releaseMaintenanceGate(state = 'resolved') {
  if (readiness !== 'unknown') {
    if (state === 'resolved') readiness = 'resolved' // /maintenance tra loi muon sau han cho / sau loi
    return
  }
  readiness = state === 'resolved' ? 'resolved' : 'unavailable'
  clearTimeout(gateTimer)
  gateTimer = null
  const list = waiters
  waiters = []
  list.forEach((release) => release())
}

/** window nhan su kien nay (detail = token cua request) khi may chu tu choi mot thao tac vi tai khoan chua xac nhan Dieu khoan / 18+. */
export const LEGAL_REQUIRED_EVENT = 'ft-legal-required'

/** Chi doc ban sao cua phan hoi 403; man hinh goi van nhan phan hoi goc va tu bao loi nhu cu. */
function announceLegalGate(res, init) {
  if (res.status !== 403) return
  const auth = new Headers(init.headers || {}).get('Authorization')
  if (!auth) return
  res.clone().json().then((body) => {
    if (body?.message === 'legal_confirmation_required') {
      window.dispatchEvent(new CustomEvent(LEGAL_REQUIRED_EVENT, { detail: auth.replace(/^Bearer /, '') }))
    }
  }).catch(() => {})
}

function currentToken() {
  try { return localStorage.getItem('ft_token') } catch { return null }
}

function abortError(message) {
  return new DOMException(message, 'AbortError')
}

// Tu gan token (neu dang dang nhap) vao MOI request toi backend - ke ca cac endpoint CONG
// KHAI von goi khong kem token (Hom nay, doi bong, tran dau, BXH...). Nho vay khi BAO TRI,
// request cua admin luon mang token -> backend nhan ra admin va cho qua; neu khong thi cac
// trang dung endpoint cong khai se bi 503 du dang dang nhap admin.
// Chi gan cho URL cua CHINH backend (API_BASE) - khong dong vao Cloudinary/Giphy/football-data.
if (typeof window !== 'undefined' && !window.__ftFetchPatched) {
  window.__ftFetchPatched = true
  const nativeFetch = window.fetch.bind(window)

  // Cho cong khoi dong. Tha ra thi chay lai lop boc (luc do da biet trang thai bao tri).
  const waitForMaintenance = (input, init) => new Promise((resolve, reject) => {
    const signal = init.signal
    if (signal?.aborted) { reject(abortError('Request aborted')); return }
    const tokenAtStart = currentToken()
    let settled = false
    const onAbort = () => {
      if (settled) return
      settled = true
      waiters = waiters.filter((w) => w !== release)
      reject(abortError('Request aborted'))
    }
    const release = () => {
      if (settled) return
      settled = true
      signal?.removeEventListener('abort', onAbort)
      // Dang nhap / dang xuat / doi tai khoan trong luc cho -> request nay thuoc phien cu: khong gui voi thong tin cu
      if (currentToken() !== tokenAtStart) { reject(abortError('Session changed while waiting for maintenance status')); return }
      resolve(patchedFetch(input, init))
    }
    signal?.addEventListener('abort', onAbort, { once: true })
    waiters.push(release)
    if (!gateTimer) gateTimer = setTimeout(() => releaseMaintenanceGate('unavailable'), STARTUP_WAIT_MS)
  })

  const patchedFetch = (input, init = {}) => {
    if (typeof input === 'string' && input.startsWith(API_BASE)) {
      // Van cho /maintenance (de biet khi tat) va /auth/ (de dang nhap admin, khoi phuc) di tiep.
      const path = input.slice(API_BASE.length)
      const allowed = path.startsWith('/maintenance') || path.startsWith('/auth/')
      if (!allowed && readiness === 'unknown') return waitForMaintenance(input, init)
      // Bi chan boi bao tri -> cat cac request du lieu ngay tai cho (khong cham mang).
      if (maintenanceBlocked) {
        if (!allowed) {
          return Promise.resolve(new Response('{"maintenance":true}', {
            status: 503,
            headers: { 'Content-Type': 'application/json' },
          }))
        }
      }
      let token = null
      try { token = localStorage.getItem('ft_token') } catch { /* che do rieng tu */ }
      if (token) {
        const headers = new Headers(init.headers || {})
        if (!headers.has('Authorization')) {
          headers.set('Authorization', `Bearer ${token}`)
          init = { ...init, headers }
        }
      }
      return nativeFetch(input, init).then((res) => { announceLegalGate(res, init); return res })
    }
    return nativeFetch(input, init)
  }
  window.fetch = patchedFetch
}

// view -> đường dẫn API tương ứng.
// "compare" dùng lại chính dữ liệu bảng xếp hạng, không tốn thêm request.
// season (tuỳ chọn): năm bắt đầu mùa giải (vd 2024 = mùa 2024/25) - chỉ áp dụng cho
// standings/compare/scorers, bỏ qua ở các view khác.
export function endpointFor(view, league, season) {
  const seasonQuery = season ? `?season=${season}` : ''
  if (view === 'standings' || view === 'compare') return `${API_BASE}/standings/${league}${seasonQuery}`
  if (view === 'scorers') return `${API_BASE}/scorers/${league}${seasonQuery}`
  if (view === 'predict') return `${API_BASE}/predictions/matches/${league}`
  return `${API_BASE}/matches/${league}/${view}`
}

export function authHeaders(token) {
  return token ? { Authorization: `Bearer ${token}` } : {}
}

/**
 * JWT còn hạn không? Chỉ dùng để quyết định hiển thị giao diện đã/chưa đăng nhập —
 * KHÔNG thay thế việc xác thực ở backend (backend vẫn tự kiểm tra chữ ký + hạn).
 * Token hỏng/không đọc được thì coi như hết hạn cho an toàn.
 */
export function isTokenExpired(token) {
  if (!token) return true
  try {
    // JWT dùng base64url (- _) thay vì base64 chuẩn (+ /)
    const payload = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')
    const { exp } = JSON.parse(atob(payload))
    if (!exp) return false
    return exp * 1000 <= Date.now()
  } catch {
    return true
  }
}

/**
 * Đọc phiên đăng nhập đã lưu. Nếu token hết hạn thì xoá luôn, tránh tình trạng
 * giao diện hiện "đang đăng nhập" nhưng mọi request đều bị backend trả 403.
 */
export function loadSavedSession() {
  const token = localStorage.getItem('ft_token')
  if (isTokenExpired(token)) {
    clearSavedSession()
    return { token: null, email: null, role: null, hasPassword: true, viaGoogle: false,
             displayName: null, avatarUrl: null, userId: null }
  }
  return {
    token,
    email: localStorage.getItem('ft_email'),
    role: localStorage.getItem('ft_role'),
    // Thieu khoa nay = phien luu tu ban cu -> coi nhu co mat khau (dung voi hau het).
    // Doan sai thi man doi mat khau chi hoi thua 1 o, khong khoa ai ra ngoai.
    hasPassword: localStorage.getItem('ft_has_password') !== 'false',
    viaGoogle: localStorage.getItem('ft_via_google') === 'true',
    displayName: localStorage.getItem('ft_display_name'),
    avatarUrl: localStorage.getItem('ft_avatar_url'),
    userId: Number(localStorage.getItem('ft_user_id')) || null,
  }
}

export function clearSavedSession() {
  localStorage.removeItem('ft_token')
  localStorage.removeItem('ft_email')
  localStorage.removeItem('ft_role')
  localStorage.removeItem('ft_has_password')
  localStorage.removeItem('ft_via_google')
  localStorage.removeItem('ft_display_name')
  localStorage.removeItem('ft_avatar_url')
  localStorage.removeItem('ft_user_id')
}
