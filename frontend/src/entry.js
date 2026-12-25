/*
 * Loi vao trang (Landing LP-02): mo trang gioi thieu hay mo thang ung dung. App khong co router - chi doc URL MOT lan luc nap.
 *
 * - Khach moi o "/"            -> trang gioi thieu.
 * - Da tung vao app (ft_entered), con dau phien cu (ft_token, ke ca het han - phien chi 24h) hoac mo tu PWA da cai -> app.
 * - ?admin ?token ?post ?dm, /reset-password va moi duong dan khac -> app (link sau, thong bao day giu nguyen).
 * - "/welcome"                 -> luon mo lai trang gioi thieu (nut o chan trang app).
 * - "/about", "/privacy"...     -> trang thong tin (infoPages.js, LP-04). Khong tinh la "da vao app".
 *
 * Vao app thi URL van la "/" (khong them duong dan moi): Service Worker da luu san "/" nen PWA tai lai offline nhu cu.
 * Trang thai bao tri KHONG quyet dinh o day: App.jsx chan truoc, trang gioi thieu nam ben trong cong do.
 * Ngoai le duy nhat: bon trang phap ly (infoPages.js isLegalPage, Root.jsx) luon doc duoc.
 */
import { infoPageFromPath, infoPath } from './infoPages'

const ENTERED_KEY = 'ft_entered'
export const WELCOME_PATH = '/welcome'
const HOME_PATH = '/app'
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

/** infoPage: khoa trang thong tin khi entry = 'info'. */
export function pushEntry(entry, infoPage) {
  const url = entry === 'landing' ? WELCOME_PATH : entry === 'info' ? infoPath(infoPage) : '/'
  window.history.pushState({ ftEntry: entry }, '', url)
}

/** Bam thuong hieu -> trang chu ung dung. Thay muc lich su hien tai, khong them muc moi. */
export function showHomeUrl() {
  window.history.replaceState({ ftEntry: 'app' }, '', HOME_PATH)
}

export function entryFromHistory(state) {
  // Trang thong tin luon nhan theo URL (muc lich su cua lien ket #muc khong co state)
  if (infoPageFromPath()) return 'info'
  return state?.ftEntry === 'landing' || (!state?.ftEntry && isWelcomePath()) ? 'landing' : 'app'
}
