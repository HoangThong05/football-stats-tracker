import { useTranslation } from 'react-i18next'
import { formatKickoff, shortTeamName } from '../utils'
import { Icon } from './icons'

/*
 * Ket qua cham diem doc tu so diem backend tra ve (KHONG tinh lai):
 * 3 hoac 6 (x2) = dung ti so · 1 hoac 2 (x2) = dung ket qua · 0 = truot · null = chua cham.
 * Giong het quy uoc mau cu (pointsBadgeClass).
 */
export function outcomeOf(points) {
  if (points == null) return null
  if (points === 3 || points === 6) return 'exact'
  if (points === 1 || points === 2) return 'outcome'
  return 'miss'
}

/** Mot dong lich su du doan (trang Lich su va trang gioi thieu). item = phan tu cua /predictions/mine. */
export default function PredictionHistoryRow({ item: h }) {
  const { t, i18n: { language: lang } } = useTranslation()
  const o = outcomeOf(h.points)
  const pending = h.points == null
  const past = new Date(h.utcDate) < new Date()
  const doubled = h.points === 2 || h.points === 6
  return (
    <li className={`ft-myp-row is-${o || (past ? 'awaiting' : 'upcoming')}`}>
      <div className="ft-myp-meta" data-league={h.competition}>
        <span className="ft-myp-comp">{h.competition}</span>
        <span className="ft-myp-date">{formatKickoff(h.utcDate, lang)}</span>
      </div>

      <div className="ft-myp-team ft-myp-home">
        <span className="ft-myp-name" title={h.homeTeam}>{shortTeamName(h.homeTeam)}</span>
        {h.homeCrest
          ? <img src={h.homeCrest} alt="" width="22" height="22" loading="lazy" />
          : <Icon name="shield" size={18} className="ft-crest-empty" />}
      </div>

      <div className="ft-myp-scores">
        <span className="ft-myp-score is-guess" title={t('predictions:myp.your_guess')}>
          <span className="ft-myp-score-label">{t('predictions:myp.your_guess')}</span>
          <span className="ft-myp-score-num">
            {h.predictedHomeScore}–{h.predictedAwayScore}
          </span>
        </span>
        {pending ? (
          /* Chua co ket qua: o "Ket qua" net dut giu cho -> moi dong thang cot */
          <span className="ft-myp-score is-actual is-empty" aria-hidden="true">
            <span className="ft-myp-score-label">{t('predictions:myp.result_prefix')}</span>
            <span className="ft-myp-score-num">–</span>
          </span>
        ) : (
          <span className="ft-myp-score is-actual" title={t('predictions:myp.result_prefix')}>
            <span className="ft-myp-score-label">{t('predictions:myp.result_prefix')}</span>
            <span className="ft-myp-score-num">
              {h.actualHomeScore}–{h.actualAwayScore}
            </span>
          </span>
        )}
      </div>

      <div className="ft-myp-team ft-myp-away">
        {h.awayCrest
          ? <img src={h.awayCrest} alt="" width="22" height="22" loading="lazy" />
          : <Icon name="shield" size={18} className="ft-crest-empty" />}
        <span className="ft-myp-name" title={h.awayTeam}>{shortTeamName(h.awayTeam)}</span>
      </div>

      <div className="ft-myp-result">
        {pending ? (
          // Da qua gio nhung chua cham diem -> tran chua duoc dong bo ket qua
          // (vd dong bo tung chet luc het quota). Job sua tran cu se cham bu.
          <span className="ft-pstatus is-none ft-myp-pending">
            <Icon name="history" size={13} />
            {past ? t('predictions:myp.awaiting_result') : t('predictions:myp.not_played')}
          </span>
        ) : (
          <>
            <span className={`ft-myp-points is-${o}`}>
              <Icon name={o === 'exact' ? 'target' : o === 'outcome' ? 'check' : 'close'} size={14} />
              +{h.points} <small>{t('predictions:myp.points_suffix')}</small>
              {/* x2 nam ngay trong chip diem (diem da nhan doi) */}
              {doubled && (
                <span className="ft-x2-chip ft-myp-x2" title={t('predictions:x2.earned')}>{t('predictions:x2.mark')}</span>
              )}
            </span>
            <span className="ft-myp-outcome">{t(`predictions:myp.stat_${o}`)}</span>
          </>
        )}
      </div>
    </li>
  )
}
