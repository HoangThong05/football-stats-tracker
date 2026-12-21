#!/usr/bin/env node
/*
 * Phase 7 - Player photo map generator (run manually, NOT part of the app bundle or build).
 *
 * SAFE BY DEFAULT: every run keeps ALL verified entries already in public/player-photos.json and resolves only the
 * players without a photo. A player missing from the current squads (transfer out, partial provider answer) is kept too.
 *
 *   FOOTBALL_DATA_API_KEY=... node scripts/build-player-photos.mjs --refresh-squads   # new squads (12 requests) + resolve
 *   node scripts/build-player-photos.mjs                    # squads from the cache folder (fetched when absent)
 *   node scripts/build-player-photos.mjs --cache-only       # offline: rebuild from the cache, no request at all
 *   options: --wikimedia-cache-only   no new Wikidata/Wikipedia/Commons request
 *            --tsdb-bulk [--tsdb-bulk-minutes N], --tsdb-minutes N   TheSportsDB squad lists / player search
 *            --cache-dir <dir> (alias --input-dir)   default: PLAYER_PHOTO_CACHE or <repo>/../player-photo-cache
 *            --providers [--provider-minutes N]   UEFA, OneFootball, Bundesliga, EA SPORTS FC, Premier League (player-photo-providers.mjs):
 *                        players without a photo + alternative sources; answers already cached are always used
 *            --refresh-providers   download the provider lists again (new season / transfer window)
 *            --onefootball-alternates   also read the OneFootball page of players who already have a photo
 *            --fetch-pixels   download the pictures not measured yet; then: python scripts/measure-player-photos.py <cache>
 *                        and run this script again with --cache-only: the clearest portrait of each player goes first
 *            --report <file>, --out <file>
 *            --prune     drop entries of players who are in none of the current squads
 *            --rebuild   DESTRUCTIVE: ignore the existing map and regenerate everything (old map is backed up in the
 *                        cache folder first). Never needed for a normal season / transfer-window update.
 *            --allow-loss   let a run write a map that has fewer players than the current one
 * The cache folder lives OUTSIDE the repository (never commit it); every answer is saved at once, so an interrupted run
 * resumes where it stopped. The map and the cache are written to a temporary file and renamed (never half-written).
 *
 * Source chain (identity first, coverage second):
 *   1. football-data.org (the app's own provider): every player of the six competitions with its stable
 *      football-data id, full name, date of birth and nationality (`/competitions/{code}/teams` includes squads,
 *      plus `/competitions/{code}/scorers`) - 12 requests, spaced for the 10 req/min free-tier limit.
 *   2. Wikidata (CC0 data, public SPARQL endpoint): association-football players (P106 = Q937857) born on the SAME
 *      day (P569). A candidate is accepted only when its label/alias/birth name matches the football-data name and it
 *      is the ONLY such candidate (see `matchPlayer`). Same/similar name alone is never enough: the exact date of birth
 *      is mandatory, ambiguous results are dropped.
 *   3. Wikimedia Commons (freely licensed files) for the matched (= identity-verified) item, in this order:
 *      a. the item's image (P18);
 *      b. no P18: the free lead image (`page_image_free`) of the item's OWN Wikipedia articles, any language;
 *      c. top scorers still without one: Commons files whose structured data depicts this item and nobody else.
 *      For b/c the file must also be named after the player and not look like a group/team picture, and one file may
 *      not be used for two different people. The Commons API returns the thumbnail URL and the author/licence used
 *      for attribution. Only free licences (CC0 / CC BY / CC BY-SA / public domain) are kept.
 *   4. TheSportsDB (free key), then the providers of player-photo-providers.mjs, with the same identity rule. Usage terms
 *      of these portraits are not verified (UI_BACKLOG P-07h); they are credited with a link to the provider.
 *   5. The output is validated (URL shape, author/licence present, no secret-like strings, no lost player) before it is
 *      written.
 *
 * Output (v2): public/player-photos.json  { v, generated, size, players: { [footballDataId]: [nameKey, source1, source2, ...] },
 *         authors: [...], licences: [...] }; source = [thumbPath, authorIdx, licenceIdx] (Wikimedia), "t:..." (TheSportsDB),
 *         "u:" UEFA, "f:" OneFootball, "b:" Bundesliga, "e:" EA SPORTS FC, "p:" Premier League. Hotlinked: no images stored here.
 * Keys are football-data player ids -> a transfer keeps the photo; a new player needs one re-run (each season/window).
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { nameKey, normName, resolvePhoto } from '../src/playerPhotos.js'
import { fetchPixels, providerUrl, qualityOrder, resolveProviders } from './player-photo-providers.mjs'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const COMPETITIONS = ['PL', 'PD', 'BL1', 'SA', 'FL1', 'CL']
const THUMB = 120 // px - shown at 34-72 CSS px; one cached file per player across screens
const UA = 'FootballStatsTracker-PhotoMap/1.0 (personal non-commercial project)'
// thumbnails exactly as the Commons API returns them (host thumb.* since 2026, upload.* before), tracking query dropped
// files narrower than THUMB come back unscaled (original URL) -> stored with an 'o:' prefix
const THUMB_RE = /^https:\/\/(thumb|upload)\.wikimedia\.org\/wikipedia\/commons\/(thumb\/)?([^?#]+)/
const BASES = { thumb: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/', original: 'https://upload.wikimedia.org/wikipedia/commons/' }
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const arg = (k) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null }
const flag = (k) => process.argv.includes(k)
const APP_MAP = path.join(HERE, '../public/player-photos.json')
const OUT = path.resolve(arg('--out') || APP_MAP)
const BASE = fs.existsSync(OUT) ? OUT : APP_MAP // the map whose verified entries are preserved (a new --out file starts from the app's map)
// persistent cache outside the repository (HERE = <repo>/frontend/scripts)
const inputDir = path.resolve(arg('--cache-dir') || arg('--input-dir') || process.env.PLAYER_PHOTO_CACHE || path.join(HERE, '../../../player-photo-cache'))
fs.mkdirSync(inputDir, { recursive: true })
/** write to a temporary file in the same folder, then rename: an interrupted run never leaves a truncated file */
function writeAtomic(file, text) {
  const tmp = `${file}.${process.pid}.tmp`
  fs.writeFileSync(tmp, text)
  for (let attempt = 0; ; attempt++) {
    try { fs.renameSync(tmp, file); return } catch (e) {
      // Windows: an antivirus / indexer may hold the target for a moment
      if (attempt >= 20 || !['EPERM', 'EBUSY', 'EACCES'].includes(e.code)) throw e
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 100)
    }
  }
}
const reportFile = arg('--report')
const rebuild = flag('--rebuild')
if (rebuild && flag('--incremental')) { console.error('--rebuild and --incremental are contradictory'); process.exit(1) }
const incremental = !rebuild // default; the old --incremental flag is still accepted
const prune = flag('--prune')
const refreshSquads = flag('--refresh-squads')
// --cache-only: no NEW discovery requests (Wikipedia / Commons depicts); finish from cached discovery results
const cacheOnly = process.argv.includes('--cache-only')
// --wikimedia-cache-only: Wikimedia/Wikidata/Wikipedia stages from cache only (no re-scan); other providers still run
const wmCacheOnly = cacheOnly || process.argv.includes('--wikimedia-cache-only')
const cacheFile = path.join(inputDir, 'resolve-cache.json')
const cache = fs.existsSync(cacheFile) ? JSON.parse(fs.readFileSync(cacheFile, 'utf8')) : { wd: {}, commons: {} }
cache.pi ??= {}
cache.dep ??= {}
cache.tsdb ??= {}
cache.tsdbImg ??= {}
cache.tsdbRaw ??= {}
cache.tsdbSquad ??= {}
const saveCache = () => writeAtomic(cacheFile, JSON.stringify(cache))

