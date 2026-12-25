/*
 * Anh "Stadium Elite" (Phase 8). Nguon, giay phep, chinh sua: imageCredits.js (hien trong hop thoai Gioi thieu)
 * va public/images/stadium-elite/CREDITS.md.
 *
 * Ban "dien anh" (owner 2026-12-23): moi giai la MOT bo cuc ghep san, tach hai lop CUNG khung hinh (cung kich thuoc
 * -> cat cover trung khop tung diem anh):
 *   - scene: anh sang san, chum den, manh mau giai (anh duc, hien ngay - la phan tu LCP, khong hoa dan)
 *   - cast:  cau thu da tach nen + chinh mau + vien sang + bong (WebP trong suot) - lop duy nhat "buoc vao"
 * STADIUM: anh san ban dem cho nen trang (tinh, dung chung moi giai).
 * Khong ghi cong tren anh: ghi cong day du nam trong hop thoai Gioi thieu (CC BY / CC BY-SA cho phep ghi cong
 * "theo cach hop ly voi phuong tien" - trang ghi cong rieng).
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
 * phep xac nhan lai (vite preview, mac dinh Vercel). Toi da 12 anh = 6 giai x 2 lop.
 */
const kept = new Map()
export function keepArt(url) {
  if (!url || kept.has(url) || typeof Image === 'undefined') return
  const img = new Image()
  img.src = url
  kept.set(url, img)
}

/** Duong dan hai lop anh cua giai (desktop 1760x440, di dong 1080x360) hoac null neu giai khong co anh. */
export function artFor(code) {
  const f = FILES[code]
  if (!f) return null
  return {
    scene: { desktop: `${BASE}/${f}-scene-1760.webp`, mobile: `${BASE}/${f}-scene-1080.webp` },
    cast: { desktop: `${BASE}/${f}-cast-1760.webp`, mobile: `${BASE}/${f}-cast-1080.webp` },
  }
}
