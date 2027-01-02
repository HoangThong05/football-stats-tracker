import { useCallback, useEffect, useRef, useState } from 'react'
import { API_BASE, authHeaders } from './api'

const REFRESH_MS = 90_000
const MAX_TOASTS = 3

/** Nguoi dung dang xem gi trong Tin nhan: id nguoi kia | 'list' (danh sach) | null. Messages.jsx ghi, chi doc o day. */
export const dmViewing = { current: null }

/** window nhan su kien nay (detail = hop thu vua tai) khi co tin moi -> Messages dung luon, khong phai goi lai. */
export const DM_LIST_EVENT = 'ft-dm-list'

/**
 * So tin nhan rieng chua doc (cham do tren avatar, so trong menu) + bao tin moi ngay trong app.
 *
 * May chu tu theo doi "da doc" (readAt) nen o day chi can hoi con so. Chi khi con so TANG moi tai hop thu MOT lan de biet ai
 * nhan. Thiet bi da bat Web Push thi service worker goi day ngay khi co tin (khong cho het chu ky) - xem public/sw.js.
 *
 * @param active dang o trong app va khong bi bao tri chan; false = chi cap nhat con so, khong hien thong bao
 * @param onIncoming nhan dong hop thu cua cuoc chat co tin moi (da bo cuoc chat dang xem va cuoc chat tat thong bao)
 */
export function useDmUnread(token, active, onIncoming) {
  const [count, setCount] = useState(0)
  const session = useRef(null) // { token, asked, applied, count, mark, quiet } - phan hoi cua tai khoan truoc bi bo
  const latest = useRef({})
  latest.current = { active, onIncoming }

  const load = useCallback(async () => {
    const s = session.current
    if (!token || s?.token !== token) return
    const n = ++s.asked
    const opts = { headers: authHeaders(token), cache: 'no-store' }
    try {
      const res = await fetch(`${API_BASE}/messages/unread`, opts)
      if (!res.ok) return // giu so dang hien, loi tam thoi khong phai la "het tin"
      const next = (await res.json())?.count ?? 0
      if (session.current !== s || n < s.applied) return
      s.applied = n
      const before = s.count
      s.count = next
      setCount(next)
      const quiet = s.quiet
      s.quiet = false
      if (before === null || next <= before) return

      const inbox = await fetch(`${API_BASE}/messages`, opts)
      if (!inbox.ok) return
      const rows = await inbox.json()
      if (session.current !== s || !Array.isArray(rows)) return
      window.dispatchEvent(new CustomEvent(DM_LIST_EVENT, { detail: rows }))
      const at = (c) => Date.parse(c.lastAt) || 0
      const unread = rows.filter((c) => c.unread > 0).sort((a, b) => at(b) - at(a))
      // Lan dau chua co moc: chi chac chan dong moi nhat la tin moi, cac dong khac co the chua doc tu truoc
      const fresh = s.mark === null ? unread.slice(0, 1) : unread.filter((c) => at(c) > s.mark)
      s.mark = Math.max(s.mark ?? 0, ...rows.map(at))
      if (quiet || !latest.current.active || dmViewing.current === 'list') return
      fresh.filter((c) => !c.muted && c.userId !== dmViewing.current).slice(0, MAX_TOASTS)
        .forEach((c) => latest.current.onIncoming?.(c))
    } catch {
      /* mat mang: lan hoi sau */
    }
  }, [token])

  useEffect(() => {
    session.current = { token, asked: 0, applied: 0, count: null, mark: null, quiet: false }
    setCount(0)
    if (!token) return undefined
    load()
    const tick = () => { if (!document.hidden) load() }
    const timer = setInterval(tick, REFRESH_MS)
    document.addEventListener('visibilitychange', tick)

    // Service worker vua nhan day tin nhan. Tra loi cong = "app dang o truoc mat, de app tu bao" -> khong hien them thong bao he thong
    let soon = null
    const onPush = (e) => {
      if (e.data?.type !== 'ft-dm') return
      const shownBySystem = !!e.data.shown
      if (shownBySystem) session.current.quiet = true
      else if (latest.current.active) e.ports[0]?.postMessage(true)
      else return
      if (document.hidden) return // hien lai tab thi tick() hoi
      clearTimeout(soon)
      soon = setTimeout(load, 500) // tin duoc day di ngay truoc khi giao dich luu tin ket thuc
    }
    navigator.serviceWorker?.addEventListener('message', onPush)
    return () => {
      session.current = null
      clearInterval(timer)
      clearTimeout(soon)
      document.removeEventListener('visibilitychange', tick)
      navigator.serviceWorker?.removeEventListener('message', onPush)
    }
  }, [token, load])

  return { count, refresh: load }
}
