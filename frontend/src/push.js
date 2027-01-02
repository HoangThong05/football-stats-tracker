/*
 * Thong bao day (Web Push) tu phia trinh duyet.
 *
 * Luong: lay khoa cong khai VAPID tu backend -> xin quyen -> dang ky voi trinh duyet
 * (PushManager) -> gui dang ky len backend luu. Tat thi huy dang ky + bao backend quen.
 *
 * Service worker (sw.js) la noi NHAN day va hien thong bao len; file nay chi lo phan
 * bat/tat va trao doi voi may chu.
 */
import { API_BASE, authHeaders } from './api'

/** Trinh duyet co du kha nang nhan thong bao day khong. */
export function pushSupported() {
  return (
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  )
}

/** Khoa VAPID la base64url; PushManager can dang Uint8Array. */
function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4)
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/')
  const raw = atob(base64)
  const arr = new Uint8Array(raw.length)
  for (let i = 0; i < raw.length; i += 1) arr[i] = raw.charCodeAt(i)
  return arr
}

/** { enabled, publicKey } - enabled=false nghia la may chu chua cau hinh khoa VAPID. */
export async function getPushConfig(token) {
  try {
    const res = await fetch(`${API_BASE}/push/public-key`, { headers: authHeaders(token) })
    if (!res.ok) return { enabled: false, publicKey: '' }
    return await res.json()
  } catch {
    return { enabled: false, publicKey: '' }
  }
}

/*
 * Dang ky push thuoc ve TRINH DUYET, khong thuoc tai khoan: dang xuat ma khong go thi may nay van nhan (va hien noi dung) tin
 * nhan rieng cua nguoi truoc. Vi vay ghi lai may dang gan voi ai (OWNER) va ai da tung bat tren may nay (wish).
 */
const OWNER = 'ft_push_owner' // id, hoac '?' + id = vua dang nhap lai, can gui lai len may chu
const wish = (id) => `ft_push_on_${id}`
const store = {
  get: (k) => { try { return localStorage.getItem(k) } catch { return null } },
  set: (k, v) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v) } catch { /* che do rieng tu */ } },
}
const me = () => store.get('ft_user_id')

// Moi viec dung toi dang ky chay lan luot: dang xuat roi dang nhap ngay thi khong chen nhau
let queue = Promise.resolve()
function inOrder(fn) {
  const run = queue.then(fn)
  queue = run.catch(() => {})
  return run
}

/** Chu cua thong bao day theo ngon ngu dang dung: service worker khong doc duoc localStorage / i18next nen app luu san (sw.js). */
export async function savePushTexts(texts) {
  if (!pushSupported()) return
  try {
    const cache = await caches.open('football-tracker-push-texts')
    await cache.put('/push-texts', new Response(JSON.stringify(texts), { headers: { 'Content-Type': 'application/json' } }))
  } catch {
    /* khong luu duoc: service worker dung chu may chu gui */
  }
}

async function registration() {
  return pushSupported() ? navigator.serviceWorker.getRegistration() : null
}

/** Go cac thong bao tin nhan con nam trong khay. id bo trong = cua moi cuoc chat. */
export async function closeDmNotifications(id) {
  try {
    const list = await (await registration())?.getNotifications() ?? []
    list.filter((n) => (id == null ? n.tag.startsWith('dm-') : n.tag === `dm-${id}`)).forEach((n) => n.close())
  } catch {
    /* trinh duyet khong ho tro */
  }
}

/** Dang ky push hien tai cua trinh duyet nay (null neu chua bat). */
export function currentSubscription() {
  return inOrder(async () => (await registration())?.pushManager.getSubscription() ?? null)
}

async function save(token, sub) {
  const json = sub.toJSON() // { endpoint, keys: { p256dh, auth } }
  const res = await fetch(`${API_BASE}/push/subscribe`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders(token) },
    body: JSON.stringify({ endpoint: json.endpoint, keys: json.keys }),
  })
  if (!res.ok) throw new Error('subscribe_failed')
}

async function subscribe(token, publicKey, id) {
  const reg = await navigator.serviceWorker.ready
  const old = await reg.pushManager.getSubscription()
  const sub = old || await reg.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: urlBase64ToUint8Array(publicKey),
  })
  try {
    await save(token, sub)
  } catch (e) {
    // May chu chua luu thi khong de nut hien "dang bat"
    if (!old) await sub.unsubscribe().catch(() => {})
    throw e
  }
  store.set(OWNER, id)
  store.set(wish(id), '1')
  return sub
}

/**
 * Bat thong bao tren thiet bi nay: xin quyen, dang ky, gui len backend.
 * @throws Error('denied') neu nguoi dung tu choi quyen
 */
export async function enablePush(token, publicKey) {
  const id = me()
  const perm = await Notification.requestPermission()
  if (perm !== 'granted') {
    throw new Error('denied')
  }
  return inOrder(() => subscribe(token, publicKey, id))
}

async function unbind(token) {
  const sub = await (await registration())?.pushManager.getSubscription()
  store.set(OWNER, null)
  if (!sub) return
  await Promise.all([
    fetch(`${API_BASE}/push/unsubscribe`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...authHeaders(token) },
      body: JSON.stringify({ endpoint: sub.endpoint }),
    }).catch(() => {}),
    sub.unsubscribe().catch(() => {}),
  ])
}

/** Tat thong bao tren thiet bi nay: bao backend quen + huy dang ky voi trinh duyet. */
export function disablePush(token) {
  const id = me()
  return inOrder(async () => {
    store.set(wish(id), null)
    await unbind(token)
  })
}

/** Nguoi dung tu dang xuat: may nay thoi nhan thong bao cua ho. Lan sau ho dang nhap lai thi syncPush bat lai. */
export function releasePush(token) {
  closeDmNotifications()
  return inOrder(() => unbind(token)).catch(() => {})
}

/** Vua dang nhap: may chu co the da xoa dang ky (dat lai mat khau) -> syncPush gui lai mot lan. */
export function markPushStale() {
  const id = me()
  if (id && store.get(OWNER) === id) store.set(OWNER, `?${id}`)
}

/**
 * Giu dang ky push khop voi tai khoan dang dang nhap. Khong bao gio hoi quyen; khong co gi thay doi thi khong goi mang.
 * @param canWrite false = may chu dang cho xac nhan Dieu khoan -> chi go dang ky cua tai khoan khac
 */
export function syncPush(token, canWrite) {
  const id = me()
  return inOrder(async () => {
    const reg = await registration()
    if (!reg || !id || me() !== id) return
    let sub = await reg.pushManager.getSubscription()
    const owner = store.get(OWNER)
    if (sub && owner && owner.replace('?', '') !== id) {
      // Cua nguoi dang nhap truoc (phien het han, khong bam dang xuat): huy o trinh duyet, may chu tu don khi day bao 404 / 410
      if (!await sub.unsubscribe()) return
      closeDmNotifications()
      store.set(OWNER, null)
      sub = null
    }
    if (!canWrite) return
    if (sub) {
      if (owner === id) return
      await save(token, sub)
      store.set(OWNER, id)
      store.set(wish(id), '1')
    } else if (store.get(wish(id)) && Notification.permission === 'granted') {
      const config = await getPushConfig(token)
      if (config.enabled) await subscribe(token, config.publicKey, id)
    }
  }).catch(() => {})
}
