# Localization workflow (i18next)

Dictionaries: `src/i18n/locales/<lng>/<namespace>.json` (`vi` = primary, `en`). They are the only place for user-visible
text. Namespaces: common, errors, football, predictions, miniLeague, community, social, notifications, account, admin,
system, landing, info (`NAMESPACES` in `src/i18n/index.js`). Keys: `namespace:area.name` (snake_case), interpolation `{{name}}`.

## Commands
| Command | What it does |
|---|---|
| `npm run i18n:check` | Project gate (`scripts/i18n/check-locales.mjs`): JSON, duplicates, missing / empty values, plural forms, placeholders, references, dynamic families, unused keys, hardcoded attributes / Vietnamese text, legacy imports, `index.html` boot text |
| `npm run i18n:extract:check` | `i18next-cli extract --dry-run --ci` — fails if the extractor would change any file (never writes) |
| `npm run i18n:lint` | `i18next-cli lint` — hardcoded JSX text, sentence concatenation (error), placeholder mismatches |
| `npm run i18n:status` | `i18next-cli status` — translation progress per language |
| `npm run i18n:ci` | all four (what GitHub Actions runs before `npm run build`) |
| `npm run build` | runs `i18n:check` first (`prebuild`): a dictionary with a missing / broken key never builds, also on Vercel (which runs only the build); the last good deployment stays live |

Never run `i18next-cli sync`, `extract` without `--dry-run`, `extract --sync-*`, `instrument`, `localize`, `locize-*` or
`status --unused` (it cannot see keys stored in lookup tables and would report them as unused).

## Adding text (new feature or key)
1. Add the key to **both** `vi` and `en` files of the right namespace, in the same change.
2. Use it with `const { t } = useTranslation()` from `react-i18next`: `t('football:standings.title')`. Accessibility text
   (`aria-label`, `title`, `placeholder`, `alt`), toasts and confirmations go through `t()` too.
3. Numbers that need a noun: pass `count` and add plural forms — `en`: `key_one` + `key_other`; `vi`: the bare `key` (Vietnamese
   has one plural category). Two counts in one sentence: nest `$t(ns:other_key, {"count": {{total}} })`.
4. Emphasis inside a sentence: keep ONE key and mark the part, e.g. `"... <hl>highlighted</hl> ..."`, then split on the tag in
   the component. Never glue `t('a') + ' ' + t('b')` (lint fails).
5. Keys built at runtime (`` t(`football:match.status_${status}`) ``): add the prefix and its codes to `families` in
   `scripts/i18n/i18n-check.config.json` and to `preservePatterns` in `i18next.config.js`. Values coming from the API should
   pass `defaultValue` (shown when a new code has no translation yet).
6. Keys stored in lookup tables (`{ titleKey: 'predictions:badge.rookie_title' }`) are found by the gate automatically.
7. Dates / times / numbers: only through `src/i18n/format.js` (`vi-VN`, `en-GB`).
8. Run `npm run i18n:ci` and `npm run build`.

## Removing text
Delete the key from both languages; `npm run i18n:check` reports leftover unused keys and dangling references.

## Exceptions
Only in `scripts/i18n/i18n-check.config.json` → `allow`, one entry per exact key / text with a reason. Brand names, "GIF",
"VS", "×2" and "Powered by GIPHY" are dictionary keys (same value in both languages), not exceptions.

## Adding a language (needs owner approval)
1. Create `src/i18n/locales/<lng>/` with all namespace files (copy `en`, translate every value).
2. Add `<lng>` to `SUPPORTED_LANGS` in `src/i18n/index.js`, the inline check in `index.html` (`ft_lang` values) and
   `data-text-<lng>` on the boot text, `locales` in `i18next.config.js`, the language switcher, and `localeOf()` in
   `src/i18n/format.js`.
3. Plural forms follow `Intl.PluralRules(<lng>)` — the gate requires every category of that language.
4. Re-measure the bundle: both current languages are loaded eagerly by design (only `info` is loaded with the lazy information pages).

## Missing translations at runtime
CI and the build (`prebuild`) reject them, so a key missing in both languages cannot ship. If one still reaches the app (dynamic
code outside a family): development logs `[i18n] missing key …` and shows the key; production falls back
from `en` to `vi`, then to the call's `defaultValue`, else an empty string (never the raw key) and logs one
`[i18n] missing translation` warning per key.
