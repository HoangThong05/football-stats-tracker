/*
 * Cac trang thong tin (LP-04): moi trang mot duong dan rieng, nam sau cong bao tri nhu trang gioi thieu.
 * Rieng bon trang phap ly (LEGAL_PAGES) doc duoc ca khi bao tri / may chu loi.
 * Dung chung cho entry.js (doc URL), chan trang va InfoPage. Noi dung: components/info/infoContent.js.
 */
export const SUPPORT_EMAIL = 'footballstatstracker@gmail.com'

export const INFO_GROUPS = [
  {
    titleKey: 'common:footer.group_info',
    pages: [
      { key: 'about', labelKey: 'common:footer.about' },
      { key: 'author', labelKey: 'common:footer.author' },
      { key: 'data-sources', labelKey: 'common:footer.data_sources' },
      { key: 'credits', labelKey: 'common:footer.credits' },
      { key: 'contact', labelKey: 'common:footer.contact' },
    ],
  },
  {
    titleKey: 'common:footer.group_legal',
    pages: [
      { key: 'terms', labelKey: 'common:footer.terms' },
      { key: 'privacy', labelKey: 'common:footer.privacy' },
      { key: 'guidelines', labelKey: 'common:footer.guidelines' },
      { key: 'disclaimer', labelKey: 'common:footer.disclaimer' },
    ],
  },
]

const LEGAL_PAGES = ['terms', 'privacy', 'guidelines', 'disclaimer']

/** Trang phap ly: noi dung tinh, khong phu thuoc cong bao tri. */
export const isLegalPage = (key) => LEGAL_PAGES.includes(key)

export const INFO_PAGES = INFO_GROUPS.flatMap((g) => g.pages)

export const infoPath = (key) => `/${key}`

/** '/privacy' -> 'privacy'; duong dan khac -> null */
export function infoPageFromPath(pathname = window.location.pathname) {
  const key = pathname.replace(/^\/+|\/+$/g, '')
  return INFO_PAGES.some((p) => p.key === key) ? key : null
}
