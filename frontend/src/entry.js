/*
 * Loi vao trang (Landing LP-02): mo trang gioi thieu hay mo thang ung dung. App khong co router - chi doc URL MOT lan luc nap.
 *
 * - Khach moi o "/"            -> trang gioi thieu.
 * - Da tung vao app (ft_entered), con dau phien cu (ft_token, ke ca het han - phien chi 24h) hoac mo tu PWA da cai -> app.
 * - ?admin ?token ?post ?dm, /reset-password va moi duong dan khac -> app (link sau, thong bao day giu nguyen).
 * - "/u/<id>"                  -> app, mo san ho so cong khai do (lien ket chia se).
 * - "/welcome"                 -> luon mo lai trang gioi thieu (nut o chan trang app).
 * - "/about", "/privacy"...     -> trang thong tin (infoPages.js, LP-04). Khong tinh la "da vao app".
 *
 * Bam vao app thi URL la "/app"; bam thuong hieu thi ve "/welcome", ke ca khi dang dang nhap (phien giu nguyen).
 * Trang thai bao tri KHONG quyet dinh o day: App.jsx chan truoc, trang gioi thieu nam ben trong cong do.
 * Ngoai le duy nhat: bon trang phap ly (infoPages.js isLegalPage, Root.jsx) luon doc duoc.
 */
import { infoPageFromPath, infoPath } from './infoPages'

const ENTERED_KEY = 'ft_entered'
export const WELCOME_PATH = '/welcome'
const APP_PATH = '/app'
const APP_PARAMS = ['admin', 'token', 'post', 'dm']

const isWelcomePath = () => window.location.pathname.replace(/\/+$/, '') === WELCOME_PATH

function usedAppBefore() {
  try {
    return localStorage.getItem(ENTERED_KEY) != null || localStorage.getItem('ft_token') != null
  } catch {
    return false
  }
}

function resolveEntry() {
  const params = new URLSearchParams(window.location.search)
  if (APP_PARAMS.some((p) => params.has(p))) return 'app'
  if (isWelcomePath()) return 'landing'
  if (infoPageFromPath()) return 'info'
  if (window.location.pathname !== '/') return 'app'
  const installed = window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true
  return installed || usedAppBefore() ? 'app' : 'landing'
}

/** Tinh luc nap module: phai doc ft_token TRUOC khi loadSavedSession xoa token het han. */
export const INITIAL_ENTRY = resolveEntry()

export function rememberAppVisit() {
  try { localStorage.setItem(ENTERED_KEY, '1') } catch { /* che do rieng tu: lan sau lai thay trang gioi thieu */ }
}

/** Gan nhan muc lich su hien tai -> nut lui / tien cua trinh duyet biet muc nao la trang gioi thieu. Giu nguyen URL. */
export function tagHistory(entry) {
  if (entry === 'landing' || window.history.state?.ftEntry) window.history.replaceState({ ftEntry: entry }, '')
}

/** Ho so cong khai: /u/<id>. Duong dan on dinh de chia se; chi chua id, khong chua ten hay email. */
export const profilePath = (userId) => `/u/${userId}`

export function profileIdFromPath() {
  const m = /^\/u\/(\d{1,15})\/?$/.exec(window.location.pathname)
  return m ? Number(m[1]) : null
}

/** Da roi ho so mo tu lien ket -> ve URL cua app, de tai lai trang khong mo lai ho so do. Khong them muc lich su. */
export function leaveProfilePath(userId) {
  const linked = profileIdFromPath()
  if (linked != null && linked !== userId) window.history.replaceState(window.history.state, '', APP_PATH)
}

/** infoPage: khoa trang thong tin khi entry = 'info'. */
export function pushEntry(entry, infoPage) {
  const url = entry === 'landing' ? WELCOME_PATH : entry === 'info' ? infoPath(infoPage) : APP_PATH
  window.history.pushState({ ftEntry: entry }, '', url)
}

export function entryFromHistory(state) {
  // Trang thong tin luon nhan theo URL (muc lich su cua lien ket #muc khong co state)
  if (infoPageFromPath()) return 'info'
  return state?.ftEntry === 'landing' || (!state?.ftEntry && isWelcomePath()) ? 'landing' : 'app'
}
