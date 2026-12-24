// i18next-cli (dev only) — Localization Upgrade Step 2.
// Safe by default: never delete keys (dynamic families + 17 unused keys kept until Step 3), never re-sort or
// rewrite existing values. Use `npx i18next-cli status` / `lint` / `extract --dry-run --ci`; do not run `sync`,
// `extract --sync-*`, `instrument` or any locize-* command on this repository.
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
    // Keys built at runtime (template literals / key maps) — never reported or removed as unused
    preservePatterns: [
      'football:match.status_*',
      'football:status.short_*',
      'football:standings.form_*',
      'football:team.pos_*',
      'football:today.filter_*',
      'miniLeague:ml.err_*',
      'predictions:myp.stat_*',
      'predictions:predict.err_*',
    ],
  },
})
