/*
 * Phase 7 - extra portrait providers for build-player-photos.mjs (offline tool, NOT part of the app bundle).
 *
 * Every provider below publishes the player's date of birth next to the portrait, without login or key, and its
 * robots.txt does not exclude automated agents from the paths used (checked 2026-12-21):
 *   u  UEFA            comp.uefa.com/v2/players - squads of the UEFA club / national-team / youth competitions
 *   f  OneFootball     team squad pages, then the schema.org data (birthDate, nationality, club) of the player page
 *   b  Bundesliga      official club and player pages (schema.org data), only for players without a photo
 *   e  EA SPORTS FC    drop-api.ea.com ratings list
 *   p  Premier League  fantasy.premierleague.com/api/bootstrap-static
 * Not used: Transfermarkt, kicker, worldfootball.net, fussballdaten.de (robots.txt excludes AI agents), SoFIFA, FUTBIN,
 * zerozero, ESPN, Sofascore (anti-bot walls), FotMob (token-protected API). Never work around such restrictions.
 *
 * Usage terms of these portraits are NOT verified (owner decision 2026-12-21: personal, non-commercial project; see
 * UI_BACKLOG P-07h). They are hotlinked, never copied into the repository, and credited in `PhotoCredits`.
 *
 * Lists are fetched in bulk and cached in <cache>/providers; matching is local. Verified = identity (matchPlayer rule:
 * exact date of birth + name + single candidate; for a wrong football-data date see `corroborated` below) AND the image was downloaded, is a portrait-shaped picture, is not the
 * provider's placeholder and is not shared by two people.
 */
import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { providerSource } from '../src/playerPhotos.js'

const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const RECHECK_BAD_DAYS = 30
const MAX_BYTES = 150000 // a few originals are > 2 MB: far too heavy for a 34-72 px avatar

/** stored source string -> image URL, built by the same code as the app */
export const providerUrl = (s) => providerSource(s)?.src || null

const UEFA_COMPETITIONS = [1, 14, 2019, 13, 5, 23, 24, 22, 17] // club, youth and national-team competitions with public squad lists

/** width/height from the file header (PNG, JPEG, WebP, AVIF) - null when it is not a readable image */
export function imageSize(b) {
  if (b.length > 24 && b.readUInt32BE(0) === 0x89504e47) return [b.readUInt32BE(16), b.readUInt32BE(20)]
  if (b[0] === 0xff && b[1] === 0xd8) {
    for (let i = 2; i + 9 < b.length; ) {
      if (b[i] !== 0xff) { i++; continue }
      const mk = b[i + 1]
      if (mk >= 0xc0 && mk <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(mk)) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)]
      if (mk === 0xff || mk === 0x01 || (mk >= 0xd0 && mk <= 0xd8)) { i += mk === 0xff ? 1 : 2; continue }
      i += 2 + b.readUInt16BE(i + 2)
    }
    return null
  }
  const ispe = b.indexOf('ispe')
  if (b.toString('latin1', 4, 8) === 'ftyp' && ispe > 0) return [b.readUInt32BE(ispe + 8), b.readUInt32BE(ispe + 12)]
  if (b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP') {
    const k = b.toString('latin1', 12, 16)
    if (k === 'VP8X') return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)]
    if (k === 'VP8 ') return [b.readUInt16LE(26) & 0x3fff, b.readUInt16LE(28) & 0x3fff]
    if (k === 'VP8L') { const n = b.readUInt32LE(21); return [(n & 0x3fff) + 1, ((n >> 14) & 0x3fff) + 1] }
  }
  return null
}

/**
 * @param players  Map id -> player (football-data)
 * @param missing  Set of ids without any photo
 * @param have     Map id -> existing source strings/arrays (to add alternatives); [] for missing players
 * @returns { sources: Map id -> [source strings], log: Map id -> { provider: status } }
 */
