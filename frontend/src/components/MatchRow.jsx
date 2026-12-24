import { shortTeamName } from '../utils'
import { useTranslation } from 'react-i18next'
import { StatusChip, statusKind } from './MatchStatus'
import { formatDate, formatTime } from '../i18n/format'

/** Gio bong lan theo gio may nguoi dung (HH:mm). */
export function kickoffTime(utcDate, lang) {
  return formatTime(new Date(utcDate), lang, { hour: '2-digit', minute: '2-digit' })
}

/**
 * Mot tran dau kieu bang dien (Phase 8 Package 2) - dung chung cho Hom nay, Lich thi dau / Ket qua, trang doi.
 *
 * Bo cuc DOI XUNG: [phu trai] chu nha | khoi giua (ty so / gio) | khach [phu phai]. Hai cot phu luon cung be rong
 * -> ty so nam dung giua hang du ten doi dai ngan the nao. Trang thai (dang da / nghi / KT / hoan...) nam NGAY DUOI
 * ty so, khong o cot rieng. Ten doi toi da 2 dong (khong cat "..." mat ten). Tren dien thoai: logo tren, ten duoi.
 *
 * Chi hien thi - khong doi du lieu, khong goi API. Moi tran la mot <button> that, van goi onSelect(m.id) nhu cu.
 *
 * @param showScore  tab Ket qua / ngay da qua: hien ty so tran da xong (dang da / nghi luon hien ty so)
 * @param hide       cac "kind" trang thai khong can ghi o man hinh nay (vd 'ft' o tab Ket qua)
 * @param ftTime     tran da xong: ghi gio da duoi ty so (tab Ket qua)
 * @param showDate   ghi ngay (thu + ngay/thang) duoi ty so khi khong co chip trang thai (danh sach nhieu ngay);
 *                   'year' = kem nam (lich su doi dau nhieu mua)
 * @param lead       noi dung cot phu trai (vd sao doi theo doi); outcome: 'W' | 'D' | 'L' o cot phu phai
 */
export default function MatchRow({ match: m, showScore = true, hide = [], ftTime = false, showDate = false, lead = null, outcome = null, onSelect }) {
  const { t, i18n: { language: lang } } = useTranslation()
  const kind = statusKind(m.status)
  const hasScore = m.homeScore != null && m.awayScore != null
  const scoreShown = hasScore && (showScore || kind === 'live' || kind === 'break')
  const time = kickoffTime(m.utcDate, lang)
  const chip = <StatusChip status={m.status} hide={hide} />
  const outcomeLabel = outcome
    ? t(`football:standings.form_${outcome === 'W' ? 'win' : outcome === 'D' ? 'draw' : 'loss'}`)
    : null

  // Khong co hanh dong (vd lich su doi dau) -> hang tinh, khong phai nut "chet"
  const Tag = onSelect ? 'button' : 'div'
  const action = onSelect ? { type: 'button', onClick: () => onSelect(m.id) } : {}

  return (
    <Tag className={`ft-mrow is-${kind}${onSelect ? '' : ' is-static'}`} {...action}>
      <span className="ft-mrow-side" aria-hidden={lead ? undefined : 'true'}>{lead}</span>

      <span className="ft-mrow-team is-home">
        <span className="ft-mrow-name" title={m.homeTeam}>{shortTeamName(m.homeTeam)}</span>
        <span className="ft-mrow-crest">
          {m.homeCrest && <img src={m.homeCrest} alt="" width="28" height="28" loading="lazy" decoding="async" />}
        </span>
      </span>

      <span className="ft-mrow-center">
        {scoreShown ? (
          <span className="ft-mrow-score ft-num">
            <span>{m.homeScore}</span>
            <span className="ft-mrow-sep" aria-hidden="true">–</span>
            <span>{m.awayScore}</span>
          </span>
        ) : (
          <span className="ft-mrow-score is-kickoff ft-num">
            <span className="visually-hidden">{t('football:match.kickoff_at')} </span>
            {time}
          </span>
        )}
        {StatusChipVisible(m.status, hide) ? (
          <span className="ft-mrow-status">{chip}</span>
        ) : showDate ? (
          <span className="ft-mrow-status ft-mrow-time ft-num">
            {formatDate(new Date(m.utcDate), lang, showDate === 'year'
              ? { day: '2-digit', month: '2-digit', year: 'numeric' }
              : { weekday: 'short', day: '2-digit', month: '2-digit' })}
          </span>
        ) : scoreShown && kind === 'ft' && ftTime ? (
          <span className="ft-mrow-status ft-mrow-time ft-num">{time}</span>
        ) : null}
      </span>

      <span className="ft-mrow-team is-away">
        <span className="ft-mrow-crest">
          {m.awayCrest && <img src={m.awayCrest} alt="" width="28" height="28" loading="lazy" decoding="async" />}
        </span>
        <span className="ft-mrow-name" title={m.awayTeam}>{shortTeamName(m.awayTeam)}</span>
      </span>

      <span className="ft-mrow-side">
        {outcome && (
          <span className={`ft-form-dot ft-form-${outcome.toLowerCase()}`} title={outcomeLabel}>
            {outcomeLabel.charAt(0)}
          </span>
        )}
      </span>
    </Tag>
  )
}

/** Cung luat voi StatusChip: chip co hien o man hinh nay khong (de khong ve the rong). */
function StatusChipVisible(status, hide) {
  const kind = statusKind(status)
  if (kind === 'scheduled') return false
  return !(hide.includes(kind) && status !== 'AWARDED')
}