/* ---------- 1. football-data players ---------- */
async function fdGet(p) {
  const key = process.env.FOOTBALL_DATA_API_KEY
  if (!key) throw new Error('FOOTBALL_DATA_API_KEY is not set (needed when squads are not cached or with --refresh-squads)')
  const res = await fetch(`https://api.football-data.org/v4${p}`, { headers: { 'X-Auth-Token': key } })
  if (!res.ok) throw new Error(`football-data ${p} -> HTTP ${res.status}`)
  return res.json()
}
async function loadCompetition(code, first) {
  const tf = path.join(inputDir, `fd-${code}.json`)
  const sf = path.join(inputDir, `sc-${code}.json`)
  if (cacheOnly || (!refreshSquads && fs.existsSync(tf) && fs.existsSync(sf))) {
    return { teams: JSON.parse(fs.readFileSync(tf, 'utf8')), scorers: JSON.parse(fs.readFileSync(sf, 'utf8')) }
  }
  if (!first) await wait(7000)
  const teams = await fdGet(`/competitions/${code}/teams`)
  await wait(7000)
  const scorers = await fdGet(`/competitions/${code}/scorers`)
  writeAtomic(tf, JSON.stringify(teams)); writeAtomic(sf, JSON.stringify(scorers))
  return { teams, scorers }
}

/* ---------- name helpers (shared with the app: same normalisation for the name check at render time) ---------- */
const tokens = (s) => normName(s).split(' ').filter(Boolean)

// football-data uses FIFA-style country names; Wikidata citizenship labels differ for a few
const NAT_ALIAS = {
  england: 'united kingdom', scotland: 'united kingdom', wales: 'united kingdom', 'northern ireland': 'united kingdom',
  'korea republic': 'south korea', 'cote d ivoire': 'ivory coast', usa: 'united states', 'united states': 'united states',
  'congo dr': 'democratic republic of the congo', turkiye: 'turkey', czechia: 'czech republic',
  'cape verde islands': 'cape verde', 'bosnia herzegovina': 'bosnia and herzegovina', 'ir iran': 'iran',
  'china pr': 'people s republic of china', 'republic of ireland': 'ireland', curacao: 'curacao',
  'dr congo': 'democratic republic of the congo', gambia: 'the gambia', 'korea south': 'south korea',
}
// other spellings of the SAME country used by the portrait providers
const NAT_SPELLING = { czechia: 'czech republic', 'cote d ivoire': 'ivory coast', holland: 'netherlands', 'congo kinshasa': 'dr congo', 'rep of guinea': 'guinea' }
function natCompatible(fdNat, cits) {
  if (!fdNat || cits.length === 0) return false
  const n = normName(fdNat)
  const want = new Set([n, NAT_ALIAS[n]].filter(Boolean))
  return cits.some((c) => {
    const cn = normName(c).replace(/^kingdom of (the )?/, '')
    return want.has(cn) || want.has(NAT_SPELLING[cn]) || (want.has('ireland') && cn === 'republic of ireland')
  })
}

function lev(a, b) {
  const d = Array.from({ length: b.length + 1 }, (_, j) => j)
  for (let i = 1; i <= a.length; i++) {
    let prev = d[0]
    d[0] = i
    for (let j = 1; j <= b.length; j++) {
      const tmp = d[j]
      d[j] = Math.min(d[j] + 1, d[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1))
      prev = tmp
    }
  }
  return d[b.length]
}
// spelling/transliteration variants of ONE token (Vitalii/Vitalij, Christian/Cristian, Briaden/Braiden)
const closeTok = (a, b) => a === b || (Math.min(a.length, b.length) >= 4 && lev(a, b) <= (Math.max(a.length, b.length) >= 7 ? 2 : 1))

/*
 * Identity rule (all candidates already share the player's exact date of birth and are footballers, not female):
 *  - EXACT : normalized football-data name == a normalized label/alias/birth name of the candidate (also with spaces
 *            removed: M'Baye == Mbaye).
 *  - SUBSET: (>= 2 name tokens) every football-data token appears in one candidate name, AND nationality compatible.
 *  - FUZZY : every football-data token is a close spelling of a token of one candidate name and the surname differs by
 *            at most one letter (or a >= 5-letter mononym appears verbatim, e.g. "Moscardo" in "Gabriel Moscardo"),
 *            AND nationality compatible.
 *  Accept only if exactly ONE candidate matches at the best level reached; otherwise ambiguous -> no photo.
 */
export function matchPlayer(player, candidates) {
  const fdNames = [player.name, [player.firstName, player.lastName].filter(Boolean).join(' ')].filter((x) => x && x.trim())
  const fdNorm = new Set(fdNames.map(normName))
  const fdCompact = new Set(fdNames.map((n) => normName(n).replace(/ /g, '')))
  const fdTok = fdNames.map(tokens).filter((t) => t.length >= 2)
  const fdAllTok = fdNames.map(tokens).filter((t) => t.length >= 1)
  const exact = []
  const subset = []
  const fuzzy = []
  for (const c of candidates) {
    const names = c.names.map(normName)
    if (names.some((n) => fdNorm.has(n) || fdCompact.has(n.replace(/ /g, '')))) { exact.push(c); continue }
    if (!natCompatible(player.nationality, c.cits)) continue
    const nameToks = names.map((n) => new Set(n.split(' ')))
    if (fdTok.some((ft) => nameToks.some((nt) => ft.every((t) => nt.has(t))))) { subset.push(c); continue }
    const fz = fdAllTok.some((ft) => names.some((n) => {
      const nt = n.split(' ')
      if (ft.length === 1) return ft[0].length >= 5 && nt.includes(ft[0])
      const last = ft[ft.length - 1]
      if (!nt.some((u) => u === last || (last.length >= 5 && lev(u, last) <= 1))) return false
      return ft.every((t) => nt.some((u) => closeTok(t, u)))
    }))
    if (fz) fuzzy.push(c)
  }
  if (exact.length === 1) return { item: exact[0], level: 'exact' }
  if (exact.length > 1) {
    // Wikidata duplicates of ONE person (same exact name + same date of birth, e.g. an item re-imported from a
    // database): accepted only when they do not disagree on the photo (at most one distinct image)
    const imgs = new Set(exact.map((c) => c.image).filter(Boolean))
    if (imgs.size <= 1) return { item: exact.find((c) => c.image) || exact[0], level: 'exact-duplicate-item' }
    return { ambiguous: exact.length }
  }
  if (subset.length === 1) return { item: subset[0], level: 'subset' }
  if (subset.length > 1) return { ambiguous: subset.length }
  if (fuzzy.length === 1) return { item: fuzzy[0], level: 'fuzzy' }
  if (fuzzy.length > 1) return { ambiguous: fuzzy.length }
  return null
}