export async function resolveProviders({ players, missing, have, matchPlayer, normName, closeTok, natCompatible, writeAtomic, cacheDir, ua, offline, refresh, minutes, maxSources = 3, ofAlternates = false }) {
  const dir = path.join(cacheDir, 'providers')
  fs.mkdirSync(dir, { recursive: true })
  const deadline = Date.now() + minutes * 60000
  const load = (n, d) => { const f = path.join(dir, n); return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : d }
  const save = (n, v) => writeAtomic(path.join(dir, n), JSON.stringify(v))
  const request = async (url, accept) => {
    for (let a = 0; a < 3; a++) {
      let res
      try { res = await fetch(url, { headers: { 'User-Agent': ua, ...(accept ? { Accept: accept } : {}) }, signal: AbortSignal.timeout(40000) }) } catch { await wait(4000 * (a + 1)); continue }
      if (res.status === 429 || res.status >= 500) { await wait(10000 * (a + 1)); continue }
      return res // 403 / 404 are answers: never retried, never worked around
    }
    return null
  }
  const json = async (url) => { const r = await request(url); return r?.ok ? r.json() : null }

  /* ---- 1. lists (bulk, cached) ---- */
  const uefa = refresh ? {} : load('uefa.json', {})
  const ea = refresh ? {} : load('ea.json', {})
  let fpl = refresh ? null : load('fpl.json', null)
  const of = load('onefootball.json', { squads: {}, players: {} })
  if (refresh) of.squads = {}
  if (!offline) {
    const now = new Date()
    const season = now.getFullYear() + (now.getMonth() >= 6 ? 1 : 0) // UEFA names a season after its final year
    for (const c of UEFA_COMPETITIONS) for (const y of [season, season - 1, season - 2]) {
      const k = `${c}/${y}`
      if (uefa[k] || Date.now() > deadline) continue
      const all = []
      let ok = true
      for (let off = 0; off < 10000; off += 500) {
        const j = await json(`https://comp.uefa.com/v2/players?competitionId=${c}&seasonYear=${y}&limit=500&offset=${off}`)
        await wait(1200)
        if (!Array.isArray(j)) { ok = off === 0; break }
        for (const p of j) if (p.gender === 'MALE') all.push({ id: p.id, dob: p.birthDate, nat: p.translations?.countryName?.EN, name: p.internationalName, full: [p.translations?.firstName?.EN, p.translations?.lastName?.EN].filter(Boolean).join(' '), club: p.clubId, img: p.imageUrl })
        if (j.length < 500) break
      }
      if (ok) { uefa[k] = all; save('uefa.json', uefa) }
    }
    for (let off = 0, total = Infinity; off < total && Date.now() < deadline; off += 100) {
      if (ea.total) total = ea.total
      if (ea[off]) continue
      if (off >= total) break
      const j = await json(`https://drop-api.ea.com/rating/ea-sports-fc?locale=en&limit=100&offset=${off}`)
      await wait(700)
      if (!j?.items) break
      ea.total = total = j.totalItems
      ea[off] = j.items.filter((p) => p.gender?.id === 0).map((p) => ({ id: p.id, first: p.firstName, last: p.lastName, common: p.commonName, b: p.birthdate, nat: p.nationality?.label, team: p.team?.label, league: p.leagueName, img: p.avatarUrl }))
      if (off % 1000 === 0) save('ea.json', ea)
    }
    save('ea.json', ea)
    if (!fpl) {
      const j = await json('https://fantasy.premierleague.com/api/bootstrap-static/')
      if (j?.elements) { fpl = { teams: j.teams.map((t) => ({ id: t.id, name: t.name })), players: j.elements.map((p) => ({ code: p.code, first: p.first_name, last: p.second_name, web: p.web_name, known: p.known_name, dob: p.birth_date, region: p.region, team: p.team, photo: p.photo })) }; save('fpl.json', fpl) }
    }
    if (!Object.keys(of.squads).length) {
      const slugs = new Set()
      for (const s of ['premier-league-9', 'laliga-10', 'bundesliga-1', 'serie-a-13', 'ligue-1-23', 'uefa-champions-league-5']) {
        const r = await request(`https://onefootball.com/en/competition/${s}/table`)
        if (r?.ok) for (const m of (await r.text()).match(/\/en\/team\/[a-z0-9-]+/g) || []) slugs.add(m)
        await wait(700)
      }
      for (const s of slugs) {
        const r = await request(`https://onefootball.com${s}/squad`)
        const l = r?.ok ? ofSquad(await r.text()) : []
        if (l.length) of.squads[s] = l
        await wait(700)
      }
      save('onefootball.json', of)
    }
  }

  /* ---- 2. candidates per provider, clubs aligned with football-data by common players (no club-name guessing) ---- */
  const pools = { u: new Map(), e: new Map(), p: new Map(), f: new Map(), b: new Map() } // provider -> dob -> [candidate]
  const put = (k, dob, c) => { if (!/^\d{4}-\d{2}-\d{2}$/.test(dob || '')) return; const l = pools[k].get(dob) || []; const old = l.find((x) => x.q === c.q); if (old) { for (const n of c.names) if (!old.names.includes(n)) old.names.push(n); old.srcs.push(...c.srcs); old.clubs.push(...c.clubs) } else pools[k].set(dob, [...l, c]) }
  const uniq = (a) => [...new Set(a.map((x) => (x || '').trim()).filter(Boolean))]
  for (const k of Object.keys(uefa).sort((a, b) => b.split('/')[1] - a.split('/')[1])) for (const p of uefa[k]) {
    const m = /players\/(\d+\/\d{4})\/324x324\/(\d+)\.jpg/.exec(p.img || '')
    if (m) put('u', p.dob, { q: p.id, names: uniq([p.name, p.full]), cits: [p.nat].filter(Boolean), clubs: [p.club].filter(Boolean), image: p.id, srcs: [`u:${m[1]}/${m[2]}`] })
  }
  for (const k of Object.keys(ea)) if (Array.isArray(ea[k])) for (const p of ea[k]) {
    const d = /^(\d+)\/(\d+)\/(\d{4})/.exec(p.b || '')
    if (d && /player-portraits\/p\d+\.png/.test(p.img || '')) put('e', `${d[3]}-${d[1].padStart(2, '0')}-${d[2].padStart(2, '0')}`, { q: String(p.id), names: uniq([`${p.first} ${p.last}`, p.common]), cits: [p.nat].filter(Boolean), clubs: [p.team].filter(Boolean), image: p.id, srcs: [`e:${p.id}`] })
  }
  for (const p of fpl?.players || []) put('p', p.dob, { q: String(p.code), names: uniq([`${p.first} ${p.last}`, p.known, p.web]), cits: [], clubs: [String(p.team)], image: p.code, srcs: [`p:${p.code}`] })

  // OneFootball club -> football-data club: the squad with the most identical names
  const nameToIds = new Map()
  for (const p of players.values()) { const n = normName(p.name); nameToIds.set(n, [...(nameToIds.get(n) || []), p.id]) }
  const ofClub = new Map() // slug -> fd club
  for (const [s, l] of Object.entries(of.squads)) {
    const votes = {}
    for (const x of l) for (const id of nameToIds.get(normName(x.name)) || []) for (const t of players.get(id).teams) votes[t] = (votes[t] || 0) + 1
    const best = Object.entries(votes).sort((a, b) => b[1] - a[1])[0]
    if (best && best[1] >= 5) ofClub.set(s, best[0])
  }
  // player pages (date of birth) only for squad members who can be one of the wanted players
  const toks = (n) => normName(n).split(' ').filter((t) => t.length >= 3)
  const wanted = [...players.values()].filter((p) => missing.has(p.id) || p.scorer || ofAlternates).sort((a, b) => Number(b.scorer) - Number(a.scorer) || Number(missing.has(b.id)) - Number(missing.has(a.id)))
  const pages = new Map()
  const squadOf = new Map([...ofClub].map(([s, t]) => [t, s]))
  const byName = new Map()
  for (const l of Object.values(of.squads)) for (const x of l) byName.set(normName(x.name), [...(byName.get(normName(x.name)) || []), x])
  for (const p of wanted) {
    const pt = toks([p.name, p.firstName, p.lastName].filter(Boolean).join(' '))
    for (const t of p.teams) for (const x of of.squads[squadOf.get(t)] || []) if (toks(x.name).some((a) => pt.some((b) => closeTok(a, b)))) pages.set(x.id, x)
    for (const x of byName.get(normName(p.name)) || []) pages.set(x.id, x)
  }
  const todo = [...pages.values()].filter((x) => !of.players[x.id])
  if (!offline && todo.length) {
    let n = 0, i = 0, blocked = false
    const worker = async () => {
      while (i < todo.length && Date.now() < deadline && !blocked) {
        const x = todo[i++]
        const r = await request(`https://onefootball.com/en/player/${x.slug}`)
        if (r?.status === 403) { blocked = true; break }
        const d = r?.ok ? ofPlayer(await r.text()) : null
        if (d) of.players[x.id] = d
        if (++n % 50 === 0) { save('onefootball.json', of); process.stdout.write(`\ronefootball players ${n}/${todo.length}`) }
        await wait(500)
      }
    }
    await Promise.all([worker(), worker()])
    save('onefootball.json', of)
    console.log(`\nonefootball: ${n} player pages read${blocked ? ' (stopped: HTTP 403)' : ''}`)
  }
  for (const [s, l] of Object.entries(of.squads)) for (const x of l) {
    const d = of.players[x.id]
    if (d) put('f', d.dob, { q: x.id, names: uniq([x.name, d.name, d.full]), cits: [d.nat].filter(Boolean), clubs: [s], image: x.id, srcs: [`f:${x.id}`] })
  }
  // Bundesliga: club pages -> player pages of those who can be one of the players without a photo
  const bl = load('bundesliga.json', { clubs: {}, players: {} })
  const blClub = new Map()
  if (refresh) bl.clubs = {}
  if (!offline && !Object.keys(bl.clubs).length) {
    const r = await request('https://www.bundesliga.com/en/bundesliga/clubs')
    const slugs = new Set(r?.ok ? (await r.text()).match(/\/en\/bundesliga\/clubs\/[a-z0-9-]+/g) : [])
    for (const s of slugs) {
      if (Date.now() > deadline) break
      const c = await request(`https://www.bundesliga.com${s}`)
      const l = c?.ok ? [...new Set((await c.text()).match(/\/en\/player\/[a-z0-9-]+/g) || [])].map((x) => x.split('/').pop()) : []
      if (l.length >= 10) bl.clubs[s] = l
      await wait(1000)
    }
    save('bundesliga.json', bl)
  }
  for (const [s, l] of Object.entries(bl.clubs)) {
    const votes = {}
    for (const x of l) for (const id of nameToIds.get(normName(x)) || []) for (const t of players.get(id).teams) votes[t] = (votes[t] || 0) + 1
    const best = Object.entries(votes).sort((a, b) => b[1] - a[1])[0]
    if (!best || best[1] < 5) continue
    blClub.set(s, best[0])
    const want = [...missing].map((id) => players.get(id)).filter((p) => p.teams.has(best[0]))
    for (const x of l) {
      if (!want.some((p) => toks(p.name).some((a) => toks(x).some((b) => closeTok(a, b))))) continue
      if (!bl.players[x] && !offline && Date.now() < deadline) {
        const r = await request(`https://www.bundesliga.com/en/player/${x}`)
        const d = r?.ok ? blPlayer(await r.text()) : null
        if (d) { bl.players[x] = d; save('bundesliga.json', bl) }
        await wait(1000)
      }
      const d = bl.players[x]
      if (d) put('b', d.dob, { q: x, names: uniq([d.name, x]), cits: [d.nat].filter(Boolean), clubs: [s], image: x, srcs: d.src ? [d.src] : [] })
    }
  }
  // provider club -> football-data club for the other providers (>= 5 players with the same name and date of birth)
  const clubMap = { u: new Map(), e: new Map(), p: new Map(), f: ofClub, b: blClub }
  for (const k of ['u', 'e', 'p']) {
    const votes = new Map()
    for (const p of players.values()) for (const c of pools[k].get(p.dob) || []) if (c.names.some((n) => normName(n) === normName(p.name))) for (const cl of c.clubs) for (const t of p.teams) { const v = votes.get(cl) || {}; v[t] = (v[t] || 0) + 1; votes.set(cl, v) }
    for (const [cl, v] of votes) { const b = Object.entries(v).sort((x, y) => y[1] - x[1])[0]; if (b[1] >= 5) clubMap[k].set(cl, b[0]) }
  }

  /* ---- 3. identity ---- */
  const log = new Map()
  const note = (id, k, v) => log.set(id, { ...(log.get(id) || {}), [k]: v })
  const claims = new Map() // provider:id -> [{ id, level }]
  const claim = (id, k, item, level) => { const key = `${k}:${item.q}`; claims.set(key, [...(claims.get(key) || []), { id, k, level, item }]); note(id, k, `matched-${level}`) }
  for (const p of players.values()) {
    if (!missing.has(p.id) && !have.has(p.id)) continue
    const pt = toks([p.name, p.firstName, p.lastName].filter(Boolean).join(' ')).filter((t) => t.length >= 4)
    for (const k of ['u', 'f', 'b', 'e', 'p']) {
      const cands = pools[k].get(p.dob) || []
      if (!cands.length) { note(p.id, k, 'no-dob-match'); continue }
      const sameClub = (c) => c.clubs.some((cl) => p.teams.has(clubMap[k].get(cl)))
      let m = matchPlayer(p, cands)
      // same date of birth + same current club + a shared (>= 4 letters) name token, single candidate
      if (!m) { const c = cands.filter((x) => sameClub(x) && x.names.some((n) => toks(n).some((a) => a.length >= 4 && pt.some((b) => closeTok(a, b))))); if (c.length === 1) m = { item: c[0], level: 'club' } }
      if (!m || m.ambiguous) { note(p.id, k, m ? 'ambiguous' : 'no-name-match'); continue }
      claim(p.id, k, m.item, m.level)
    }
  }
  /*
   * corroborated: football-data itself has a wrong (or no) date of birth, e.g. Thierno Barry 2000-01-12 instead of
   * 2002-10-21. For photo matching only (app data unchanged), and only for a player nothing else matched, another date is
   * accepted when: >= 2 name tokens and the EXACT name, unique in football-data; compatible nationality; at least TWO
   * independent providers agree on the date; at least one lists the player in the same current club; and no other
   * same-name player of that club exists. A single provider is never enough.
   */
  const matchedIds = new Set([...claims.values()].flat().map((c) => c.id))
  const byExact = new Map() // normalized name -> [{ k, dob, c }]
  for (const k of ['u', 'f', 'b', 'e', 'p']) for (const [dob, l] of pools[k]) for (const c of l) for (const n of new Set(c.names.map(normName))) byExact.set(n, [...(byExact.get(n) || []), { k, dob, c }])
  const corrections = []
  for (const id of missing) {
    const p = players.get(id)
    const n = normName(p.name)
    if (matchedIds.has(id) || n.split(' ').length < 2 || nameToIds.get(n).length > 1) continue
    const hits = (byExact.get(n) || []).filter((h) => h.k === 'p' || natCompatible(p.nationality, h.c.cits))
    const inClub = (h) => h.c.clubs.some((cl) => p.teams.has(clubMap[h.k].get(cl)))
    const dates = [...new Set(hits.filter(inClub).map((h) => h.dob))]
    if (dates.length !== 1) continue
    const agree = hits.filter((h) => h.dob === dates[0])
    if (new Set(agree.map((h) => h.k)).size < 2 || new Set(agree.map((h) => `${h.k}:${h.c.q}`)).size !== new Set(agree.map((h) => h.k)).size) continue
    for (const h of agree) claim(id, h.k, h.c, 'corroborated')
    corrections.push({ id, name: p.name, club: [...p.teams].join('/'), footballData: p.dob || null, corrected: dates[0], providers: agree.map((h) => `${h.k}:${h.c.q}`) })
  }
  // evidence file: accumulated, because a player matched once is kept and not matched again by later runs
  if (corrections.length) save('dob-corrections.json', [...load('dob-corrections.json', []).filter((o) => !corrections.some((c) => c.id === o.id)), ...corrections])
  if (corrections.length) console.log(`date of birth corrected for matching by >= 2 providers: ${corrections.length} players (providers/dob-corrections.json)`)
  const found = new Map() // id -> { u: item, ... }
  for (const l of claims.values()) {
    if (l.length > 1) { for (const c of l) note(c.id, c.k, 'claimed-twice'); continue }
    found.set(l[0].id, { ...(found.get(l[0].id) || {}), [l[0].k]: l[0].item })
  }

  /* ---- 4. images: must load, be portrait-shaped, not a placeholder, not shared ---- */
  const img = load('images.json', {})
  const today = new Date().toISOString().slice(0, 10)
  const check = async (s) => {
    const url = providerUrl(s)
    const c = img[url]
    if (c && (c.sha1 || offline || (Date.now() - Date.parse(c.at)) / 864e5 < RECHECK_BAD_DAYS)) return
    if (offline || Date.now() > deadline) return
    // same Accept header as a browser <img>: the CDNs then answer with their light AVIF/WebP variant
    const r = await request(url, 'image/avif,image/webp,image/*,*/*;q=0.8')
    if (!r) return // network problem: not cached, tried again on the next run
    const b = Buffer.from(await r.arrayBuffer())
    const size = r.ok && /^image\//.test(r.headers.get('content-type') || '') ? imageSize(b) : null
    const ratio = size ? size[0] / size[1] : 0
    const bad = !r.ok ? String(r.status) : /default|placeholder|silhouette/i.test(r.url) ? 'placeholder' : !size ? 'not-an-image' : b.length < 1500 || size[0] < 90 || size[1] < 90 || ratio < 0.6 || ratio > 1.4 ? 'not-a-portrait' : null
    img[url] = bad ? { bad, at: today } : { sha1: createHash('sha1').update(b).digest('hex'), w: size[0], h: size[1], bytes: b.length, at: today }
  }
  const good = (s) => { const c = img[providerUrl(s)]; return !!c?.sha1 && c.bytes <= MAX_BYTES }
  const queue = [...found.entries()].sort((a, b) => rank(a[0]) - rank(b[0]))
  function rank(id) { const p = players.get(id); return (p.scorer ? 0 : 2) + (missing.has(id) ? 0 : 1) }
  let qi = 0, done = 0
  await Promise.all(Array.from({ length: offline ? 1 : 8 }, async () => {
    while (qi < queue.length) {
      const [, f] = queue[qi++]
      for (const k of ['u', 'f', 'b', 'e', 'p']) for (const s of [...new Set(f[k]?.srcs || [])].slice(0, 5)) { await check(s); if (good(s)) break }
      if (++done % 100 === 0) { save('images.json', img); process.stdout.write(`\rprovider images ${done}/${queue.length}`) }
    }
  }))
  save('images.json', img)
  // the same picture for two provider ids = placeholder or a mistake -> used for nobody
  const byHash = new Map()
  for (const [url, c] of Object.entries(img)) if (c.sha1) byHash.set(c.sha1, [...(byHash.get(c.sha1) || []), url.match(/([\w-]+)\.(?:jpg|png)/)[1]])
  const shared = new Set([...byHash].filter(([, l]) => new Set(l).size > 1).map(([h]) => h))
  const rejected = new Set(load('rejected.json', [])) // sources rejected by a human check of the pictures
  const sources = new Map()
  for (const [id, f] of queue) {
    const add = []
    for (const k of ['u', 'f', 'b', 'e', 'p']) {
      if (!f[k]) continue
      const s = [...new Set(f[k].srcs)].slice(0, 5).find((x) => good(x) && !shared.has(img[providerUrl(x)].sha1) && !rejected.has(x))
      if (s) add.push(s); else note(id, k, 'no-image')
    }
    const old = have.get(id) || []
    const room = maxSources - old.length
    const extra = add.filter((s) => !old.some((o) => typeof o === 'string' && o[0] === s[0])).slice(0, Math.max(0, room))
    if (extra.length) sources.set(id, extra)
  }
  console.log(`\nproviders: ${[...sources.keys()].filter((id) => missing.has(id)).length} new players, ${[...sources.keys()].filter((id) => !missing.has(id)).length} players with added alternatives, ${shared.size} shared pictures refused`)
  return { sources, log }
}

