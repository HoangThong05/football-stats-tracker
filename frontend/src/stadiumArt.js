/*
 * Anh "Stadium Elite" (Phase 8). Nguon, giay phep, chinh sua: imageCredits.js (hien trong hop thoai Gioi thieu)
 * va public/images/stadium-elite/CREDITS.md.
 *
 * Anh giai (2026-12-31): moi giai MOT anh minh hoa tao bang AI do owner duyet, chi cat + dat khung; ban desktop noi
 * san sang phai bang chinh anh do, cau thu khong bi ve lai. Mot lop duc = phan tu LCP. Desktop 1920x440, di dong 1620x540 (bo cuc rieng, mat o cot phai).
 * STADIUM: anh san ban dem cho nen trang (tinh, dung chung moi giai).
 * Khong ghi cong tren anh: ghi cong + ghi ro anh AI nam trong hop thoai Gioi thieu va trang /credits.
 * Tat ca la file tinh cua app (khong API). Chi tai anh cua giai dang chon.
 */
const BASE = '/images/stadium-elite'

/** Diem ngat chon ban anh nho - khop @media (max-width: 767.98px) trong CSS. */
export const ART_MOBILE_MEDIA = '(max-width: 767.98px)'

/*
 * Nen trang (2026-12-25): san Salt Lake ban dem, hai dai den pha tren mai o hai goc tren -> luon nam o le trai / phai
 * tren desktop. Desktop 2400 x 1081 (khung goc 2.22 : 1, phu theo chieu ngang, neo mep tren); di dong 768 x 1024 (cat
 * doc quanh dai den ben trai). Anh mo xem truoc (LQIP) cung khung nam ngay trong CSS (layout/background.css).
 */
export const STADIUM = {
  desktop: `${BASE}/stadium-floodlights-2400.webp`,
  mobile: `${BASE}/stadium-floodlights-768.webp`,
}

const FILES = { PL: 'pl', PD: 'pd', BL1: 'bl1', SA: 'sa', FL1: 'fl1', CL: 'cl' }

/*
 * Giu anh da tai trong bo nho cua trang: quay lai giai cu khong tai lai, ke ca khi may chu tinh chi cho
 * phep xac nhan lai (vite preview, mac dinh Vercel). Toi da 6 anh = 6 giai.
 */
const kept = new Map()
export function keepArt(url) {
  if (!url || kept.has(url) || typeof Image === 'undefined') return
  const img = new Image()
  img.src = url
  kept.set(url, img)
}

/** Be ngang file cup (cao 144 px = 4 x 36 px CSS) -> giu ty le goc, khong nhay bo cuc khi tai */
const TROPHY_WIDTHS = { PL: 72, PD: 132, BL1: 129, SA: 108, FL1: 65, CL: 90 }

/** Cup nho nen trong suot ngay sau ten giai (moi be ngang man hinh) hoac null. */
export function trophyFor(code) {
  const width = TROPHY_WIDTHS[code]
  return width ? { src: `${BASE}/${FILES[code]}-trophy.webp`, width, height: 144 } : null
}

/** Duong dan anh cua giai hoac null neu giai khong co anh. */
export function artFor(code) {
  const f = FILES[code]
  if (!f) return null
  return {
    desktop: `${BASE}/${f}-hero-1920.webp`,
    mobile: `${BASE}/${f}-hero-1620.webp`,
  }
}
