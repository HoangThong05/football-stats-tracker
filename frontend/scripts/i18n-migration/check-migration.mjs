#!/usr/bin/env node
/*
 * Localization Upgrade Step 2 — migration validator (plain Node, no dependency).
 *   node scripts/i18n-migration/check-migration.mjs
 *
 * Checks the move from the legacy dictionary (src/i18n.js @ 9f175b9, snapshot in legacy-baseline.json) to i18next JSON
 * namespaces (src/i18n/locales/<lng>/<ns>.json):
 *   1. key-map.json maps every legacy key exactly once, to a unique "namespace:key".
 *   2. Every mapped value equals the legacy value (only "{x}" -> "{{x}}" allowed) in both languages; no extra or empty value.
 *   3. JSON files are canonical (2-space JSON.stringify): a hand-made duplicate key or reordering is reported.
 *   4. Placeholders are identical between vi and en.
 *   5. Every static t('ns:key') in src resolves; every dynamic family (`ns:area.prefix_${…}`) has at least one key;
 *      every "ns:key" string literal (key maps such as BADGE_META) resolves.
 *   6. No consumer imports the legacy engine (src/i18n.js, LanguageContext, translations).
 * Step 3 changes wording on purpose: after approved copy edits, check 2 is replaced by the Step 4 quality gate.
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const MIG = path.join(ROOT, 'scripts/i18n-migration')
const LOC = path.join(ROOT, 'src/i18n/locales')
const SRC = path.join(ROOT, 'src')
const LANGS = ['vi', 'en']
const NAMESPACES = Object.keys(JSON.parse(fs.readFileSync(path.join(MIG, 'namespaces.json'), 'utf8')))

const errors = []
const fail = (m) => errors.push(m)
const map = JSON.parse(fs.readFileSync(path.join(MIG, 'key-map.json'), 'utf8'))
const legacy = JSON.parse(fs.readFileSync(path.join(MIG, 'legacy-baseline.json'), 'utf8'))

// --- load locales, flatten to "ns:a.b"
const flat = {}
for (const lng of LANGS) {
  flat[lng] = {}
  for (const ns of NAMESPACES) {
    const file = path.join(LOC, lng, `${ns}.json`)
    if (!fs.existsSync(file)) { fail(`missing file ${lng}/${ns}.json`); continue }
    const text = fs.readFileSync(file, 'utf8')
    let data
    try { data = JSON.parse(text) } catch (e) { fail(`invalid JSON ${lng}/${ns}.json: ${e.message}`); continue }
    if (text.replace(/\r\n/g, '\n') !== JSON.stringify(data, null, 2) + '\n') fail(`${lng}/${ns}.json is not canonical (duplicate key, ordering or formatting changed)`)
    const walk = (obj, prefix) => {
      for (const [k, v] of Object.entries(obj)) {
        const key = prefix ? `${prefix}.${k}` : k
        if (v && typeof v === 'object') walk(v, key)
        else if (typeof v !== 'string') fail(`${lng} ${ns}:${key} is not a string`)
        else flat[lng][`${ns}:${key}`] = v
      }
    }
    walk(data, '')
  }
}

// --- 1. mapping
const oldKeys = Object.keys(legacy.vi)
const targets = new Map()
for (const k of oldKeys) {
  if (!(k in legacy.en)) fail(`legacy key ${k} missing in en baseline`)
  const n = map[k]
  if (!n) { fail(`legacy key ${k} has no mapping`); continue }
  if (targets.has(n)) fail(`mapping collision: ${k} and ${targets.get(n)} -> ${n}`)
  targets.set(n, k)
}
for (const k of Object.keys(map)) if (!(k in legacy.vi)) fail(`key-map has unknown legacy key ${k}`)

// --- 2. values
const conv = (v) => v.replace(/\{(\w+)\}/g, '{{$1}}')
for (const lng of LANGS) {
  for (const [oldKey, newKey] of Object.entries(map)) {
    const v = flat[lng][newKey]
    if (v === undefined) { fail(`${lng} ${newKey} (${oldKey}) missing in JSON`); continue }
    if (v !== conv(legacy[lng][oldKey])) fail(`${lng} ${newKey} value changed: ${JSON.stringify(v).slice(0, 80)}`)
    if (!v.trim()) fail(`${lng} ${newKey} is empty`)
  }
  for (const k of Object.keys(flat[lng])) if (!targets.has(k)) fail(`${lng} ${k} is not in key-map (unexpected key)`)
}

// --- 4. placeholders
const ph = (s) => [...s.matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1]).sort().join(',')
for (const k of Object.keys(flat.vi)) if (flat.en[k] !== undefined && ph(flat.vi[k]) !== ph(flat.en[k])) fail(`placeholder mismatch ${k}: vi {${ph(flat.vi[k])}} en {${ph(flat.en[k])}}`)

// --- 5/6. source references
const files = []
const walkSrc = (d) => { for (const f of fs.readdirSync(d)) { const p = path.join(d, f); if (fs.statSync(p).isDirectory()) walkSrc(p); else if (/\.(jsx?|mjs)$/.test(f)) files.push(p) } }
walkSrc(SRC)
const nsRe = NAMESPACES.join('|')
let staticRefs = 0, dynamicRefs = 0, literalRefs = 0
for (const f of files) {
  const rel = path.relative(ROOT, f).replace(/\\/g, '/')
  if (rel === 'src/i18n.js') { fail('legacy src/i18n.js still exists'); continue }
  const code = fs.readFileSync(f, 'utf8')
  if (/from\s+['"](\.\.?\/)+i18n['"]/.test(code)) fail(`${rel} imports the legacy engine path`)
  if (/\bLanguageContext\b|\btranslations\[/.test(code)) fail(`${rel} references LanguageContext / translations`)
  for (const m of code.matchAll(/\bt\(\s*(['"])([^'"]+)\1/g)) {
    staticRefs++
    const key = m[2]
    if (!key.includes(':')) fail(`${rel}: t('${key}') has no namespace`)
    else for (const lng of LANGS) if (flat[lng][key] === undefined) fail(`${rel}: t('${key}') not found in ${lng}`)
  }
  for (const m of code.matchAll(new RegExp('`((?:' + nsRe + '):[A-Za-z0-9_.]+)\\$\\{', 'g'))) {
    dynamicRefs++
    const prefix = m[1]
    if (!Object.keys(flat.vi).some((k) => k.startsWith(prefix))) fail(`${rel}: dynamic family \`${prefix}\${…}\` has no key`)
  }
  for (const m of code.matchAll(new RegExp(`(['"])((?:${nsRe}):[A-Za-z0-9_]+(?:\\.[A-Za-z0-9_]+)*)\\1`, 'g'))) {
    literalRefs++
    for (const lng of LANGS) if (flat[lng][m[2]] === undefined) fail(`${rel}: key literal '${m[2]}' not found in ${lng}`)
  }
}

const summary = {
  legacyKeys: oldKeys.length, mapped: Object.keys(map).length, keysVi: Object.keys(flat.vi).length, keysEn: Object.keys(flat.en).length,
  namespaces: NAMESPACES.length, sourceFiles: files.length, staticRefs, dynamicRefs, literalRefs, errors: errors.length,
}
console.log(JSON.stringify(summary))
if (errors.length) { console.error(errors.slice(0, 50).join('\n')); process.exit(1) }
console.log('i18n migration check: OK')
