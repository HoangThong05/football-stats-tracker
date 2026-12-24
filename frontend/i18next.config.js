// i18next-cli (dev only) — Localization Steps 2–4.
// Safe by default: never delete keys (dynamic families and lookup-table keys are not visible to the extractor), never
// re-sort or rewrite existing values. Routine commands: `npm run i18n:ci` (check + extract --dry-run --ci + lint + status).
// Do NOT run `sync`, `extract` without --dry-run, `extract --sync-*`, `instrument`, `localize` or any locize-* command,
// and do not use `status --unused`: it cannot see keys stored in lookup tables (BADGE_META, reactions, views…) and
// reports them as unused — `npm run i18n:check` is the authoritative unused-key check.
import { defineConfig } from 'i18next-cli'

export default defineConfig({
  locales: ['vi', 'en'],
  extract: {
    input: ['src/**/*.{js,jsx}'],
    ignore: ['src/i18n/locales/**'],
    output: 'src/i18n/locales/{{language}}/{{namespace}}.json',
    primaryLanguage: 'vi',
    defaultNS: 'common',
    nsSeparator: ':',
    keySeparator: '.',
    functions: ['t'],
    removeUnusedKeys: false,
    sort: false,
    indentation: 2,
    // Keys built at runtime (template literals) — never reported or removed as unused
    preservePatterns: [
      'football:match.status_*',
      'football:status.short_*',
      'football:standings.form_*',
      'football:team.pos_*',
      'football:today.filter_*',
      'miniLeague:ml.err_*',
      'predictions:myp.stat_*',
      'predictions:predict.err_*',
      'errors:api.*',
    ],
  },
  lint: {
    // Splitting a sentence across t() calls breaks word order in other languages: fail, do not just warn
    checkConcatenation: 'error',
  },
})
