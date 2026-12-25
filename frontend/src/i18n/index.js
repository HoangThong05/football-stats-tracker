/*
 * Ban dia hoa (Localization Upgrade Step 2): i18next + react-i18next.
 *
 * - Tu dien: JSON theo namespace trong ./locales/<lng>/<ns>.json, NAP SAN ca hai ngon ngu vao bundle
 *   (import.meta.glob eager) -> khoi tao DONG BO truoc lan ve dau tien: khong nhap nhay key tho / sai ngon ngu,
 *   khong request nao khi khoi dong hay khi doi ngon ngu, chay duoc offline va tren man hinh bao tri.
 * - Ngon ngu: doc localStorage "ft_lang" (giu nguyen khoa cu), mac dinh tieng Viet, KHONG tu nhan dien trinh duyet.
 *   Doi ngon ngu -> ghi lai ft_lang + <html lang> (khong tai lai trang).
 * - Khoa: "namespace:khu_vuc.ten" (vd "football:standings.col_points"); bien chen {{ten}}.
 * - Thieu ban dich (chinh sach, Step 3):
 *   1. CI va ca `npm run build` (prebuild = npm run i18n:check, ke ca tren Vercel) tu choi khoa thieu / dang so nhieu
 *      thieu / ho khoa dong thieu -> khong build duoc, khong toi runtime.
 *   2. Dev: console.error + hien khoa tho de thay ngay.
 *   3. Production: thieu tieng Anh -> dung tieng Viet (fallbackLng); thieu ca hai -> defaultValue neu noi goi truyen
 *      (vd ma trang thai tu API), khong thi chuoi rong (KHONG lo khoa tho); kem console.warn mot lan moi khoa.
 */
import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'

export const SUPPORTED_LANGS = ['vi', 'en']
export const DEFAULT_LANG = 'vi'
export const NAMESPACES = ['common', 'errors', 'football', 'predictions', 'miniLeague', 'community', 'social',
  'notifications', 'account', 'admin', 'system', 'landing', 'info']
const STORAGE_KEY = 'ft_lang'

const modules = import.meta.glob(['./locales/*/*.json', '!./locales/*/info.json'], { eager: true, import: 'default' })
const resources = {}
for (const [file, data] of Object.entries(modules)) {
  const [, lng, ns] = file.match(/\.\/locales\/([^/]+)\/([^/]+)\.json$/)
  ;(resources[lng] ||= {})[ns] = data
}

/* Rieng "info" (chu dai cua cac trang thong tin / phap ly) nam trong chunk InfoPage: components/info/loadInfoTexts.js
   nap CA HAI ngon ngu truoc khi trang ve lan dau -> van khong nhap nhay, khong them request khi doi ngon ngu. */

/** Ngon ngu da luu; localStorage hong / bi chan / gia tri la -> mac dinh. */
export function storedLanguage() {
  try {
    const v = localStorage.getItem(STORAGE_KEY)
    return SUPPORTED_LANGS.includes(v) ? v : DEFAULT_LANG
  } catch {
    return DEFAULT_LANG
  }
}

function applyLanguage(lng) {
  try { localStorage.setItem(STORAGE_KEY, lng) } catch { /* che do rieng tu / bi chan: van doi ngon ngu trong phien */ }
  // Trinh doc man hinh / tach tu / dau tieng Viet doc theo <html lang> (F-25)
  if (typeof document !== 'undefined') document.documentElement.lang = lng
}

const DEV = import.meta.env.DEV
const warnedMissing = new Set()
function warnMissingOnce(key) {
  if (warnedMissing.has(key)) return
  warnedMissing.add(key)
  console.warn(`[i18n] missing translation: ${key}`)
}

i18n.use(initReactI18next).init({
  resources,
  lng: storedLanguage(),
  fallbackLng: DEFAULT_LANG,
  supportedLngs: SUPPORTED_LANGS,
  ns: NAMESPACES,
  defaultNS: 'common',
  initAsync: false,
  interpolation: { escapeValue: false }, // React tu escape khi render
  returnEmptyString: false,
  react: { useSuspense: false },
  saveMissing: DEV,
  missingKeyHandler: DEV
    ? (lngs, ns, key) => console.error(`[i18n] missing key "${ns}:${key}" (${lngs.join(', ')})`)
    : undefined,
  // Production: khong lo khoa tho (vd "football:standings.col_points") ra giao dien, nhung bao mot lan tren console
  // defaultValue (vd ma trang thai tu API) duoc giu; khong co thi chuoi rong
  parseMissingKeyHandler: DEV ? undefined : (key, defaultValue) => {
    warnMissingOnce(key)
    return typeof defaultValue === 'string' && defaultValue !== key ? defaultValue : ''
  },
})

applyLanguage(i18n.resolvedLanguage || DEFAULT_LANG)
i18n.on('languageChanged', (lng) => applyLanguage(lng))

export default i18n
