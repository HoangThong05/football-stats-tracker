/*
 * Anh cau thu (Phase 7) - phan thuan JS, dung chung cho app va scripts/build-player-photos.mjs.
 *
 * Nguon: Wikimedia Commons qua Wikidata (anh giay phep tu do). Viec tim anh + xac minh danh tinh lam OFFLINE bang
 * script (khop ngay sinh chinh xac + ten) -> ket qua la public/player-photos.json, khoa theo id cau thu
 * football-data.org. Luc render chi doc file do (1 request tinh, tai luoi khi man hinh co cau thu lan dau mo) -
 * KHONG goi API metadata nao cho tung cau thu.
 *
 * Moi muc: [duongDanAnh, chiSoTacGia, chiSoGiayPhep, maTen]. maTen = bam cua ten da chuan hoa: id den tu nguon
 * khac (vd doi hinh du phong API-Football) hoac ten khong con khop -> khong hien anh (thay vi hien nham nguoi).
 */

const SPECIAL = { ø: 'o', ß: 'ss', æ: 'ae', œ: 'oe', ł: 'l', đ: 'd', ð: 'd', ı: 'i', þ: 'th', ħ: 'h' }

/** Ten -> chu thuong, bo dau, bo ky tu dac biet (de so khop ten giua cac nguon). */
export function normName(s) {
  return String(s || '')
    .toLowerCase()
    .replace(/[øßæœłđðıþħ]/g, (c) => SPECIAL[c])
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[-‐‑'’`.]/g, ' ')
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/** Bam FNV-1a cua ten da chuan hoa, lay 20 bit cao (<= 4 ky tu base36) - chi de doi chieu, khong phai khoa. */
export function nameKey(name) {
  let h = 0x811c9dc5
  const s = normName(name)
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return (h >>> 12).toString(36)
}

const ALLOWED_PHOTO = /^https:\/\/(thumb|upload)\.wikimedia\.org\/wikipedia\/commons\//
const EMPTY = { v: 1, players: {}, authors: [], licences: [], bases: {}, size: 0 }
let mapData = null
let mapPromise = null

export const getLoadedPhotoMap = () => mapData

/** Tai mapping 1 lan cho ca phien (loi mang -> coi nhu rong, khong thu lai lien tuc). */
export function loadPhotoMap() {
  if (!mapPromise) {
    mapPromise = fetch('/player-photos.json')
      .then((res) => (res.ok ? res.json() : null))
      .catch(() => null)
      .then((j) => {
        mapData = j && j.v === 1 && j.players && j.bases ? j : EMPTY
        return mapData
      })
  }
  return mapPromise
}

function licenceUrl(licence) {
  if (/^CC0$/i.test(licence)) return 'https://creativecommons.org/publicdomain/zero/1.0/'
  const m = /^CC BY(-SA)? ([\d.]+)(?: ([a-z]{2}))?$/i.exec(licence || '')
  if (!m) return null
  return `https://creativecommons.org/licenses/${m[1] ? 'by-sa' : 'by'}/${m[2]}/${m[3] ? `${m[3].toLowerCase()}/` : ''}`
}

/**
 * Anh da xac minh cho cau thu (id football-data + ten dang hien thi) hoac null.
 * @returns {{ src, author, licence, licenceUrl, fileUrl } | null}
 */
export function resolvePhoto(map, playerId, name) {
  const e = playerId != null ? map?.players?.[playerId] : null
  if (!e) return null
  const [path, ai, li, key] = e
  if (!key || key !== nameKey(name)) return null
  const original = path.startsWith('o:')
  const p = original ? path.slice(2) : path
  const seg = p.split('/')
  const src = original
    ? `${map.bases.original}${p}`
    : `${map.bases.thumb}${seg.length === 3 ? `${p}/${map.size}px-${seg[2]}` : p}`
  if (!ALLOWED_PHOTO.test(src) || !seg[2]) return null
  const licence = map.licences[li] || ''
  return {
    src,
    author: map.authors[ai] || '',
    licence,
    licenceUrl: licenceUrl(licence),
    fileUrl: `https://commons.wikimedia.org/wiki/File:${seg[2]}`,
  }
}

/* Anh da loi trong phien nay -> khong tai lai (khong vong lap thu lai). */
const FAILED_KEY = 'ft_photo_failed'
const failed = new Set()
try {
  for (const s of JSON.parse(sessionStorage.getItem(FAILED_KEY) || '[]')) failed.add(s)
} catch {
  /* khong co sessionStorage (Node / che do rieng tu) */
}
export const isPhotoFailed = (src) => failed.has(src)
export function markPhotoFailed(src) {
  failed.add(src)
  try {
    sessionStorage.setItem(FAILED_KEY, JSON.stringify([...failed].slice(-200)))
  } catch {
    /* bo qua */
  }
}
