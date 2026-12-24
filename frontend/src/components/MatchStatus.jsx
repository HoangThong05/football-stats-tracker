import { useTranslation } from 'react-i18next'

/*
 * Trang thai tran: MOT nguon duy nhat cho moi man hinh (thanh ty so, lich thi dau, ket qua).
 *
 * Truoc day thanh ty so ghi "NGHI" con danh sach tran ghi "Gio nghi giua hiep" cho cung mot
 * trang thai PAUSED (F-36). Gio moi noi deu doi chieu qua statusKind() + cung bo nhan.
 *
 * Chi hien thi - KHONG dung de quyet dinh nghiep vu. Tap "dang da" dung cho bang xep hang /
 * thanh ty so van la LIVE_STATUSES trong useLiveMatches.js (khong doi).
 *
 * PAUSED cua football-data.org = tran tam ngung (thuong la nghi giua hiep, nhung cung co the
 * la nghi truoc hiep phu / luan luu) -> nhan trung tinh "NGHI", khong khang dinh giua hiep.
 * Nguon du lieu goi mien phi khong co phut thi dau -> khong bao gio hien phut.
 */
export function statusKind(status) {
  switch (status) {
    case 'IN_PLAY':
    case 'LIVE':
    case 'EXTRA_TIME':
    case 'PENALTY_SHOOTOUT':
      return 'live'
    case 'PAUSED':
      return 'break'
    case 'FINISHED':
    case 'AWARDED':
      return 'ft'
    case 'POSTPONED':
    case 'SUSPENDED':
    case 'CANCELLED':
      return 'off'
    default:
      // SCHEDULED, TIMED, null, gia tri la -> coi nhu chua da
      return 'scheduled'
  }
}

/** Nhan ngan (in hoa, kieu bang dien) cho mot trang thai; null = khong can chip. */
export function statusShortKey(status) {
  const kind = statusKind(status)
  if (kind === 'live') return 'football:ticker.live'
  if (kind === 'break') return 'football:ticker.break'
  if (status === 'AWARDED') return 'football:status.short_AWARDED'
  if (kind === 'ft') return 'football:ticker.finished'
  if (kind === 'off') return `football:status.short_${status}`
  return null
}

/**
 * Chip trang thai. Chu + mau (khong chi dua vao mau). Tran chua da -> khong ve gi.
 *
 * @param {string} status    trang thai goc tu backend
 * @param {string} className them class (vd 'ft-ticker-status' cho thanh ty so)
 * @param {string[]} hide    cac "kind" khong can hien o man hinh nay (vd 'ft' o tab Ket qua)
 */
export function StatusChip({ status, className = 'ft-status', hide = [] }) {
  const { t } = useTranslation()
  const kind = statusKind(status)
  const key = statusShortKey(status)
  // AWARDED cung thuoc nhom "ft" nhung la truong hop dac biet -> luon hien
  if (!key || (hide.includes(kind) && status !== 'AWARDED')) return null
  return (
    <span className={`${className} is-${kind}`} title={t(`football:match.status_${status}`, { defaultValue: status })}>
      {kind === 'live' && <span className="ft-live-dot" aria-hidden="true" />}
      {t(key)}
    </span>
  )
}
