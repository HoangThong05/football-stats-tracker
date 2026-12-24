/*
 * Loi ky thuat -> cau nguoi dung doc duoc (F-16).
 *
 * Man hinh chi hien CAU GIAI THICH theo ngon ngu dang chon; ma loi / ma HTTP goc duoc ghi vao console cho nguoi
 * phat trien (warn, khong hien cho nguoi dung). Khong doi cach goi API hay xu ly ma HTTP - chi doi cau chu.
 */
const STATUS_KEYS = { 401: 'errors:err.session', 403: 'errors:err.forbidden', 404: 'errors:err.not_found', 429: 'errors:err.too_many' }
// Chrome / Firefox / Safari bao mat mang bang ba cau khac nhau
const NETWORK = /failed to fetch|networkerror|load failed/i
// Backend tra 401 voi cau khong dau nay khi tai khoan cua token khong con
const CODE_KEYS = { 'Nguoi dung khong ton tai': 'errors:err.session' }

/** Phan hoi loi cua backend { message: '<ma>' } -> Error giu ca ma lan ma HTTP. */
export async function responseError(res) {
  const body = await res.json().catch(() => ({}))
  return Object.assign(new Error(body.message || `HTTP ${res.status}`), { status: res.status })
}

const messageOf = (err) => (typeof err === 'string' ? err : err?.message || '')

/** @param known { maLoi: cau da dich } - loi nghiep vu ma man hinh do biet ro */
export function describeError(err, t, known = {}) {
  const code = messageOf(err)
  if (known[code]) return known[code]
  if (CODE_KEYS[code]) return t(CODE_KEYS[code])
  if (NETWORK.test(code)) return t('errors:err.network')
  const status = err?.status || Number(/^(?:Loi|HTTP) (\d{3})$/.exec(code)?.[1])
  if (STATUS_KEYS[status]) return t(STATUS_KEYS[status])
  return t(status >= 500 ? 'errors:err.server' : 'errors:err.unknown')
}

/** Dung trong catch cua form/thao tac: nhu describeError, loi ngoai du kien thi ghi chi tiet vao console. */
export function explainError(err, t, known = {}) {
  if (!known[messageOf(err)]) console.warn('[Football Tracker]', err)
  return describeError(err, t, known)
}