/* ---------- 2. Wikidata ---------- */
async function sparql(query) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const res = await fetch('https://query.wikidata.org/sparql', {
      method: 'POST',
      headers: { 'User-Agent': UA, Accept: 'application/sparql-results+json', 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ query }),
      signal: AbortSignal.timeout(90000),
    })
    if (res.ok) return (await res.json()).results.bindings
    if (res.status === 429 || res.status >= 500) { await wait(5000 * (attempt + 1)); continue }
    throw new Error(`WDQS HTTP ${res.status}`)
  }
  throw new Error('WDQS unavailable')
}
const LANGS = ['en', 'mul', 'es', 'pt', 'de', 'it', 'fr', 'nl', 'ca', 'pl', 'tr', 'hr', 'da', 'sv', 'nb', 'cs', 'sk', 'sl', 'ro', 'hu', 'sq', 'eu', 'gl']
async function wikidataByDob(dobs) {
  const values = dobs.map((d) => `"${d}T00:00:00Z"^^xsd:dateTime`).join(' ')
  const q = `SELECT ?p ?dob ?gender (SAMPLE(?img) AS ?image) (GROUP_CONCAT(DISTINCT ?n; separator="|") AS ?names) (GROUP_CONCAT(DISTINCT ?cit; separator="|") AS ?cits) WHERE {
  VALUES ?dob { ${values} }
  ?p wdt:P569 ?dob ; wdt:P106 wd:Q937857 .
  OPTIONAL { ?p wdt:P18 ?img }
  OPTIONAL { ?p wdt:P21 ?gender }
  OPTIONAL { ?p wdt:P27 ?c . ?c rdfs:label ?cit FILTER(LANG(?cit) = "en") }
  { ?p rdfs:label ?n } UNION { ?p skos:altLabel ?n } UNION { ?p wdt:P1477 ?n } UNION { ?p wdt:P1559 ?n }
  FILTER(LANG(?n) IN (${LANGS.map((l) => `"${l}"`).join(',')}) || LANG(?n) = "")
} GROUP BY ?p ?dob ?gender`
  const rows = await sparql(q)
  return rows
    .filter((r) => r.gender?.value !== 'http://www.wikidata.org/entity/Q6581072')
    .map((r) => ({
      q: r.p.value.split('/').pop(),
      dob: r.dob.value.slice(0, 10),
      image: r.image ? decodeURIComponent(r.image.value.split('/Special:FilePath/')[1] || '') : null,
      names: (r.names?.value || '').split('|').filter(Boolean),
      cits: (r.cits?.value || '').split('|').filter(Boolean),
    }))
}

/* ---------- 3. Commons ---------- */
const FREE = /^(cc0|cc[ -]by(-sa)?([ -][\d.]+)?( [a-z-]+)?|public domain|pd\b.*|attribution)$/i
const stripHtml = (s) => String(s || '').replace(/<[^>]*>/g, '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#039;/g, "'").replace(/\s+/g, ' ').trim()
async function commonsInfo(files) {
  const params = new URLSearchParams({
    action: 'query', format: 'json', formatversion: '2', prop: 'imageinfo', iiprop: 'url|extmetadata|mime',
    iiurlwidth: String(THUMB), iiextmetadatafilter: 'Artist|LicenseShortName|NonFree', titles: files.map((f) => `File:${f}`).join('|'),
  })
  let res
  for (let attempt = 0; attempt < 5; attempt++) {
    res = await fetch(`https://commons.wikimedia.org/w/api.php?${params}`, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(60000) })
    if (res.status !== 429 && res.status < 500) break
    await wait(1000 * Math.max(Number(res.headers.get('retry-after')) || 0, 10 * (attempt + 1)))
  }
  if (!res.ok) throw new Error(`Commons HTTP ${res.status}`)
  const out = {}
  const j = await res.json()
  const norm = Object.fromEntries((j.query.normalized || []).map((n) => [n.to, n.from]))
  for (const pg of j.query.pages || []) {
    const ii = pg.imageinfo?.[0]
    if (!ii) continue
    const from = (norm[pg.title] || pg.title).replace(/^File:/, '')
    const md = ii.extmetadata || {}
    out[from] = { thumb: ii.thumburl, mime: ii.mime, artist: stripHtml(md.Artist?.value).slice(0, 90) || 'Unknown author', licence: stripHtml(md.LicenseShortName?.value), nonFree: !!md.NonFree?.value }
  }
  return out
}

/* ---------- 4. extra discovery for VERIFIED Wikidata items that have no P18 (identity already established) ---------- */
async function politeGet(url) {
  for (let attempt = 0; attempt < 5; attempt++) {
    const res = await fetch(url, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(60000) })
    if (res.ok) return res.json()
    if (res.status !== 429 && res.status < 500) throw new Error(`HTTP ${res.status} ${new URL(url).host}`)
    await wait(1000 * Math.max(Number(res.headers.get('retry-after')) || 0, 10 * (attempt + 1)))
  }
  throw new Error(`unavailable ${new URL(url).host}`)
}
// larger Wikipedias first: their infobox photo wins when several language editions have one
const WIKI_ORDER = ['en', 'de', 'es', 'it', 'fr', 'pt', 'nl', 'pl', 'tr', 'ca', 'sv', 'da', 'no', 'cs', 'ro', 'hu', 'hr', 'sr', 'sh', 'sl', 'sk', 'fi', 'el', 'ru', 'uk', 'ar', 'fa', 'ja', 'ko', 'zh', 'he', 'id', 'eu', 'gl', 'sq', 'bs', 'mk', 'bg', 'lt', 'lv', 'et', 'az', 'ka', 'hy', 'is', 'ga', 'cy', 'af', 'arz', 'ms', 'vi']
const wikiRank = (host) => { const k = WIKI_ORDER.indexOf(host.split('.')[0]); return k < 0 ? 999 : k }

