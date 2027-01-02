// v2: bo cac trang da luu kem token khoi phuc tren URL (ban truoc luu ca link /reset-password?token=...)
// v3: bo bieu tuong cu da luu
const CACHE_NAME = 'football-tracker-v3'
const API_CACHE = 'football-tracker-api-v1'
const TEXT_CACHE = 'football-tracker-push-texts' // chu cua thong bao day theo ngon ngu dang dung, app ghi (src/push.js)

const STATIC_ASSETS = [
  '/',
  '/index.html',
]

/*
 * Các endpoint được phép lưu lại để xem khi mất mạng.
 *
 * DANH SÁCH NÀY PHẢI CHỈ GỒM DỮ LIỆU CÔNG KHAI — thứ mọi người đọc đều giống nhau.
 * Không bao giờ thêm vào đây các đường dẫn trả về dữ liệu riêng của một người
 * (/api/favorites, /api/predictions/mine, /api/leagues, /api/admin...): máy dùng chung
 * thì người sau mở app lúc mất mạng sẽ đọc được dữ liệu của người trước.
 */
const CACHEABLE_API = [
  '/api/standings/',
  '/api/scorers/',
  '/api/matches/',
  '/api/teams/',
]

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(STATIC_ASSETS))
  )
  self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  // Giữ CẢ HAI kho; thiếu API_CACHE ở đây là mỗi lần kích hoạt lại xóa sạch dữ liệu offline
  const keep = [CACHE_NAME, API_CACHE, TEXT_CACHE]
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => !keep.includes(k)).map((k) => caches.delete(k)))
    )
  )
  self.clients.claim()
})

/** Lấy mạng trước, hỏng thì dùng bản đã lưu. Luôn ưu tiên dữ liệu mới. */
function networkFirst(request, cacheName) {
  return fetch(request)
    .then((response) => {
      if (response.ok) {
        const clone = response.clone()
        caches.open(cacheName).then((cache) => cache.put(request, clone))
      }
      return response
    })
    // Mat mang va chua co ban luu: tra loi mang ro rang. caches.match ra undefined ma dua thang vao respondWith
    // -> "Failed to convert value to 'Response'" (loi khong bat, ca trang /reset-password hong).
    .catch(() => caches.match(request).then((hit) => hit || Response.error()))
}

/*
 * Nhan thong bao day va hien len.
 *
 * Noi dung do backend gui la JSON { title, body, url, text? }. text = khoa cau co san (may chu khong biet ngon ngu nguoi nhan):
 * lay ban dich app da luu, chua co thi dung title / body may chu gui. Bam vao thong bao se mo app o
 * dung 'url' (vd /?post=12 de mo dung bai).
 *
 * Tin nhan rieng (/?dm=<id>): app dang mo truoc mat thi de app tu bao (thong bao trong app, hoac im lang neu dang xem dung
 * cuoc chat do) -> khong bao hai lan. Moi cuoc chat chi giu mot thong bao (tag). Safari bat buoc moi lan day phai hien thong
 * bao he thong, khong thi thu hoi dang ky -> luon hien.
 */
const UA = self.navigator.userAgent
const MUST_SHOW = /applewebkit/i.test(UA) && !/chrome|chromium|android/i.test(UA)

/** Hoi cua so dang o truoc mat: app tu bao duoc khong? Im lang qua 500 ms = khong. */
function appWillTell(client) {
  return new Promise((resolve) => {
    const { port1, port2 } = new MessageChannel()
    port1.onmessage = () => resolve(true)
    setTimeout(() => resolve(false), 500)
    client.postMessage({ type: 'ft-dm' }, [port2])
  })
}

async function pushDm(id, title, options, textKey) {
  if (textKey) {
    const texts = await caches.match('/push-texts', { cacheName: TEXT_CACHE }).then((r) => r && r.json()).catch(() => null)
    const own = texts && texts[textKey]
    if (own) {
      title = own.title || title
      options.body = own.body || options.body
    }
  }
  const list = await self.clients.matchAll({ type: 'window' })
  const front = MUST_SHOW ? null : list.find((c) => c.focused && c.visibilityState === 'visible')
  const told = front ? await appWillTell(front) : false
  if (!told) await self.registration.showNotification(title, { ...options, tag: `dm-${id}`, renotify: true })
  // Cac cua so con lai cap nhat so chua doc ma khong bao them lan nua
  list.forEach((c) => { if (!told || c !== front) c.postMessage({ type: 'ft-dm', shown: true }) })
}

self.addEventListener('push', (event) => {
  let data = {}
  try {
    data = event.data ? event.data.json() : {}
  } catch (e) {
    data = {}
  }
  const title = data.title || 'Football Stats Tracker'
  const options = {
    body: data.body || '',
    icon: '/icon-192.png?v=2',
    badge: '/icon-192.png?v=2',
    data: { url: data.url || '/' },
  }
  const dm = /^\/\?dm=(\d*)$/.exec(options.data.url)
  event.waitUntil(dm ? pushDm(dm[1], title, options, data.text) : self.registration.showNotification(title, options))
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const url = (event.notification.data && event.notification.data.url) || '/'
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      // Da mo mot cua so app -> dua no ve dung url roi focus; chua thi mo cua so moi
      for (const client of list) {
        if ('focus' in client) {
          if ('navigate' in client) client.navigate(url).catch(() => {})
          return client.focus()
        }
      }
      if (self.clients.openWindow) return self.clients.openWindow(url)
      return undefined
    })
  )
})

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return

  const url = event.request.url

  if (url.includes('/api/')) {
    /*
     * Các đường dẫn trong danh sách trả về cùng một nội dung cho mọi người, nên lưu lại
     * kể cả khi request có kèm token đăng nhập — app vẫn gắn token vào mọi lời gọi.
     * Đường dẫn ngoài danh sách thì đi thẳng ra mạng, không lưu gì.
     */
    if (CACHEABLE_API.some((path) => url.includes(path))) {
      event.respondWith(networkFirst(event.request, API_CACHE))
    }
    return
  }

  // Link khoi phuc tai khoan: khong bao gio luu (URL chua token dung mot lan)
  if (new URL(url).searchParams.has('token')) return

  event.respondWith(networkFirst(event.request, CACHE_NAME))
})
