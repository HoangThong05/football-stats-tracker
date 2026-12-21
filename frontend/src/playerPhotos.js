/*
 * Anh cau thu (Phase 7) - phan thuan JS, dung chung cho app va scripts/build-player-photos.mjs.
 *
 * Nguon: Wikimedia Commons qua Wikidata (anh giay phep tu do), TheSportsDB, UEFA, OneFootball, Bundesliga, EA SPORTS FC,
 * Premier League (dieu khoan dung anh cua 6 nguon sau CHUA xac minh - UI_BACKLOG P-07h). Viec tim anh + xac minh danh tinh lam OFFLINE bang
 * script (khop ngay sinh chinh xac + ten) -> ket qua la public/player-photos.json, khoa theo id cau thu
 * football-data.org. Luc render chi doc file do (1 request tinh, tai luoi khi man hinh co cau thu lan dau mo) -
 * KHONG goi API metadata nao cho tung cau thu.
 *
 * Dinh dang v2: players[id] = [maTen, nguon1, nguon2, ...] theo thu tu uu tien; nguon Wikimedia = [duongDan,
 * chiSoTacGia, chiSoGiayPhep], nguon TheSportsDB = "t:<idTSDB>:<thumb|cutout>/<file>", cac nguon khac = "<u|f|b|e|p>:<id>"
 * (xem PROVIDERS). Anh nguon truoc loi -> thu
 * nguon sau -> het thi chu cai. (v1 cu: [duongDan, tacGia, giayPhep, maTen] van doc duoc.)
 * maTen = bam cua ten da chuan hoa: id den tu nguon khac (vd doi hinh du phong API-Football) hoac ten khong con
 * khop -> khong hien anh (thay vi hien nham nguoi).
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
const TSDB_SRC = /^t:(\d+):((?:thumb|cutout)\/[a-z0-9]+\.(?:jpe?g|png))$/i
const TSDB_BASE = 'https://r2.thesportsdb.com/images/media/player/'
/* Nguon theo id: [mau, url anh (ban nhe), ten hien thi, trang nguon] */
const PROVIDERS = [
  [/^u:(\d+\/\d{4})\/(\d+)$/, (m) => `https://img.uefa.com/imgml/TP/players/${m[1]}/324x324/${m[2]}.jpg`, 'UEFA', () => 'https://www.uefa.com/'],
  [/^f:(\d+)$/, (m) => `https://images.onefootball.com/players/180/${m[1]}.jpg`, 'OneFootball', (m) => `https://onefootball.com/en/player/p-${m[1]}`],
  [/^e:(\d+)$/, (m) => `https://ratings-images-prod.pulse.ea.com/FC25/full/player-portraits/p${m[1]}.png?imwidth=120`, 'EA SPORTS FC', () => 'https://www.ea.com/games/ea-sports-fc/ratings'],
  [/^b:([0-9a-z]{6})\/([0-9a-z]{6})\/([0-9a-z]{6})$/, (m) => `https://assets.bundesliga.com/player/dfl-obj-${m[1]}-dfl-clu-${m[2]}-dfl-sea-${m[3]}.png?fit=160,160`, 'Bundesliga', () => 'https://www.bundesliga.com/en/bundesliga/player'],
  [/^p:(\d+)$/, (m) => `https://resources.premierleague.com/premierleague25/photos/players/110x140/${m[1]}.png`, 'Premier League', (m) => `https://www.premierleague.com/en/players/${m[1]}/x`],
]
const EMPTY = { v: 2, players: {}, authors: [], licences: [], bases: {}, size: 0 }

/** v1 -> v2 (de file cu van chay) */
function normalizeMap(j) {
  if (!j || !j.players || !j.bases) return EMPTY
  if (j.v === 2) return j
  if (j.v !== 1) return EMPTY
  const players = {}
  for (const [id, e] of Object.entries(j.players)) players[id] = [e[3], [e[0], e[1], e[2]]]
  return { ...j, v: 2, players }
}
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
        mapData = normalizeMap(j)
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

function wikimediaSource(map, [path, ai, li]) {
  if (typeof path !== 'string') return null
  const original = path.startsWith('o:')
  const p = original ? path.slice(2) : path
  const seg = p.split('/')
  const src = original
    ? `${map.bases.original}${p}`
    : `${map.bases.thumb}${seg.length === 3 ? `${p}/${map.size}px-${seg[2]}` : p}`
  if (!ALLOWED_PHOTO.test(src) || !seg[2]) return null
  const licence = map.licences[li] || ''
  return {
    kind: 'wikimedia',
    src,
    author: map.authors[ai] || '',
    licence,
    licenceUrl: licenceUrl(licence),
    fileUrl: `https://commons.wikimedia.org/wiki/File:${seg[2]}`,
  }
}

/** Nguon dang chuoi (TheSportsDB / PROVIDERS) -> { kind, src, provider, pageUrl }; khong dung mau -> null */
export function providerSource(s) {
  const t = TSDB_SRC.exec(s)
  if (t) return { kind: 'provider', src: `${TSDB_BASE}${t[2]}/tiny`, provider: 'TheSportsDB', pageUrl: `https://www.thesportsdb.com/player/${t[1]}` }
  for (const [re, src, provider, page] of PROVIDERS) {
    const m = re.exec(s)
    if (m) return { kind: 'provider', src: src(m), provider, pageUrl: page(m) }
  }
  return null
}

/**
 * Anh da xac minh cho cau thu (id football-data + ten dang hien thi) hoac null.
 * @returns {{ src, sources: Array<{ kind, src, ... }> } & firstSource | null} - nguon theo thu tu uu tien
 */
export function resolvePhoto(map, playerId, name) {
  const e = playerId != null ? map?.players?.[playerId] : null
  if (!e) return null
  const [key, ...raw] = e
  if (!key || key !== nameKey(name)) return null
  const sources = raw.map((s) => (typeof s === 'string' ? providerSource(s) : wikimediaSource(map, s))).filter(Boolean)
  if (sources.length === 0) return null
  return { ...sources[0], sources }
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
/* PhotoCredits theo doi so anh loi de ghi cong dung nguon dang hien (nguon dau loi -> nguon sau). */
const failedListeners = new Set()
export const getFailedCount = () => failed.size
export function subscribePhotoFailed(fn) {
  failedListeners.add(fn)
  return () => failedListeners.delete(fn)
}
export function markPhotoFailed(src) {
  failed.add(src)
  failedListeners.forEach((fn) => fn())
  try {
    sessionStorage.setItem(FAILED_KEY, JSON.stringify([...failed].slice(-200)))
  } catch {
    /* bo qua */
  }
}
