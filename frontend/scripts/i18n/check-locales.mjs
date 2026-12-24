#!/usr/bin/env node
/*
 * Permanent localization quality gate (Localization Step 4). Plain Node, no dependency.
 *   npm run i18n:check
 *
 * Dictionaries: src/i18n/locales/<lng>/<ns>.json (the only translation source). Namespaces come from
 * src/i18n/index.js (NAMESPACES), languages from the locale folders. Codes for dynamic key families and the few
 * allowed exceptions are in scripts/i18n/i18n-check.config.json (codes only, never translations).
 *
 * Checks: namespace files present / no extra; valid JSON; duplicate keys; empty values; every key in every language;
 * language-aware plural forms (Intl.PluralRules: en one + other, vi other or the bare key); placeholder and <tag>
 * compatibility; $t() nesting targets; static t('ns:key') / <Trans i18nKey> references; plural keys called with count;
 * dynamic families (`ns:area.prefix_${…}`) known and complete; key literals in lookup tables; unused keys; English values
 * with Vietnamese-only letters; hardcoded aria-label / title / placeholder / alt; Vietnamese text hardcoded in source;
 * legacy engine imports; inline toLocale*String outside src/i18n/format.js; index.html boot text = dictionary.
 * JSX text nodes are linted by i18next-cli (npm run i18n:lint).
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const rel = (p) => path.relative(ROOT, p).replace(/\\/g, '/')
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8')
const CONFIG = JSON.parse(read('scripts/i18n/i18n-check.config.json'))
const LOC = 'src/i18n/locales'
const errors = []
const fail = (where, msg) => errors.push(`${where}: ${msg}`)

// ---------- strict JSON reader with duplicate-key detection
function parseJsonStrict(text, file) {
  let i = 0, line = 1
  const ws = () => { while (i < text.length && /\s/.test(text[i])) { if (text[i] === '\n') line++; i++ } }
  const str = () => {
    let out = ''; i++
    while (i < text.length && text[i] !== '"') {
      if (text[i] === '\\') { out += JSON.parse(`"${text.slice(i, i + (text[i + 1] === 'u' ? 6 : 2))}"`); i += text[i + 1] === 'u' ? 6 : 2 }
      else { if (text[i] === '\n') throw new Error(`line ${line}: newline in string`); out += text[i++] }
    }
    if (text[i] !== '"') throw new Error(`line ${line}: unterminated string`)
    i++; return out
  }
  const value = () => {
    ws()
    if (text[i] === '{') {
      i++; const obj = {}; const seen = new Set(); ws()
      if (text[i] === '}') { i++; return obj }
      for (;;) {
        ws(); if (text[i] !== '"') throw new Error(`line ${line}: expected key`)
        const keyLine = line; const k = str()
        if (seen.has(k)) fail(file, `duplicate key "${k}" (line ${keyLine})`)
        seen.add(k); ws(); if (text[i++] !== ':') throw new Error(`line ${line}: expected ':'`)
        obj[k] = value(); ws()
        if (text[i] === ',') { i++; continue }
        if (text[i] === '}') { i++; return obj }
        throw new Error(`line ${line}: expected ',' or '}'`)
      }
    }
    if (text[i] === '"') return str()
    const m = /^(true|false|null|-?\d+(\.\d+)?([eE][+-]?\d+)?)/.exec(text.slice(i))
    if (!m) throw new Error(`line ${line}: unexpected token`)
    i += m[0].length; return JSON.parse(m[0])
  }
  const v = value(); ws(); if (i < text.length) throw new Error(`line ${line}: trailing content`)
  return v
}

// ---------- load dictionaries
const NAMESPACES = JSON.parse(`[${/NAMESPACES\s*=\s*\[([^\]]+)\]/.exec(read('src/i18n/index.js'))[1].replace(/'/g, '"').replace(/,\s*$/, '')}]`)
const LANGS = fs.readdirSync(path.join(ROOT, LOC)).filter((d) => fs.statSync(path.join(ROOT, LOC, d)).isDirectory())
const dict = {}
for (const lng of LANGS) {
  dict[lng] = {}
  const files = fs.readdirSync(path.join(ROOT, LOC, lng))
  for (const f of files) if (!NAMESPACES.includes(f.replace(/\.json$/, ''))) fail(`${LOC}/${lng}/${f}`, 'unexpected file (namespace not in NAMESPACES)')
  for (const ns of NAMESPACES) {
    const file = `${LOC}/${lng}/${ns}.json`
    if (!fs.existsSync(path.join(ROOT, file))) { fail(file, 'missing namespace file'); continue }
    let data
    try { data = parseJsonStrict(read(file), file) } catch (e) { fail(file, `invalid JSON: ${e.message}`); continue }
    const walk = (o, prefix) => {
      for (const [k, v] of Object.entries(o)) {
        const key = prefix ? `${prefix}.${k}` : k
        if (v && typeof v === 'object') walk(v, key)
        else if (typeof v !== 'string') fail(`${file}`, `${key} is not a string`)
        else { dict[lng][`${ns}:${key}`] = v; if (!v.trim()) fail(file, `${key} is empty`) }
      }
    }
    walk(data, '')
  }
}

// ---------- plural model
const SUFFIXES = ['zero', 'one', 'two', 'few', 'many', 'other']
const cats = Object.fromEntries(LANGS.map((l) => [l, new Intl.PluralRules(l).resolvedOptions().pluralCategories]))
const splitPlural = (k) => { const m = /^(.*)_(zero|one|two|few|many|other)$/.exec(k); return m ? [m[1], m[2]] : [k, null] }
// a base is plural when some language has a non-"other" form of it (en *_one)
// a base is plural when code calls it with `count`, when it has a "_one" form, or at least two category forms
// (keys like err.too_many are not plural)
const pluralBases = new Set()
{
  const scan = (d) => { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); if (fs.statSync(p).isDirectory()) { if (!p.endsWith(path.join('i18n', 'locales'))) scan(p) } else if (/\.(jsx?|mjs)$/.test(f)) for (const m of fs.readFileSync(p, 'utf8').matchAll(/\bt\(\s*(['"])([^'"]+)\1\s*,\s*\{([^}]*)\}/g)) if (/\bcount\s*[:,}]|\bcount\s*$/.test(m[3])) pluralBases.add(m[2]) } }
  scan(path.join(ROOT, 'src'))
  const forms = {}
  for (const lng of LANGS) for (const k of Object.keys(dict[lng])) { const [b, c] = splitPlural(k); if (c) (forms[b] ||= new Set()).add(c) }
  for (const [b, set] of Object.entries(forms)) if (set.has('one') || set.size >= 2) pluralBases.add(b)
}
const formsOf = (lng, base) => Object.keys(dict[lng]).filter((k) => k === base || splitPlural(k)[0] === base && splitPlural(k)[1])
const resolves = (key) => LANGS.every((l) => dict[l][key] !== undefined) || pluralBases.has(key)
const logical = (k) => { const [b, c] = splitPlural(k); return c && pluralBases.has(b) ? b : k }

for (const base of pluralBases) {
  for (const lng of LANGS) {
    const need = cats[lng]
    if (need.length === 1 && need[0] === 'other') {
      if (dict[lng][base] === undefined && dict[lng][`${base}_other`] === undefined) fail(`${lng} ${base}`, 'missing plural form (other or bare key)')
    } else {
      for (const c of need) if (dict[lng][`${base}_${c}`] === undefined) fail(`${lng} ${base}`, `missing plural form _${c}`)
      if (dict[lng][base] !== undefined) fail(`${lng} ${base}`, 'bare key next to plural forms')
    }
  }
}
// every logical key in every language
const logicalKeys = {}
for (const lng of LANGS) logicalKeys[lng] = new Set(Object.keys(dict[lng]).map(logical))
for (const lng of LANGS) for (const k of logicalKeys[lng]) for (const other of LANGS) if (!logicalKeys[other].has(k)) fail(`${other} ${k}`, `missing translation (present in ${lng})`)

// placeholders, <tags>, nesting, English with Vietnamese-only letters
const vars = (s) => new Set([...s.matchAll(/\{\{\s*([\w.]+)[^}]*\}\}/g)].map((m) => m[1]))
const tags = (s) => [...s.matchAll(/<\/?([a-z][\w]*)\s*\/?>/gi)].map((m) => m[1]).sort().join(',')
const VI_ONLY = /[ăâđêôơưạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹĂÂĐÊÔƠƯ]/
const allowEnVi = new Set(CONFIG.allow.englishWithVietnameseLetters.map((a) => a.key))
for (const k of logicalKeys[LANGS[0]]) {
  const per = {}
  for (const lng of LANGS) {
    const forms = pluralBases.has(k) ? formsOf(lng, k) : [k]
    const set = new Set(); let tg = null
    for (const f of forms) {
      const v = dict[lng][f]; if (v === undefined) continue
      for (const x of vars(v)) set.add(x)
      const tf = tags(v); if (tg !== null && tg !== tf) fail(`${lng} ${k}`, 'tags differ between plural forms'); tg = tf
      for (const m of v.matchAll(/\$t\(\s*([^,)\s]+)/g)) if (!resolves(m[1])) fail(`${lng} ${f}`, `$t() target ${m[1]} not found`)
      if (lng === 'en' && VI_ONLY.test(v) && !allowEnVi.has(f)) fail(`en ${f}`, 'English value contains Vietnamese letters')
    }
    per[lng] = { vars: [...set].sort().join(','), tags: tg }
  }
  const [a, ...rest] = LANGS
  for (const b of rest) {
    if (per[a].vars !== per[b].vars) fail(k, `placeholders differ: ${a} {${per[a].vars}} vs ${b} {${per[b].vars}}`)
    if (per[a].tags !== per[b].tags) fail(k, `<tags> differ: ${a} [${per[a].tags}] vs ${b} [${per[b].tags}]`)
  }
}

// ---------- dynamic families
const families = {}
for (const [prefix, spec] of Object.entries(CONFIG.families)) {
  let members = spec
  if (!Array.isArray(spec)) {
    const src = read(spec.source)
    const m = new RegExp(`${spec.array}\\s*=\\s*\\[([\\s\\S]*?)\\]`).exec(src)
    members = m ? [...m[1].matchAll(/'([^']+)'/g)].map((x) => x[1]) : []
    if (!members.length) fail(spec.source, `cannot read ${spec.array}`)
  }
  families[prefix] = members
  for (const code of members) if (!resolves(`${prefix}${code}`)) fail(`family ${prefix}`, `missing ${prefix}${code}`)
}

// ---------- source scan
const NS_RE = NAMESPACES.join('|')
const srcFiles = []
const walkSrc = (d) => { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); if (fs.statSync(p).isDirectory()) { if (!p.endsWith(path.join('i18n', 'locales'))) walkSrc(p) } else if (/\.(jsx?|mjs)$/.test(f)) srcFiles.push(p) } }
walkSrc(path.join(ROOT, 'src'))
const used = new Set()
const allowAttr = new Set(CONFIG.allow.hardcodedAttributes.map((a) => `${a.file}|${a.text}`))
const allowVi = new Set(CONFIG.allow.vietnameseInSource.map((a) => `${a.file}|${a.text}`))
const lineOf = (code, idx) => code.slice(0, idx).split('\n').length
if (fs.existsSync(path.join(ROOT, 'src/i18n.js'))) fail('src/i18n.js', 'legacy dictionary file must not exist')
for (const p of srcFiles) {
  const file = rel(p); const code = fs.readFileSync(p, 'utf8')
  // legacy engine / formatting
  if (/from\s+['"](\.\.?\/)+i18n['"]/.test(code)) fail(file, 'imports the legacy engine path (use react-i18next)')
  if (/\bLanguageContext\b|\btranslations\[/.test(code)) fail(file, 'legacy LanguageContext / translations reference')
  if (/i18n-migration/.test(code)) fail(file, 'references removed migration artifacts')
  if (file !== 'src/i18n/format.js') for (const m of code.matchAll(/\.toLocale(Date|Time)?String\(/g)) fail(`${file}:${lineOf(code, m.index)}`, 'inline toLocale*String (use src/i18n/format.js)')
  // static references
  for (const m of code.matchAll(/\bt\(\s*(['"])([^'"]+)\1\s*(,\s*\{([^}]*)\})?/g)) {
    const key = m[2]; const at = `${file}:${lineOf(code, m.index)}`; used.add(key)
    if (!new RegExp(`^(${NS_RE}):`).test(key)) { fail(at, `t('${key}') has no known namespace`); continue }
    if (!resolves(key)) fail(at, `t('${key}') not found`)
    const hasCount = /\bcount\s*[:,}]|\bcount\s*$/.test(m[4] || '')
    if (pluralBases.has(key) && !hasCount) fail(at, `plural key ${key} used without count`)
    if (hasCount && !pluralBases.has(key)) fail(at, `${key} called with count but has no plural forms`)
  }
  for (const m of code.matchAll(/i18nKey=(['"])([^'"]+)\1/g)) { used.add(m[2]); if (!resolves(m[2])) fail(`${file}:${lineOf(code, m.index)}`, `i18nKey ${m[2]} not found`) }
  // dynamic families
  for (const m of code.matchAll(new RegExp('`((?:' + NS_RE + '):[A-Za-z0-9_.]+)\\$\\{', 'g'))) {
    if (!families[m[1]]) fail(`${file}:${lineOf(code, m.index)}`, `dynamic key family \`${m[1]}\${…}\` is not declared in i18n-check.config.json`)
  }
  // key literals in lookup tables
  for (const m of code.matchAll(new RegExp(`(['"])((?:${NS_RE}):[A-Za-z0-9_]+(?:\\.[A-Za-z0-9_]+)*)\\1`, 'g'))) {
    used.add(m[2]); if (!resolves(m[2])) fail(`${file}:${lineOf(code, m.index)}`, `key literal ${m[2]} not found`)
  }
  // hardcoded accessibility / form attributes
  if (file.endsWith('.jsx')) for (const m of code.matchAll(/\b(placeholder|aria-label|aria-description|title|alt)\s*=\s*"([^"]*[A-Za-zÀ-ỹ]{2,}[^"]*)"/g)) {
    if (!allowAttr.has(`${file}|${m[2]}`)) fail(`${file}:${lineOf(code, m.index)}`, `hardcoded ${m[1]}="${m[2]}"`)
  }
  // Vietnamese text hardcoded in string literals or JSX text (comments stripped first; code identifiers / regexes ignored)
  const noComments = code.replace(/\/\*[\s\S]*?\*\//g, (s) => s.replace(/[^\n]/g, ' ')).replace(/(^|[^:'"`\\])\/\/[^\n]*/g, (s, a) => a + ' '.repeat(s.length - a.length))
  const texts = [...noComments.matchAll(/(['"`])((?:\\.|(?!\1)[^\\\n])*)\1/g)].map((m) => [m.index, m[2]])
    .concat([...noComments.matchAll(/>([^<>{}]+)</g)].map((m) => [m.index, m[1]]))
  for (const [idx, txt] of texts) {
    if (!VI_ONLY.test(txt)) continue
    if (!allowVi.has(`${file}|${txt.trim()}`)) fail(`${file}:${lineOf(code, idx)}`, `hardcoded Vietnamese text "${txt.trim().slice(0, 40)}"`)
  }
}
// unused: not referenced statically, by literal, by family or by $t nesting
const nestingTargets = new Set()
for (const lng of LANGS) for (const v of Object.values(dict[lng])) for (const m of v.matchAll(/\$t\(\s*([^,)\s]+)/g)) nestingTargets.add(m[1])
for (const k of logicalKeys[LANGS[0]]) {
  if (used.has(k) || nestingTargets.has(k)) continue
  if (Object.keys(families).some((p) => k.startsWith(p))) continue
  fail(k, 'unused key (not referenced in src, lookup tables, dynamic families or $t nesting)')
}

// ---------- index.html boot text mirrors the dictionary
{
  const html = read(CONFIG.bootText.file)
  for (const lng of LANGS) {
    const m = new RegExp(`data-text-${lng}="([^"]*)"`).exec(html)
    const want = dict[lng][CONFIG.bootText.key]
    if (!m) fail(CONFIG.bootText.file, `missing data-text-${lng}`)
    else if (m[1] !== want) fail(CONFIG.bootText.file, `data-text-${lng}="${m[1]}" differs from ${CONFIG.bootText.key} "${want}"`)
  }
}

const count = (l) => Object.keys(dict[l]).length
console.log(JSON.stringify({ languages: LANGS, namespaces: NAMESPACES.length, entries: Object.fromEntries(LANGS.map((l) => [l, count(l)])),
  logicalKeys: logicalKeys[LANGS[0]].size, pluralKeys: pluralBases.size, dynamicFamilies: Object.keys(families).length,
  sourceFiles: srcFiles.length, referencedKeys: used.size, errors: errors.length }))
if (errors.length) { console.error(`\n${errors.length} localization error(s):\n- ` + errors.join('\n- ')); process.exit(1) }
console.log('i18n check: OK')