/** Wikipedia articles (sitelinks) of the given items -> q -> [{ host, title }] */
async function sitelinks(qs) {
  const out = new Map()
  for (let i = 0; i < qs.length; i += 250) {
    const chunk = qs.slice(i, i + 250)
    const key = `sl:${chunk.join(',')}`
    if (!cache.wd[key] && wmCacheOnly) continue
    if (!cache.wd[key]) {
      const rows = await sparql(`SELECT ?p ?a WHERE { VALUES ?p { ${chunk.map((q) => `wd:${q}`).join(' ')} } ?a schema:about ?p ; schema:isPartOf ?w . FILTER(CONTAINS(STR(?w), ".wikipedia.org")) }`)
      cache.wd[key] = rows.map((b) => [b.p.value.split('/').pop(), b.a.value]); saveCache(); await wait(1000)
    }
    for (const [q, url] of cache.wd[key]) {
      const u = new URL(url)
      if (!out.has(q)) out.set(q, [])
      out.get(q).push({ host: u.host, title: decodeURIComponent(u.pathname.replace(/^\/wiki\//, '')).replace(/_/g, ' ') })
    }
  }
  return out
}

/** Free lead image (PageImages `page_image_free`: only freely licensed files are eligible) of each article. */
async function leadImages(host, titles) {
  const need = wmCacheOnly ? [] : titles.filter((t) => !(`${host}|${t}` in cache.pi))
  for (let i = 0; i < need.length; i += 50) {
    const chunk = need.slice(i, i + 50)
    const j = await politeGet(`https://${host}/w/api.php?${new URLSearchParams({ action: 'query', format: 'json', formatversion: '2', prop: 'pageprops', ppprop: 'page_image_free', redirects: '1', titles: chunk.join('|') })}`)
    const nrm = Object.fromEntries((j.query?.normalized || []).map((n) => [n.from, n.to]))
    const red = Object.fromEntries((j.query?.redirects || []).map((n) => [n.from, n.to]))
    const img = Object.fromEntries((j.query?.pages || []).map((pg) => [pg.title, pg.pageprops?.page_image_free || null]))
    for (const t of chunk) { const n = nrm[t] || t; cache.pi[`${host}|${t}`] = img[red[n] || n] ? img[red[n] || n].replace(/_/g, ' ') : null }
    saveCache(); await wait(300)
  }
  return Object.fromEntries(titles.map((t) => [t, cache.pi[`${host}|${t}`]]))
}

/** Commons files whose structured data says they depict this item and NOBODY else (single P180 value). */
async function depictsOnly(q) {
  if (q in cache.dep) return cache.dep[q]
  if (wmCacheOnly) return []
  const s = await politeGet(`https://commons.wikimedia.org/w/api.php?${new URLSearchParams({ action: 'query', format: 'json', formatversion: '2', list: 'search', srnamespace: '6', srlimit: '10', srsearch: `haswbstatement:P180=${q} filetype:bitmap` })}`)
  const hits = s.query?.search || []
  let files = []
  if (hits.length) {
    await wait(3000)
    const e = await politeGet(`https://commons.wikimedia.org/w/api.php?${new URLSearchParams({ action: 'wbgetentities', format: 'json', ids: hits.map((h) => `M${h.pageid}`).join('|') })}`)
    files = hits.filter((h) => {
      const vals = (e.entities?.[`M${h.pageid}`]?.statements?.P180 || []).map((st) => st.mainsnak?.datavalue?.value?.id)
      return vals.length === 1 && vals[0] === q
    }).map((h) => h.title.replace(/^File:/, ''))
  }
  cache.dep[q] = files; saveCache(); await wait(3000)
  return files
}

// a non-P18 file must also be NAMED after the player and must not be a group / team picture
const NAME_STOP = new Set(['junior', 'filho', 'neto', 'jr', 'dos', 'das', 'van', 'von', 'der', 'den', 'del', 'della', 'de', 'da', 'di', 'le', 'la', 'el', 'al', 'bin', 'ibn'])
const GROUP_WORDS = /\b(and|und|et|y|with|mit|con|avec|team|squad|mannschaft|equipo|plantilla|squadra|rosa|equipe|elftal|lineup|line up|players|spieler|jugadores|giocatori|joueurs|selecao|seleccion|teamfoto|mannschaftsfoto|group|grupo|gruppo|groupe)\b/
// Two own name tokens are required (given name + surname), so a relative with the same surname pictured in the
// article (e.g. a father) is not taken; a mononym player (one token, e.g. "Rodrygo") needs that token.
export function fileNamedAfter(file, names, fdName) {
  const t = new Set(normName(file.replace(/\.[a-z0-9]+$/i, '')).split(' '))
  if (GROUP_WORDS.test([...t].join(' '))) return false
  const own = new Set(names.flatMap((n) => normName(n).split(' ')).filter((x) => x.length >= 3 && !NAME_STOP.has(x)))
  const hits = [...own].filter((x) => t.has(x)).length
  const mononym = normName(fdName).split(' ').filter((x) => !NAME_STOP.has(x)).length === 1
  return hits >= (mononym ? 1 : 2)
}
const fileOfPath = (p) => decodeURIComponent(p.replace(/^o:/, '').split('/')[2] || '').replace(/_/g, ' ')

/* ---------- 5. TheSportsDB (official JSON API, public free key) for players still without a Wikimedia photo ---------- */
// Free key: player search only (team lists are capped at 10 players) and a low rate limit -> one request every
// TSDB_GAP ms, every response cached (resumable), images verified by download before they are counted.
const TSDB_API = 'https://www.thesportsdb.com/api/v1/json/123'
const TSDB_GAP = 5000
const TSDB_IMG = /^https:\/\/r2\.thesportsdb\.com\/images\/media\/player\/(thumb|cutout)\/([a-z0-9]+\.(?:jpe?g|png))$/i
export const TSDB_BASE = 'https://r2.thesportsdb.com/images/media/player/'
async function tsdbSearch(query) {
  if (query in cache.tsdb) return cache.tsdb[query]
  if (cacheOnly) return null
  for (let attempt = 0; attempt < 4; attempt++) {
    let res
    try { res = await fetch(`${TSDB_API}/searchplayers.php?p=${encodeURIComponent(query.replace(/ /g, '_'))}`, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(30000) }) } catch { await wait(15000); continue }
    const text = await res.text()
    if (res.ok && text.trimStart().startsWith('{')) {
      const players = (JSON.parse(text).player || []).filter((x) => x.strSport === 'Soccer' && x.strGender !== 'Female').map(mapTsdbPlayer)
      cache.tsdb[query] = players; saveCache(); await wait(TSDB_GAP)
      return players
    }
    await wait(60000 * (attempt + 1)) // 429 / HTML rate-limit page
  }
  return null
}
const mapTsdbPlayer = (x) => ({
  id: x.idPlayer, name: x.strPlayer, alt: x.strPlayerAlternate || null, dob: x.dateBorn, nat: x.strNationality, team: x.strTeam,
  img: [x.strThumb, x.strCutout].find((u) => TSDB_IMG.test(u || '')) || null,
})
/** cached GET on the TheSportsDB API (same pacing / 429 handling as the player search) */
async function tsdbGet(pathQuery) {
  if (pathQuery in cache.tsdbRaw) return cache.tsdbRaw[pathQuery]
  if (cacheOnly) return null
  for (let attempt = 0; attempt < 4; attempt++) {
    let res
    try { res = await fetch(`${TSDB_API}/${pathQuery}`, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(30000) }) } catch { await wait(15000); continue }
    const text = await res.text()
    if (res.ok && text.trimStart().startsWith('{')) { cache.tsdbRaw[pathQuery] = JSON.parse(text); saveCache(); await wait(TSDB_GAP); return cache.tsdbRaw[pathQuery] }
    await wait(60000 * (attempt + 1))
  }
  return null
}
const TSDB_LEAGUES = { PL: 'English Premier League', PD: 'Spanish La Liga', BL1: 'German Bundesliga', SA: 'Italian Serie A', FL1: 'French Ligue 1' }
const CLUB_STOP = new Set(['fc', 'cf', 'ac', 'as', 'sc', 'ss', 'us', 'afc', 'ssc', 'acf', 'club', 'de', 'calcio', 'football', 'futbol', 'sad', 'cd', 'rc', 'rcd', 'ud', 'sd', 'ca', 'vfb', 'vfl', 'tsg', 'sv', 'fk', 'sk', 'bk', 'if', 'ogc', 'osc', 'losc', '1899', '1846', '1909', '1907', '1901', '1913', '1905', '1904', '04', '05', '29', 'hotspur', 'and', 'albion', 'wanderers', 'olympique', 'stade', 'racing'])
const clubSig = (s) => normName(s).split(' ').filter((t) => t.length > 1 && !CLUB_STOP.has(t))
/** football-data club -> TheSportsDB team id (name tokens, unique); clubs with players lacking a photo first */
async function tsdbBulkFetch(fdTeams, missing, deadline) {
  const tsdbTeams = []
  for (const [code, league] of Object.entries(TSDB_LEAGUES)) {
    const j = await tsdbGet(`search_all_teams.php?l=${encodeURIComponent(league)}`)
    for (const t of j?.teams || []) tsdbTeams.push(t)
  }
  const want = [...fdTeams.entries()].map(([name, t]) => ({ name, ...t, missing: t.ids.filter((id) => missing.has(id)).length }))
    .filter((t) => t.missing > 0).sort((a, b) => b.missing - a.missing)
  const findIn = (list, name) => {
    const s = clubSig(name).join(' ')
    const hits = list.filter((t) => [t.strTeam, t.strTeamAlternate, t.strTeamShort].filter(Boolean).flatMap((x) => x.split(',')).some((x) => {
      const o = clubSig(x).join(' ')
      return o && s && (o === s || (o.length >= 4 && s.includes(o)) || (s.length >= 4 && o.includes(s)))
    }))
    return hits.length === 1 ? hits[0] : null
  }
  let n = 0
  for (const t of want) {
    if (Date.now() > deadline) { console.log('\nbulk: time limit reached'); break }
    let team = findIn(tsdbTeams, t.name)
    if (!team) {
      const s = await tsdbGet(`searchteams.php?t=${encodeURIComponent(t.name.replace(/ /g, '_'))}`)
      team = findIn((s?.teams || []).filter((x) => x.strSport === 'Soccer' && x.strGender !== 'Female'), t.name)
    }
    if (team) {
      const key = `team:${team.idTeam}`
      if (!(key in cache.tsdbSquad)) {
        const j = await tsdbGet(`lookup_all_players.php?id=${team.idTeam}`)
        if (j) { cache.tsdbSquad[key] = (j.player || []).filter((x) => x.strSport === 'Soccer' && x.strGender !== 'Female').map(mapTsdbPlayer); saveCache() }
      }
    }
    process.stdout.write(`\rthesportsdb bulk clubs ${++n}/${want.length}`)
  }
  console.log('')
}
/** stored as "t:<tsdbPlayerId>:<thumb|cutout>/<file>"; rendered as the 100 px "/tiny" variant */
export const tsdbSrc = (s) => { const m = /^t:(\d+):((?:thumb|cutout)\/[a-z0-9]+\.(?:jpe?g|png))$/i.exec(s); return m ? { id: m[1], url: `${TSDB_BASE}${m[2]}/tiny` } : null }

/* ---------- main ---------- */
async function main() {
  const players = new Map()
  const fdTeams = new Map() // club name -> { ids }
  const seasonInfo = {}
  for (const [i, code] of COMPETITIONS.entries()) {
    const { teams, scorers } = await loadCompetition(code, i === 0)
    seasonInfo[code] = teams.season?.startDate
    const add = (p, team, src) => {
      if (!p?.id) return
      const cur = players.get(p.id) || { id: p.id, name: p.name, firstName: p.firstName, lastName: p.lastName, dob: p.dateOfBirth, nationality: p.nationality, comps: new Set(), teams: new Set(), scorer: false }
      cur.firstName ||= p.firstName; cur.lastName ||= p.lastName; cur.dob ||= p.dateOfBirth; cur.nationality ||= p.nationality
      cur.comps.add(code); if (team) cur.teams.add(team)
      if (src === 'scorer') cur.scorer = true
      players.set(p.id, cur)
    }
    for (const t of teams.teams || []) {
      for (const p of t.squad || []) add(p, t.name, 'squad')
      const ft = fdTeams.get(t.name) || { ids: [] }
      fdTeams.set(t.name, { ids: [...new Set([...ft.ids, ...(t.squad || []).map((p) => p.id)])] })
    }
    for (const s of scorers.scorers || []) add(s.player, s.team?.name, 'scorer')
  }
  console.log(`players: ${players.size} unique`)

  // ---- incremental: keep previous verified entries of players still present under the same name ----
  const prev = incremental && fs.existsSync(BASE) ? JSON.parse(fs.readFileSync(BASE, 'utf8')) : null
  const kept = new Map()
  const renamed = []
  const carried = new Map() // verified entries of players who are in none of the current squads (kept unless --prune)
  if (prev && prev.v !== 1 && prev.v !== 2) throw new Error(`unknown map version ${prev.v}: nothing written`)
  if (prev?.v === 1 || prev?.v === 2) {
    for (const [id, e] of Object.entries(prev.players)) {
      const p = players.get(Number(id))
      const [key, srcs] = prev.v === 1 ? [e[3], [[e[0], e[1], e[2]]]] : [e[0], e.slice(1)]
      if (!p) { if (!prune) carried.set(Number(id), { key, srcs: srcs.map((x) => (Array.isArray(x) ? { path: x[0], artist: prev.authors[x[1]], licence: prev.licences[x[2]] } : x)) }); continue }
      if (key !== nameKey(p.name)) { renamed.push(p.name); continue } // the app would refuse it anyway: resolve again
      const w = srcs.find((x) => Array.isArray(x))
      kept.set(p.id, { path: w ? w[0] : null, artist: w ? prev.authors[w[1]] : null, licence: w ? prev.licences[w[2]] : null, srcs })
    }
  }
  if (rebuild) console.warn('WARNING --rebuild: the existing map is ignored, every photo is resolved again')
  else console.log(`safe mode: ${kept.size + carried.size} previous mappings kept (${carried.size} not in a current squad), ${players.size - kept.size} players to resolve${renamed.length ? `; renamed by football-data: ${renamed.join(', ')}` : ''}`)
  const todoPlayers = [...players.values()].filter((p) => !kept.has(p.id))

  const byDob = new Map()
  for (const p of todoPlayers) if (/^\d{4}-\d{2}-\d{2}$/.test(p.dob || '')) byDob.set(p.dob, [...(byDob.get(p.dob) || []), p])
  const dobs = [...byDob.keys()].sort()
  const cands = new Map()
  const wdByDob = new Map()
  for (const [k, v] of Object.entries(cache.wd)) if (!k.startsWith('sl:')) for (const c of v) if (!(wdByDob.get(c.dob) || []).some((x) => x.q === c.q)) wdByDob.set(c.dob, [...(wdByDob.get(c.dob) || []), c])
  for (let i = 0; i < dobs.length; i += 60) {
    const chunk = dobs.slice(i, i + 60)
    const key = chunk.join(',')
    if (!cache.wd[key] && wmCacheOnly) {
      // no network: rebuild the candidates of these dates from any cached Wikidata chunk
      for (const d of chunk) cands.set(d, wdByDob.get(d) || [])
      continue
    }
    if (!cache.wd[key]) { cache.wd[key] = await wikidataByDob(chunk); saveCache(); await wait(1000) }
    for (const c of cache.wd[key]) cands.set(c.dob, [...(cands.get(c.dob) || []), c])
    process.stdout.write(`\rwikidata ${Math.min(i + 60, dobs.length)}/${dobs.length} dates`)
  }
  console.log('')
  const itemNames = new Map() // q -> names (labels/aliases) for the file-name check
  for (const list of cands.values()) for (const c of list) itemNames.set(c.q, c.names)

  const result = new Map() // id -> { status, q, level, files: [{ file, via }] }
  for (const p of todoPlayers) {
    if (!p.dob) { result.set(p.id, { status: 'no-dob' }); continue }
    const m = matchPlayer(p, cands.get(p.dob) || [])
    if (!m) result.set(p.id, { status: 'no-match' })
    else if (m.ambiguous) result.set(p.id, { status: 'ambiguous' })
    else result.set(p.id, { status: 'identified', q: m.item.q, level: m.level, files: m.item.image ? [{ file: m.item.image, via: 'p18' }] : [] })
  }
  // the same Wikidata item must not be claimed by two football-data ids - unless football-data itself has duplicate
  // records of one person (same date of birth by construction, both exact name matches, same club)
  const byQ = new Map()
  for (const [id, r] of result) if (r.q) byQ.set(r.q, [...(byQ.get(r.q) || []), id])
  for (const ids of byQ.values()) {
    if (ids.length < 2) continue
    const ps = ids.map((id) => players.get(id))
    const sameClub = ps.every((p) => [...p.teams].some((t) => ps[0].teams.has(t)))
    const allExact = ids.every((id) => String(result.get(id).level).startsWith('exact'))
    if (!(sameClub && allExact)) for (const id of ids) result.set(id, { status: 'ambiguous' })
  }

  // identified without P18 -> free lead image of the item's own Wikipedia articles (all language editions)
  const noP18 = [...result.values()].filter((r) => r.status === 'identified' && !r.files.length)
  const links = await sitelinks([...new Set(noP18.map((r) => r.q))])
  const byHost = new Map()
  for (const l of [...links.values()].flat()) byHost.set(l.host, [...new Set([...(byHost.get(l.host) || []), l.title])])
  const lead = {}
  let hostN = 0
  for (const [host, titles] of [...byHost].sort((a, b) => wikiRank(a[0]) - wikiRank(b[0]))) {
    try { lead[host] = await leadImages(host, titles) } catch (e) { console.log(`\nskip ${host}: ${e.message}`) }
    process.stdout.write(`\rwikipedia lead images ${++hostN}/${byHost.size} wikis`)
  }
  console.log('')
  for (const r of noP18) {
    const ls = (links.get(r.q) || []).sort((a, b) => wikiRank(a.host) - wikiRank(b.host))
    r.files = [...new Set(ls.map((l) => lead[l.host]?.[l.title]).filter(Boolean))].map((file) => ({ file, via: 'wikipedia' }))
  }

  const info = {}
  const validate = async (files) => {
    const todo = wmCacheOnly ? [] : [...new Set(files)].filter((f) => !cache.commons[f])
    for (let i = 0; i < todo.length; i += 50) {
      const got = await commonsInfo(todo.slice(i, i + 50))
      for (const f of todo.slice(i, i + 50)) cache.commons[f] = got[f] || { missing: true }
      saveCache()
      process.stdout.write(`\rcommons ${Math.min(i + 50, todo.length)}/${todo.length} files`)
      await wait(2000)
    }
    for (const f of files) if (!cache.commons[f]?.missing) info[f] = cache.commons[f]
  }
  // not a photograph of the person (signature, mural, logo, drawing...) -> never used, whatever the source
  const NON_PHOTO = /\b(signature|signatur|firma|unterschrift|autograph|mural|logo|logos|footylogos|crest|escudo|wappen|cartoon|drawing|caricature|illustration|statue|sticker)\b/
  const usable = (f) => {
    const x = info[f]
    return x && THUMB_RE.test(x.thumb || '') && !x.nonFree && FREE.test(x.licence) && !/\bNC\b|\bND\b/i.test(x.licence) && /^image\/(jpeg|png|webp)$/.test(x.mime) && !NON_PHOTO.test(normName(f))
  }
  const choose = (id, r) => {
    const p = players.get(id)
    const names = [p.name, ...(itemNames.get(r.q) || [])]
    return r.files.find(({ file, via }) => usable(file) && (via === 'p18' || fileNamedAfter(file, names, p.name)))
  }
  await validate([...result.values()].flatMap((r) => (r.files || []).map((x) => x.file)))
  console.log('')

  // top scorers still without a photo: Commons files that depict ONLY this item (structured data)
  for (const [id, r] of result) {
    if (r.status !== 'identified' || choose(id, r) || !players.get(id).scorer) continue
    try { r.files.push(...(await depictsOnly(r.q)).map((file) => ({ file, via: 'commons-depicts' }))) } catch (e) { console.log(`depicts ${r.q}: ${e.message}`); break }
  }
  await validate([...result.values()].flatMap((r) => (r.files || []).map((x) => x.file)))

  const chosen = new Map() // id -> { file, via }
  for (const [id, r] of result) {
    if (r.status !== 'identified') continue
    const c = choose(id, r)
    if (c) chosen.set(id, c)
    else r.status = r.files.length ? 'no-usable-file' : 'no-image'
  }
  // one picture must not be used for two different people (group photo / mistaken association)
  const byFile = new Map()
  for (const [id, c] of chosen) byFile.set(c.file, [...(byFile.get(c.file) || []), id])
  for (const [id, k] of kept) { if (!k.path) continue; const f = fileOfPath(k.path); byFile.set(f, [...(byFile.get(f) || []), id]) }
  const dropped = {}
  for (const ids of byFile.values()) {
    if (ids.length < 2) continue
    const ps = ids.map((id) => players.get(id))
    const samePerson = ps.every((p) => p.dob === ps[0].dob && [...p.teams].some((t) => ps[0].teams.has(t)))
    if (samePerson) continue
    for (const id of ids) {
      if (chosen.delete(id)) result.get(id).status = 'shared-image'
      if (kept.delete(id)) dropped[id] = 'shared-image'
    }
  }
  // CC BY / BY-SA require the author's name: a file without one cannot be credited properly -> not used
  const noAuthor = (artist, licence) => /^cc[ -]by/i.test(licence || '') && /^(\s*unknown author\s*)+$/i.test(artist || '')
  for (const [id, k] of kept) if (k.path && noAuthor(k.artist, k.licence)) { kept.delete(id); dropped[id] = 'no-author' }
  for (const [id, c] of chosen) if (noAuthor(info[c.file].artist, info[c.file].licence)) { chosen.delete(id); result.get(id).status = 'no-author' }
  if (Object.keys(dropped).length) console.log(`previous entries dropped: ${JSON.stringify(dropped)}`)

  // ---- TheSportsDB for players with no verified Wikimedia photo ----
  // a) bulk (--tsdb-bulk): league team lists -> football-data clubs -> squad lists (<= 10 players per club on the
  //    free key), b) individual search (--tsdb-minutes, scorers first), c) LOCAL matching of every player without a
  //    photo against everything collected (both caches) - same identity rule as Wikimedia (exact DOB + name, unique).
  const tsdbChosen = new Map() // id -> "t:..."
  const tsdbMinutes = Number(arg('--tsdb-minutes') || 0)
  const tsdbBulk = process.argv.includes('--tsdb-bulk')
  {
    const todoT = [...players.values()].filter((p) => !kept.has(p.id) && !chosen.has(p.id) && /^\d{4}-\d{2}-\d{2}$/.test(p.dob || ''))
      .sort((a, b) => Number(b.scorer) - Number(a.scorer))
    if (tsdbBulk && !cacheOnly) await tsdbBulkFetch(fdTeams, new Set(todoT.map((p) => p.id)), Date.now() + Number(arg('--tsdb-bulk-minutes') || 40) * 60000)
    if (tsdbMinutes > 0 && !cacheOnly) {
      const deadline = Date.now() + tsdbMinutes * 60000
      let n = 0
      for (const p of todoT) {
        if (Date.now() > deadline) break
        if (p.name in cache.tsdb) continue
        const hits = await tsdbSearch(p.name)
        const last = normName(p.name).split(' ').pop()
        if (hits && !hits.length && p.scorer && last.length >= 4 && last !== normName(p.name)) await tsdbSearch(last)
        process.stdout.write(`\rthesportsdb search ${++n}`)
      }
      console.log('')
    }
    const pool = new Map() // dob -> unique TheSportsDB players
    for (const h of [...Object.values(cache.tsdb).flat(), ...Object.values(cache.tsdbSquad).flat()]) {
      if (!h?.dob) continue
      const list = pool.get(h.dob) || []
      if (!list.some((x) => x.id === h.id)) pool.set(h.dob, [...list, h])
    }
    for (const p of todoT) {
      const cands = (pool.get(p.dob) || []).map((h) => ({ q: h.id, names: [h.name, ...(h.alt || '').split(',')].map((x) => x.trim()).filter(Boolean), cits: [h.nat].filter(Boolean), image: h.img }))
      const m = matchPlayer(p, cands)
      const r = result.get(p.id) || {}
      if (!m || m.ambiguous || !m.item.image) { r.tsdb = m?.ambiguous ? 'ambiguous' : m ? 'no-image' : cands.length ? 'no-name-match' : 'not-found'; result.set(p.id, r); continue }
      const im = TSDB_IMG.exec(m.item.image)
      tsdbChosen.set(p.id, `t:${m.item.q}:${im[1]}/${im[2]}`)
      r.tsdb = `matched-${m.level}`; result.set(p.id, r)
    }
    // the image must really load, and one picture (e.g. a placeholder silhouette) must not serve two people
    const { createHash } = await import('node:crypto')
    const byHash = new Map()
    const ids = [...tsdbChosen.keys()]
    for (let i = 0; i < ids.length; i += 4) {
      await Promise.all(ids.slice(i, i + 4).map(async (id) => {
        const url = tsdbSrc(tsdbChosen.get(id)).url
        const key = `img:${url}`
        if (!cache.tsdbImg[key] && !cacheOnly) {
          try {
            const res = await fetch(url, { headers: { 'User-Agent': UA }, signal: AbortSignal.timeout(20000) })
            const buf = Buffer.from(await res.arrayBuffer())
            cache.tsdbImg[key] = res.ok && /^image\//.test(res.headers.get('content-type') || '') && buf.length > 1500 ? createHash('sha1').update(buf).digest('hex') : 'bad'
          } catch { /* network problem: not cached, tried again on the next run */ }
        }
        const h = cache.tsdbImg[key] || 'bad'
        if (h === 'bad') { tsdbChosen.delete(id); result.get(id).tsdb = 'image-failed' } else byHash.set(h, [...(byHash.get(h) || []), id])
      }))
      process.stdout.write(`\rthesportsdb images ${Math.min(i + 4, ids.length)}/${ids.length}`)
    }
    saveCache()
    for (const list of byHash.values()) if (list.length > 1) for (const id of list) { tsdbChosen.delete(id); result.get(id).tsdb = 'shared-image' }
    console.log('')
  }

  const authors = []; const licences = []
  const idx = (arr, v) => { let k = arr.indexOf(v); if (k < 0) { arr.push(v); k = arr.length - 1 } return k }
  const out = {}
  const via = {}
  for (const [id, k] of kept) {
    out[id] = [nameKey(players.get(id).name), ...k.srcs.map((x) => (typeof x === 'string' ? x : [k.path, idx(authors, k.artist), idx(licences, k.licence)]))] // saved order kept
    via[id] = k.path ? 'kept' : 'kept-tsdb'
  }
  for (const [id, c] of chosen) {
    const f = info[c.file]
    const tm = THUMB_RE.exec(f.thumb)
    // "8/89/Name.jpg/120px-Name.jpg" is stored as "8/89/Name.jpg" (the reader appends the thumb part); any other
    // thumb shape is stored whole (4 segments), originals as "o:<path>"
    const seg = tm[3].split('/')
    const short = tm[2] && seg.length === 4 && seg[3] === `${THUMB}px-${seg[2]}` ? seg.slice(0, 3).join('/') : null
    out[id] = [nameKey(players.get(id).name), [short || (tm[2] ? tm[3] : `o:${tm[3]}`), idx(authors, f.artist), idx(licences, f.licence)]]
    via[id] = c.via
    result.get(id).status = 'matched'
  }
  for (const [id, t] of tsdbChosen) { out[id] = [nameKey(players.get(id).name), t]; via[id] = 'tsdb' }
  for (const [id, c] of carried) { out[id] = [c.key, ...c.srcs.map((x) => (typeof x === 'string' ? x : [x.path, idx(authors, x.artist), idx(licences, x.licence)]))]; via[id] = 'carried' }

  // ---- UEFA / OneFootball / EA SPORTS FC / Premier League: players without a photo + alternative sources ----
  const prov = await resolveProviders({
    players, matchPlayer, normName, closeTok, natCompatible, writeAtomic, cacheDir: inputDir, ua: UA,
    missing: new Set([...players.keys()].filter((id) => !out[id])),
    have: new Map([...players.keys()].filter((id) => out[id]).map((id) => [id, out[id].slice(1)])),
    offline: cacheOnly || !(flag('--providers') || flag('--refresh-providers')), refresh: flag('--refresh-providers') && !cacheOnly,
    minutes: Number(arg('--provider-minutes') || 30), ofAlternates: flag('--onefootball-alternates'),
  })
  for (const [id, srcs] of prov.sources) {
    if (!out[id]) { out[id] = [nameKey(players.get(id).name)]; via[id] = `provider-${srcs[0][0]}` }
    out[id].push(...srcs)
  }

  // ---- clearest measured portrait first (nothing removed; without measurements the saved order stays) ----
  const view = { v: 2, players: out, authors, licences, bases: BASES, size: THUMB }
  const entries = [...players.values()].filter((p) => out[p.id]).map((p) => ({ id: p.id, raw: out[p.id].slice(1), urls: resolvePhoto(view, p.id, p.name).sources.map((s) => s.src) })).filter((e) => e.raw.length === e.urls.length)
  if (flag('--fetch-pixels') && !cacheOnly) await fetchPixels(entries, inputDir, UA)
  const { changed, moves } = qualityOrder(entries, inputDir)
  for (const [id, raw] of changed) out[id] = [out[id][0], ...raw]
  console.log(`portrait quality: ${Object.values(moves).reduce((a, b) => a + b, 0)} players get a clearer first picture ${JSON.stringify(moves)}`)

  // ---- final validation of the generated document ----
  const problems = []
  for (const [id, entry] of Object.entries(out)) {
    if (entry.length < 2) problems.push(`${id}: no source`)
    for (const e of entry.slice(1)) {
      if (typeof e === 'string') { if (!tsdbSrc(e) && !providerUrl(e)) problems.push(`${id}: source ${e}`); continue }
      const url = e[0].startsWith('o:') ? BASES.original + e[0].slice(2) : BASES.thumb + e[0]
      if (!/^https:\/\/(thumb|upload)\.wikimedia\.org\/wikipedia\/commons\/(thumb\/)?[0-9a-f]\/[0-9a-f]{2}\/[^\s?#<>"]+$/.test(url)) problems.push(`${id}: url ${url}`)
      if (!authors[e[1]] || /[<>]/.test(authors[e[1]])) problems.push(`${id}: author`)
      if (!FREE.test(licences[e[2]] || '')) problems.push(`${id}: licence ${licences[e[2]]}`)
    }
  }
  // TheSportsDB names its files with an MD5 (32 hex chars): those strings are format-checked above (tsdbSrc), so the
  // generic "32 hex chars" heuristic runs on everything else; the real key is searched for everywhere
  const all = JSON.stringify(out) + JSON.stringify(authors)
  const nonTsdb = JSON.stringify(Object.values(out).map((e) => e.slice(1).filter((x) => typeof x !== 'string'))) + JSON.stringify(authors)
  const key = process.env.FOOTBALL_DATA_API_KEY
  if ((key && all.includes(key)) || /\b[0-9a-f]{32}\b/i.test(nonTsdb)) problems.push('possible secret in output')
  if (problems.length) { console.error(`validation failed:\n${problems.slice(0, 20).join('\n')}`); process.exit(2) }

  // an ordinary run never shrinks the map (a partial provider answer must not delete verified photos)
  const current = fs.existsSync(BASE) ? JSON.parse(fs.readFileSync(BASE, 'utf8')) : null
  const lost = Object.keys(current?.players || {}).filter((id) => !out[id])
  if (lost.length) {
    console.warn(`WARNING: ${lost.length} existing photo(s) would be removed: ${lost.slice(0, 20).join(', ')}`)
    if (!flag('--allow-loss')) { console.error('nothing written. Check the reason, then add --allow-loss if the removal is intended.'); process.exit(3) }
  }
  if (current && (lost.length || rebuild)) writeAtomic(path.join(inputDir, `player-photos.backup-${Date.now()}.json`), JSON.stringify(current))

  const sorted = Object.fromEntries(Object.keys(out).sort((a, b) => a - b).map((k) => [k, out[k]]))
  const doc = { v: 2, generated: new Date().toISOString().slice(0, 10), seasons: seasonInfo, size: THUMB, bases: { ...BASES, tsdb: TSDB_BASE }, players: sorted, authors, licences }
  writeAtomic(OUT, JSON.stringify(doc))

  // coverage per competition (a player counted once per competition he belongs to) + unique total
  const stat = (filter) => { let total = 0, ok = 0; for (const p of players.values()) if (filter(p)) { total++; if (out[p.id]) ok++ } return { total, photos: ok, initials: total - ok, pct: total ? +(100 * ok / total).toFixed(1) : 0 } }
  const report = { perCompetition: Object.fromEntries(COMPETITIONS.map((c) => [c, stat((p) => p.comps.has(c))])), scorers: stat((p) => p.scorer), unique: stat(() => true), kept: kept.size, statuses: {}, levels: {}, sources: {} }
  for (const r of result.values()) { report.statuses[r.status] = (report.statuses[r.status] || 0) + 1; if (r.status === 'matched') report.levels[r.level] = (report.levels[r.level] || 0) + 1 }
  report.bySource = {}
  for (const e of Object.values(out)) { const k = { t: 'TheSportsDB', u: 'UEFA', f: 'OneFootball', b: 'Bundesliga', e: 'EA SPORTS FC', p: 'Premier League' }[typeof e[1] === 'string' ? e[1][0] : ''] || 'Wikimedia'; const r = (report.bySource[k] ||= { primary: 0 }); r.primary++ }
  report.withAlternative = Object.values(out).filter((e) => e.length > 2).length
  for (const v of Object.values(via)) report.sources[v] = (report.sources[v] || 0) + 1
  console.log(JSON.stringify(report, null, 1))
  console.log(`wrote ${OUT} (${fs.statSync(OUT).size} bytes, ${Object.keys(out).length} photos)`)
  if (reportFile) fs.writeFileSync(reportFile, JSON.stringify({ report, players: [...players.values()].map((p) => ({ ...p, comps: [...p.comps], teams: [...p.teams], ...result.get(p.id), providers: prov.log.get(p.id), files: undefined, via: via[p.id] || null, file: out[p.id]?.[1] || null, photo: !!out[p.id] })) }, null, 1))
}

main().catch((e) => { console.error(e.message); process.exit(1) })
