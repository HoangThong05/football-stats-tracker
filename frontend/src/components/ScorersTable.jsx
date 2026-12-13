import { shortTeamName } from '../utils'
import { useTranslation } from '../i18n'
import EmptyState from './EmptyState'
import PlayerAvatar, { PhotoCredits } from './PlayerAvatar'
import { Icon } from './icons'

/**
 * Vua pha luoi (Phase 3).
 *
 * Thu tu uu tien: hang -> cau thu -> BAN THANG (so lon, thanh mo so voi nguoi dan dau) ->
 * kien tao. Chi dung du lieu backend tra ve (ScorerDto). Anh cau thu (Phase 7): PlayerAvatar tu tra anh
 * Commons da xac minh theo playerId, khong co -> chu cai; o co dinh kich thuoc nen hang khong doi chieu cao.
 *
 * Man hinh hep: an cot Doi va So tran, dua logo + ten doi xuong duoi ten cau thu -> bang vua
 * 360px, khong phai cuon ngang, cot Ban thang luon nhin thay.
 */
export default function ScorersTable({ scorers, onSelectTeam }) {
  const { t } = useTranslation()

  if (scorers.length === 0) {
    return <EmptyState icon="trophy">{t('scorers_empty')}</EmptyState>
  }

  const maxGoals = scorers.reduce((max, s) => Math.max(max, s.goals ?? 0), 0)

  const teamButton = (s, compact) => (
    <button
      type="button"
      className={compact ? 'ft-team-link ft-team-link-sm' : 'ft-team-link'}
      onClick={() => onSelectTeam(s.teamId)}
      title={s.teamName}
    >
      {s.teamCrest && (
        <img src={s.teamCrest} alt="" width={compact ? 16 : 22} height={compact ? 16 : 22} loading="lazy" />
      )}
      <span>{shortTeamName(s.teamName)}</span>
    </button>
  )

  return (
    <>
      <div className="ft-card table-responsive ft-sticky-head">
        <table className="table align-middle mb-0 ft-scorers">
          <caption className="visually-hidden">{t('view_scorers')}</caption>
          <thead>
            <tr>
              <th scope="col" className="ft-col-pos">{t('scorers_col_rank')}</th>
              <th scope="col">{t('scorers_col_player')}</th>
              <th scope="col" className="ft-col-club">{t('scorers_col_team')}</th>
              <th scope="col" className="text-center ft-col-num ft-col-played">{t('scorers_col_played')}</th>
              <th scope="col" className="text-center ft-col-goals">{t('scorers_col_goals')}</th>
              <th scope="col" className="text-center ft-col-num">
                <abbr title={t('scorers_col_assists')}>{t('scorers_col_assists_short')}</abbr>
              </th>
            </tr>
          </thead>
          <tbody className="ft-stagger">
            {scorers.map((s) => (
              <tr key={s.playerId} className={s.rank <= 3 ? `ft-scorer-top ft-scorer-top-${s.rank}` : undefined}>
                <td className="ft-col-pos">
                  <span className="ft-pos-wrap">
                    <span className="ft-pos">{s.rank}</span>
                    {s.rank <= 3 && <Icon name="medal" size={18} className={`ft-medal ft-medal-${s.rank}`} />}
                  </span>
                </td>
                <td>
                  <div className="ft-player-line">
                    <PlayerAvatar name={s.playerName} playerId={s.playerId} />
                    <div className="ft-player-text">
                      <div className="ft-player-name">{s.playerName}</div>
                      <div className="ft-player-sub">
                        {s.nationality && <span>{s.nationality}</span>}
                        {/* Man hinh hep: doi nam ngay duoi ten (cot Doi bi an) */}
                        <span className="ft-player-club-sm">{teamButton(s, true)}</span>
                      </div>
                    </div>
                  </div>
                </td>
                <td className="ft-col-club">{teamButton(s, false)}</td>
                <td className="text-center ft-num ft-col-num ft-col-played">{s.playedMatches ?? '—'}</td>
                <td
                  className="text-center ft-col-goals"
                  style={{ '--ft-goals-ratio': maxGoals && s.goals != null ? s.goals / maxGoals : 0 }}
                >
                  <span className="ft-goals">{s.goals ?? '—'}</span>
                </td>
                <td className="text-center ft-num ft-col-num">{s.assists ?? '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <PhotoCredits players={scorers.map((s) => ({ id: s.playerId, name: s.playerName }))} />
    </>
  )
}
