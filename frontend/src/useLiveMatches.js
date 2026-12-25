import { useEffect, useState } from 'react'
import { API_BASE } from './api'

/** Tran dang da: football-data.org dung 3 trang thai nay. */
export const LIVE_STATUSES = new Set(['LIVE', 'IN_PLAY', 'PAUSED'])

const REFRESH_MS = 120_000

/** Tu dau ngay hom nay den dau ngay mai, theo gio may nguoi dung. */
function dayRange() {
  const start = new Date()
  start.setHours(0, 0, 0, 0)
  const end = new Date(start)
  end.setDate(end.getDate() + 1)
  return { from: start.toISOString(), to: end.toISOString() }
}

/*
 * MOT nguon chung cho moi noi can "tran hom nay" (F-12, Phase 6).
 *
 * Truoc day moi component goi hook (thanh ty so + bang xep hang qua useLiveTeamIds) tu fetch
 * va tu dat interval rieng -> cung mot /matches/range bi goi 2 lan moi chu ky, va bang xep
 * hang mount lai (doi tab, doi giai) la goi them lan nua. Gio:
 * - cac subscriber dung chung du lieu, MOT request dang bay, MOT interval (van 120 giay,
 *   van bo qua khi tab an) - chi chay khi con it nhat mot subscriber;
 * - mount moi chi goi lai khi du lieu da cu hon REFRESH_MS (do moi giu nguyen <= 120 giay);
 * - chi phan hoi THANH CONG moi duoc tinh la "moi": loi / bi chan luc bao tri thi lan mount
 *   sau goi lai ngay (giu dung cach phuc hoi sau bao tri - F-33).
 */
const NONE = []
const store = { data: [], fetchedAt: 0, inflight: null, subs: new Set(), timer: null }

function loadShared() {
  if (store.inflight) return store.inflight
  const { from, to } = dayRange()
  store.inflight = fetch(`${API_BASE}/matches/range?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`)
    .then((res) => (res.ok ? res.json() : null))
    .then((data) => {
      if (Array.isArray(data)) {
        store.data = data
        store.fetchedAt = Date.now()
      } else {
        // Giong hanh vi cu (loi -> danh sach rong) nhung KHONG danh dau la moi
        store.data = []
        store.fetchedAt = 0
      }
    })
    // Chi la thong tin phu: hong thi im lang, khong bao loi lam phien nguoi dung
    .catch(() => {})
    .finally(() => {
      store.inflight = null
      store.subs.forEach((notify) => notify(store.data))
    })
  return store.inflight
}

/**
 * Cac tran cua ngay hom nay, lam moi moi 120 giay (dung chung giua cac component).
 *
 * Khong co endpoint "live" rieng - dung /api/matches/range giong trang Hom nay. Du lieu
 * doc tu DB (MatchSyncService dong bo ve) nen goi lai o day KHONG ton request cua
 * football-data.org: backend tra tu DB chu khong goi thang len API.
 *
 * enabled = false (anh chup so lieu o trang gioi thieu): khong goi backend, khong dat dong ho.
 */
export function useTodayMatches(enabled = true) {
  const [matches, setMatches] = useState(enabled ? store.data : NONE)

  useEffect(() => {
    if (!enabled) return undefined
    store.subs.add(setMatches)
    setMatches(store.data)
    if (Date.now() - store.fetchedAt >= REFRESH_MS) loadShared()
    if (!store.timer) {
      // Bo qua khi tab an -> khong goi DB suot ngay khi nguoi dung khong nhin (do compute Neon)
      store.timer = setInterval(() => { if (!document.hidden) loadShared() }, REFRESH_MS)
    }
    return () => {
      store.subs.delete(setMatches)
      if (store.subs.size === 0) {
        clearInterval(store.timer)
        store.timer = null
      }
    }
  }, [enabled])

  return matches
}

/**
 * Id cac doi DANG DA ngay luc nay.
 *
 * Dung de danh dau bang xep hang: football-data.org cong diem cho tran ngay khi bong
 * con lan, nen mot doi co the da nhay len 3 diem trong luc tran chua ket thuc. Khong
 * noi ro thi nguoi xem tuong bang bi sai.
 */
export function useLiveTeamIds(enabled = true) {
  const matches = useTodayMatches(enabled)

  const ids = new Set()
  for (const m of matches) {
    if (LIVE_STATUSES.has(m.status)) {
      ids.add(m.homeTeamId)
      ids.add(m.awayTeamId)
    }
  }
  return ids
}
