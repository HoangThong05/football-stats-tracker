/*
 * Avatar cau thu KHONG dung anh (Phase 3).
 *
 * football-data.org khong co anh cau thu, goi mien phi API-Football cung khong -> hien chu cai
 * dau trong o co dinh, nen trung tinh (khong tu sinh mau theo ten nhu Avatar nguoi dung, tranh
 * mau chu kem tuong phan - F-14). Kich thuoc co dinh -> khong xo lech hang khi sau nay co anh.
 *
 * data-player-id giu lai ma cau thu cua nguon du lieu de Phase 7 (anh co ban quyen) gan anh
 * vao dung nguoi ma khong phai sua bo cuc.
 */
function initialsOf(name) {
  const parts = String(name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
  if (parts.length === 0) return '?'
  const first = parts[0].charAt(0)
  const last = parts.length > 1 ? parts[parts.length - 1].charAt(0) : ''
  return (first + last).toUpperCase()
}

export default function PlayerAvatar({ name, playerId, size = 34 }) {
  return (
    <span
      className="ft-pavatar"
      style={{ '--ft-avatar-size': `${size}px` }}
      data-player-id={playerId ?? undefined}
      aria-hidden="true"
    >
      {initialsOf(name)}
    </span>
  )
}
