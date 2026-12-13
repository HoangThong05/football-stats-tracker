#!/usr/bin/env node
/*
 * Phase 7 - Player photo map generator (run manually, NOT part of the app bundle or build).
 *
 *   FOOTBALL_DATA_API_KEY=... node scripts/build-player-photos.mjs            # fetch + resolve + write
 *   node scripts/build-player-photos.mjs --input-dir <dir>                    # reuse saved fd-*.json / sc-*.json
 *   ... --incremental   keep the previous verified entries (same player id + same name) and resolve only the rest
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
 *   4. The output is validated (URL shape, author/licence present, no secret-like strings) before it is written.
 *
 * Output: public/player-photos.json  { v, generated, size, players: { [footballDataId]: [thumbPath, authorIdx, licenceIdx, nameKey] },
 *         authors: [...], licences: [...] }. Thumbnails are hotlinked from Wikimedia (no images stored here).
 * Keys are football-data player ids -> a transfer keeps the photo; a new player needs one re-run (each season/window).
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { nameKey, normName } from '../src/playerPhotos.js'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const OUT = path.resolve(HERE, '../public/player-photos.json')
const COMPETITIONS = ['PL', 'PD', 'BL1', 'SA', 'FL1', 'CL']
const THUMB = 120 // px - shown at 34-72 CSS px; one cached file per player across screens
const UA = 'FootballStatsTracker-PhotoMap/1.0 (personal non-commercial project)'
// thumbnails exactly as the Commons API returns them (host thumb.* since 2026, upload.* before), tracking query dropped
// files narrower than THUMB come back unscaled (original URL) -> stored with an 'o:' prefix
const THUMB_RE = /^https:\/\/(thumb|upload)\.wikimedia\.org\/wikipedia\/commons\/(thumb\/)?([^?#]+)/
const BASES = { thumb: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/', original: 'https://upload.wikimedia.org/wikipedia/commons/' }
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const arg = (k) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null }
const inputDir = arg('--input-dir')
const reportFile = arg('--report')
const incremental = process.argv.includes('--incremental')
// --cache-only: no NEW discovery requests (Wikipedia / Commons depicts); finish from cached discovery results
const cacheOnly = process.argv.includes('--cache-only')
const cacheFile = inputDir ? path.join(inputDir, 'resolve-cache.json') : null
const cache = cacheFile && fs.existsSync(cacheFile) ? JSON.parse(fs.readFileSync(cacheFile, 'utf8')) : { wd: {}, commons: {} }
cache.pi ??= {}
cache.dep ??= {}
const saveCache = () => cacheFile && fs.writeFileSync(cacheFile, JSON.stringify(cache))

/* ---------- 1. football-data players ---------- */
async function fdGet(p) {
  const key = process.env.FOOTBALL_DATA_API_KEY
  if (!key) throw new Error('FOOTBALL_DATA_API_KEY is not set (or use --input-dir)')
  const res = await fetch(`https://api.football-data.org/v4${p}`, { headers: { 'X-Auth-Token': key } })
  if (!res.ok) throw new Error(`football-data ${p} -> HTTP ${res.status}`)
  return res.json()
}
async function loadCompetition(code, first) {
  if (inputDir) {
    const read = (f) => JSON.parse(fs.readFileSync(path.join(inputDir, f), 'utf8'))
    return { teams: read(`fd-${code}.json`), scorers: read(`sc-${code}.json`) }
  }
  if (!first) await wait(7000)
  const teams = await fdGet(`/competitions/${code}/teams`)
  await wait(7000)
  const scorers = await fdGet(`/competitions/${code}/scorers`)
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
function natCompatible(fdNat, cits) {
  if (!fdNat || cits.length === 0) return false
  const n = normName(fdNat)
  const want = new Set([n, NAT_ALIAS[n]].filter(Boolean))
  return cits.some((c) => {
    const cn = normName(c).replace(/^kingdom of (the )?/, '')
    return want.has(cn) || (want.has('ireland') && cn === 'republic of ireland')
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
    if (!cache.wd[key] && cacheOnly) continue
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
  const need = cacheOnly ? [] : titles.filter((t) => !(`${host}|${t}` in cache.pi))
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
  if (cacheOnly) return []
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

/* ---------- main ---------- */
async function main() {
  const players = new Map()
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
    for (const t of teams.teams || []) for (const p of t.squad || []) add(p, t.name, 'squad')
    for (const s of scorers.scorers || []) add(s.player, s.team?.name, 'scorer')
  }
  console.log(`players: ${players.size} unique`)

  // ---- incremental: keep previous verified entries of players still present under the same name ----
  const prev = incremental && fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, 'utf8')) : null
  const kept = new Map()
  if (prev?.v === 1) {
    for (const [id, e] of Object.entries(prev.players)) {
      const p = players.get(Number(id))
      if (p && e[3] === nameKey(p.name)) kept.set(p.id, { path: e[0], artist: prev.authors[e[1]], licence: prev.licences[e[2]], via: 'kept' })
    }
  }
  if (incremental) console.log(`incremental: ${kept.size} previous mappings kept, ${players.size - kept.size} players to resolve`)
  const todoPlayers = [...players.values()].filter((p) => !kept.has(p.id))

  const byDob = new Map()
  for (const p of todoPlayers) if (/^\d{4}-\d{2}-\d{2}$/.test(p.dob || '')) byDob.set(p.dob, [...(byDob.get(p.dob) || []), p])
  const dobs = [...byDob.keys()].sort()
  const cands = new Map()
  for (let i = 0; i < dobs.length; i += 60) {
    const chunk = dobs.slice(i, i + 60)
    const key = chunk.join(',')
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
    const todo = [...new Set(files)].filter((f) => !cache.commons[f])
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
  for (const [id, k] of kept) { const f = fileOfPath(k.path); byFile.set(f, [...(byFile.get(f) || []), id]) }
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
  for (const [id, k] of kept) if (noAuthor(k.artist, k.licence)) { kept.delete(id); dropped[id] = 'no-author' }
  for (const [id, c] of chosen) if (noAuthor(info[c.file].artist, info[c.file].licence)) { chosen.delete(id); result.get(id).status = 'no-author' }
  if (Object.keys(dropped).length) console.log(`previous entries dropped: ${JSON.stringify(dropped)}`)

  const authors = []; const licences = []
  const idx = (arr, v) => { let k = arr.indexOf(v); if (k < 0) { arr.push(v); k = arr.length - 1 } return k }
  const out = {}
  const via = {}
  for (const [id, k] of kept) { out[id] = [k.path, idx(authors, k.artist), idx(licences, k.licence), nameKey(players.get(id).name)]; via[id] = 'kept' }
  for (const [id, c] of chosen) {
    const f = info[c.file]
    const tm = THUMB_RE.exec(f.thumb)
    // "8/89/Name.jpg/120px-Name.jpg" is stored as "8/89/Name.jpg" (the reader appends the thumb part); any other
    // thumb shape is stored whole (4 segments), originals as "o:<path>"
    const seg = tm[3].split('/')
    const short = tm[2] && seg.length === 4 && seg[3] === `${THUMB}px-${seg[2]}` ? seg.slice(0, 3).join('/') : null
    out[id] = [short || (tm[2] ? tm[3] : `o:${tm[3]}`), idx(authors, f.artist), idx(licences, f.licence), nameKey(players.get(id).name)]
    via[id] = c.via
    result.get(id).status = 'matched'
  }

  // ---- final validation of the generated document ----
  const problems = []
  for (const [id, e] of Object.entries(out)) {
    const url = e[0].startsWith('o:') ? BASES.original + e[0].slice(2) : BASES.thumb + e[0]
    if (!/^https:\/\/(thumb|upload)\.wikimedia\.org\/wikipedia\/commons\/(thumb\/)?[0-9a-f]\/[0-9a-f]{2}\/[^\s?#<>"]+$/.test(url)) problems.push(`${id}: url ${url}`)
    if (!authors[e[1]] || /[<>]/.test(authors[e[1]])) problems.push(`${id}: author`)
    if (!FREE.test(licences[e[2]] || '')) problems.push(`${id}: licence ${licences[e[2]]}`)
  }
  const text = JSON.stringify(out) + JSON.stringify(authors)
  const key = process.env.FOOTBALL_DATA_API_KEY
  if ((key && text.includes(key)) || /\b[0-9a-f]{32}\b/i.test(text)) problems.push('possible secret in output')
  if (problems.length) { console.error(`validation failed:\n${problems.slice(0, 20).join('\n')}`); process.exit(2) }

  const sorted = Object.fromEntries(Object.keys(out).sort((a, b) => a - b).map((k) => [k, out[k]]))
  const doc = { v: 1, generated: new Date().toISOString().slice(0, 10), seasons: seasonInfo, size: THUMB, bases: BASES, players: sorted, authors, licences }
  fs.writeFileSync(OUT, JSON.stringify(doc))

  // coverage per competition (a player counted once per competition he belongs to) + unique total
  const stat = (filter) => { let total = 0, ok = 0; for (const p of players.values()) if (filter(p)) { total++; if (out[p.id]) ok++ } return { total, photos: ok, initials: total - ok, pct: total ? +(100 * ok / total).toFixed(1) : 0 } }
  const report = { perCompetition: Object.fromEntries(COMPETITIONS.map((c) => [c, stat((p) => p.comps.has(c))])), scorers: stat((p) => p.scorer), unique: stat(() => true), kept: kept.size, statuses: {}, levels: {}, sources: {} }
  for (const r of result.values()) { report.statuses[r.status] = (report.statuses[r.status] || 0) + 1; if (r.status === 'matched') report.levels[r.level] = (report.levels[r.level] || 0) + 1 }
  for (const v of Object.values(via)) report.sources[v] = (report.sources[v] || 0) + 1
  console.log(JSON.stringify(report, null, 1))
  console.log(`wrote ${OUT} (${fs.statSync(OUT).size} bytes, ${Object.keys(out).length} photos)`)
  if (reportFile) fs.writeFileSync(reportFile, JSON.stringify({ report, players: [...players.values()].map((p) => ({ ...p, comps: [...p.comps], teams: [...p.teams], ...result.get(p.id), files: undefined, via: via[p.id] || null, file: out[p.id]?.[0] || null, photo: !!out[p.id] })) }, null, 1))
}

main().catch((e) => { console.error(e.message); process.exit(1) })
