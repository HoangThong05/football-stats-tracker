/*
 * Dinh dang ngay / gio / so theo ngon ngu - mot cho duy nhat chon locale (Localization Upgrade Step 2).
 *
 * Giu NGUYEN ket qua hien thi cu: cac ham goi dung Date.prototype.toLocale*String / Intl voi cung locale va cung
 * options nhu truoc (vi -> 'vi-VN', en -> 'en-GB'), khong doi mui gio, khong doi cach hieu gio bong lan.
 * Cac diem chua nhat quan (vd "16:27 23-12" o tieng Viet) duoc ghi lai cho Step 3, KHONG sua o day.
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

/** So theo locale (dau phan cach hang nghin / thap phan). */
export function formatNumber(value, lang, options) {
  return new Intl.NumberFormat(localeOf(lang), options).format(value)
}

/** Intl.RelativeTimeFormat san dung cho Step 3 (chua thay the chuoi "x phut truoc" hien co). */
export function formatRelative(value, unit, lang, options = { numeric: 'auto' }) {
  return new Intl.RelativeTimeFormat(localeOf(lang), options).format(value, unit)
}
