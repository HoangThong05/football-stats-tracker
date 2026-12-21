import { useTranslation } from '../i18n'

/**
 * Dai so lieu tom tat, nam trong the dau trang Ho so.
 *
 * @param rows danh sach /predictions/mine ma trang Ho so da tai - khong tu goi API (F-69).
 * Chua du doan tran nao thi khong hien gi ca, tranh mot hang toan so 0.
 *
 * Khong tu boc .ft-card: no la mot dai nam BEN TRONG the ho so, khong phai the rieng.
 */
export default function ProfileStats({ rows }) {
  const { t } = useTranslation()

  if (rows.length === 0) return null

  const scored = rows.filter((r) => r.points != null)
  const points = scored.reduce((sum, r) => sum + r.points, 0)
  // x2: trung ti so co the la 3 hoac 6 diem -> dem ca hai, khong chi === 3
  const exact = scored.filter((r) => r.points === 3 || r.points === 6).length
  // Ti le "co diem", khong phai ti le trung ti so - gom ca doan dung thang/hoa/thua
  const hits = scored.filter((r) => r.points > 0).length
  const hitRate = scored.length ? Math.round((hits / scored.length) * 100) : 0

  const cell = (label, value, note, key) => (
    <div className={`ft-profile-stat${key ? ' is-key' : ''}`}>
      <span className="ft-num fw-bold">{value}</span>
      <span className="ft-profile-stat-label">{label}</span>
      {note && <span className="ft-profile-stat-note">{note}</span>}
    </div>
  )

  return (
    <div className="ft-profile-stats">
      {cell(t('stats_points'), points, null, true)}
      {cell(t('stats_predicted'), rows.length)}
      {cell(t('stats_exact'), exact)}
      {/* Mau so = dung tap du doan da cham dung de tinh ti le; chua cham tran nao -> "—" thay vi 0% */}
      {scored.length
        ? cell(t('stats_hit_rate'), `${hitRate}%`, t('stats_sample').replace('{hit}', hits).replace('{n}', scored.length))
        : cell(t('stats_hit_rate'), '—', t('stats_sample_none'))}
    </div>
  )
}
