import { useTranslation } from 'react-i18next'
import { formatShortDateTime, formatTime } from '../i18n/format'
import { Icon } from './icons'

/**
 * Dong nho "Cap nhat luc HH:mm" duoi noi dung.
 *
 * Backend cache 30 phut nen so lieu co the tre toi nua tieng. Khong noi ra thi nguoi
 * dung so ti so voi TV thay lech va tuong web hong; noi ra thi ho biet ngay ly do.
 *
 * Moc thoi gian la luc THUC SU goi nguon du lieu (backend gan vao header
 * X-Data-Fetched-At), khong phai luc trang duoc tai - hai thu nay lech nhau dung
 * bang tuoi cua cache.
 */
export default function DataFreshness({ fetchedAt }) {
  const { t, i18n: { language: lang } } = useTranslation()

  if (!fetchedAt) return null

  const at = new Date(fetchedAt)
  if (Number.isNaN(at.getTime())) return null

  const minutesAgo = Math.max(0, Math.floor((Date.now() - at.getTime()) / 60000))

  const clock = formatTime(at, lang, {
    hour: '2-digit',
    minute: '2-digit',
  })

  return (
    <p className="ft-freshness">
      {t('common:freshness.updated_at')} {clock}
      {/* Duoi 1 phut thi "0 phut truoc" nghe ngo ngan, noi thang la vua xong */}
      <span className="ft-freshness-ago">
        {minutesAgo < 1
          ? ` · ${t('common:freshness.just_now')}`
          : ` · ${minutesAgo} ${t('common:freshness.minutes_ago')}`}
      </span>
    </p>
  )
}

/** Dong ghi chu TREN noi dung khi backend phai dung ban luu cu (het luot goi nguon): noi ro du lieu cua luc nao. */
export function StaleNote({ fetchedAt }) {
  const { t, i18n: { language: lang } } = useTranslation()
  const at = new Date(fetchedAt)
  if (!fetchedAt || Number.isNaN(at.getTime())) return null

  return (
    <p className="ft-stale-note" role="status">
      <Icon name="history" size={16} />
      <span>{t('common:freshness.stale', { time: formatShortDateTime(at, lang) })}</span>
    </p>
  )
}
