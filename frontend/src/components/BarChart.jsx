/**
 * Bieu do thanh NGANG bang HTML/CSS (khong dung thu vien ngoai).
 *
 * Nhan, gia tri va co mau nam san tren tung hang -> khong can tooltip (cam ung khong co hover), trinh doc man hinh
 * doc duoc nhu mot danh sach. Ranh thanh = `max`, nen 100% luon day ranh.
 * @param data [{ code, label, value, note }] - code: ma giai (mau nhan dien), note: vd "2/3 tran"
 */
export default function BarChart({ data, max, valueFormatter = (v) => v, ariaLabel }) {
  return (
    <ul className="ft-hbar" aria-label={ariaLabel}>
      {data.map((d) => (
        <li key={d.code} className="ft-hbar-row" data-league={d.code}>
          <span className="ft-hbar-label">{d.label}</span>
          <span className="ft-hbar-track" aria-hidden="true">
            <span className="ft-hbar-fill" style={{ width: `${(d.value / max) * 100}%` }} />
          </span>
          <span className="ft-hbar-value">
            <strong>{valueFormatter(d.value)}</strong> <small>{d.note}</small>
          </span>
        </li>
      ))}
    </ul>
  )
}
