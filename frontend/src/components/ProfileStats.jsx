import { useTranslation } from 'react-i18next'

/**
 * Bon so lieu chinh duoi phan danh tinh, chung cho ho so cua minh va ho so nguoi khac.
 *
 * @param pending so du doan dang cho, chi biet o ho so cua minh. Bo trong = ho so nguoi khac: chi dem du doan da cham.
 * Chua co gi de ke thi khong hien, tranh mot hang toan so 0.
 */
export default function ProfileStats({ summary, pending }) {
  const { t } = useTranslation()
  const { settled, correct } = summary
  if (settled + (pending ?? 0) === 0) return null

  const cell = (label, value, note, key) => (
    <div className={`ft-profile-stat${key ? ' is-key' : ''}`}>
      <dt className="ft-profile-stat-label">{label}</dt>
      <dd className="ft-num">{value}</dd>
      {note && <dd className="ft-profile-stat-note">{note}</dd>}
    </div>
  )

  const predictedNote = pending == null ? t('predictions:stats.settled_only')
    : pending > 0 ? t('predictions:stats.pending', { count: pending }) : null

  return (
    <dl className="ft-profile-stats">
      {cell(t('predictions:stats.points'), summary.awardedPoints, null, true)}
      {cell(t('predictions:stats.predicted'), settled + (pending ?? 0), predictedNote)}
      {cell(t('predictions:stats.exact'), summary.exact)}
      {/* Mau so = du doan da cham; chua cham tran nao -> "—" thay vi 0% */}
      {settled
        ? cell(t('predictions:stats.hit_rate'), `${Math.round((correct / settled) * 100)}%`, t('predictions:stats.sample', { hit: correct, n: settled }))
        : cell(t('predictions:stats.hit_rate'), '—', t('predictions:stats.sample_none'))}
    </dl>
  )
}