function blPlayer(html) {
  const d = personOf(html)
  const m = /player\/dfl-obj-([0-9a-z]{6})-dfl-clu-([0-9a-z]{6})-dfl-sea-([0-9a-z]{6})/.exec([].concat(d?.image || []).map((x) => x?.url || x).join(' '))
  return d ? { dob: d.birthDate.slice(0, 10), nat: d.nationality?.name || null, name: d.name, src: m ? `b:${m[1]}/${m[2]}/${m[3]}` : null } : null
}
/*
 * ---- portrait quality: which verified source is shown first (owner decision 2026-12-21: clear portraits before
 * Wikimedia-first) ----
 * Decided per picture from <cache>/providers/quality.json, written by measure-player-photos.py from the pixels (face
 * detector + background), never from the provider's name:
 *   1 studio headshot (plain or transparent background, face 40-80 % of the avatar)   2 close portrait (face 40-80 %)
 *   3 upper body (face >= 25 %) or face cut   4 match photo with a visible face (>= 17 %)   5 full body / no clear face
 * Better class first; same class = the verified order is kept. When the current first picture was not measured, only a
 * measured class 1 picture may go before it (nothing can rank higher, so it cannot be a downgrade); otherwise the
 * verified order stays. A replacement heavier than MAX_FIRST_BYTES is never put first. No source is ever removed.
 */
