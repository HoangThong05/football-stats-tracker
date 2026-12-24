/*
 * Dinh dang ngay / gio / so theo ngon ngu - mot cho duy nhat chon locale (Localization Upgrade Step 2).
 *
 * Giu NGUYEN ket qua hien thi cu: cac ham goi dung Date.prototype.toLocale*String / Intl voi cung locale va cung
 * options nhu truoc (vi -> 'vi-VN', en -> 'en-GB'), khong doi mui gio, khong doi cach hieu gio bong lan.
 * Ngay + gio ngan dung formatShortDateTime (Step 3, L-05).
 */

/** 'vi' -> 'vi-VN', 'en' -> 'en-GB' (quy uoc hien co). */
export function localeOf(lang) {
  return lang === 'en' ? 'en-GB' : 'vi-VN'
}

/** Nhu date.toLocaleDateString(locale, options). */
export function formatDate(value, lang, options) {
  return new Date(value).toLocaleDateString(localeOf(lang), options)
}

/** Nhu date.toLocaleTimeString(locale, options). */
export function formatTime(value, lang, options) {
  return new Date(value).toLocaleTimeString(localeOf(lang), options)
}

/** Nhu date.toLocaleString(locale, options). */
export function formatDateTime(value, lang, options) {
  return new Date(value).toLocaleString(localeOf(lang), options)
}

/**
 * Ngay + gio ngan, nhat quan voi phan con lai cua app (L-05): vi "16:27 23/12", en "23/12, 16:27".
 * Intl cua vi-VN tra "16:27 23-12" khi co gio ma khong co nam (dau gach ngang khac moi cho khac) -> ghep lai
 * tu formatToParts, cung mui gio va cung gia tri, chi thong nhat dau phan cach.
 */
export function formatShortDateTime(value, lang) {
  const parts = Object.fromEntries(new Intl.DateTimeFormat(localeOf(lang), {
    day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(new Date(value)).map((p) => [p.type, p.value]))
  const date = `${parts.day}/${parts.month}`
  const time = `${parts.hour}:${parts.minute}`
  return lang === 'en' ? `${date}, ${time}` : `${time} ${date}`
}

/** So theo locale (dau phan cach hang nghin / thap phan). */
export function formatNumber(value, lang, options) {
  return new Intl.NumberFormat(localeOf(lang), options).format(value)
}

/** Intl.RelativeTimeFormat san dung cho Step 3 (chua thay the chuoi "x phut truoc" hien co). */
export function formatRelative(value, unit, lang, options = { numeric: 'auto' }) {
  return new Intl.RelativeTimeFormat(localeOf(lang), options).format(value, unit)
}