const MAX_FIRST_BYTES = 60000
export function portraitClass(m) {
  if (!m || m.error) return null
  if (!(m.s >= 0.8) || m.f < 0.17) return 5
  const centred = m.x > 0.25 && m.x < 0.75 && m.y > 0.1 && m.y < 0.8
  if (m.f > 0.8) return 3 // so close that the round avatar cuts the face
  if (m.f >= 0.4 && centred) return m.bg >= 0.85 ? 1 : 2
  return m.f >= 0.25 ? 3 : 4
}
/** @param entries [{ id, raw: [stored sources], urls: [their image URLs] }]; returns Map id -> reordered raw sources */
export function qualityOrder(entries, cacheDir) {
  const read = (n) => { const f = path.join(cacheDir, 'providers', n); return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : {} }
  const quality = read('quality.json')
  const img = read('images.json')
  const changed = new Map()
  const moves = {}
  for (const { id, raw, urls } of entries) {
    if (raw.length < 2) continue
    const cls = urls.map((u) => portraitClass(quality[u]))
    const heavy = (i) => i > 0 && (img[urls[i]]?.bytes || 0) > MAX_FIRST_BYTES
    if (cls[0] == null && !cls.some((c, i) => c === 1 && !heavy(i))) continue
    const rank = cls.map((c, i) => (heavy(i) ? 9 : c ?? (i === 0 ? 1.5 : 8)))
    const order = raw.map((_, i) => i).sort((a, b) => rank[a] - rank[b] || a - b)
    if (order.every((v, i) => v === i)) continue
    changed.set(id, order.map((i) => raw[i]))
    if (order[0] !== 0) { const k = `class ${cls[0] ?? 'unmeasured'} -> ${cls[order[0]]}`; moves[k] = (moves[k] || 0) + 1 }
  }
  return { changed, moves }
}
/** Downloads the pictures of the map that were never measured into <cache>/pixels (input of measure-player-photos.py). */
export async function fetchPixels(entries, cacheDir, ua) {
  const dir = path.join(cacheDir, 'pixels')
  fs.mkdirSync(dir, { recursive: true })
  const list = entries.flatMap(({ id, urls }) => urls.map((u, k) => [id, k, u, createHash('sha1').update(u).digest('hex').slice(0, 16)]))
  fs.writeFileSync(path.join(dir, 'list.json'), JSON.stringify(list))
  const hosts = {}
  for (const [, , u, h] of list) if (!fs.existsSync(path.join(dir, `${h}.img`))) (hosts[new URL(u).host] ??= []).push([u, h])
  let ok = 0
  await Promise.all(Object.entries(hosts).flatMap(([host, l]) => Array.from({ length: /wikimedia/.test(host) ? 2 : 6 }, async () => {
    while (l.length) {
      const [u, h] = l.shift()
      for (let a = 0; a < 3; a++) {
        const r = await fetch(u, { headers: { 'User-Agent': ua, Accept: 'image/webp,image/*' }, signal: AbortSignal.timeout(20000) }).catch(() => null)
        if (r?.ok) { fs.writeFileSync(path.join(dir, `${h}.img`), Buffer.from(await r.arrayBuffer())); ok++ }
        if (r && r.status !== 429 && r.status < 500) break
        await wait(Math.max(1000 * Number(r?.headers.get('retry-after') || 0), 4000 * (a + 1)))
      }
      if (/wikimedia/.test(host)) await wait(150)
    }
  })))
  console.log(`pixels: ${ok} pictures downloaded, ${list.length} in the list -> python scripts/measure-player-photos.py "${cacheDir}", then run this script again`)
}
const nextData = (html) => { const m = /<script id="__NEXT_DATA__"[^>]*>(.*?)<\/script>/s.exec(html); return m ? JSON.parse(m[1]) : null }
function ofSquad(html) {
  const l = new Map()
  const walk = (x) => {
    if (Array.isArray(x)) return x.forEach(walk)
    if (!x || typeof x !== 'object') return
    if (typeof x.urlPath === 'string' && x.urlPath.startsWith('/en/player/') && x.logo) { const id = x.urlPath.split('-').pop(); l.set(id, { id, slug: x.urlPath.split('/')[3], name: x.title.replace(/ \(\d+\)$/, ''), img: x.logo.path }) }
    Object.values(x).forEach(walk)
  }
  walk(nextData(html))
  return [...l.values()]
}
/** schema.org Person with a birth date embedded in the page (application/ld+json) */
function personOf(html) {
  for (const m of html.matchAll(/<script[^>]*type="application\/ld\+json"[^>]*>(.*?)<\/script>/gs)) {
    let found = null
    const walk = (x) => { if (Array.isArray(x)) return x.forEach(walk); if (!x || typeof x !== 'object') return; if (x['@type'] === 'Person' && x.birthDate) found = x; Object.values(x).forEach(walk) }
    try { walk(JSON.parse(m[1])) } catch { continue }
    if (found) return found
  }
  return null
}
function ofPlayer(html) {
  const found = personOf(html)
  return found ? { dob: found.birthDate.slice(0, 10), nat: found.nationality?.name || null, name: found.name, full: [found.givenName, found.familyName].filter(Boolean).join(' ') || null, club: [].concat(found.memberOf || []).map((c) => c.name).filter(Boolean) } : null
}
