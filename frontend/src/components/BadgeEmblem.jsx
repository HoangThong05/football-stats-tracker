import { BADGE_META } from '../constants'
import { Icon } from './icons'

/**
 * Khien huy hieu thanh tich (Phase 8 Package 3) - mot hinh dang chung cho moi huy hieu: luc giac vien vang khi da dat,
 * vien xam + icon mo khi chua dat. Icon SVG theo BADGE_META[code].glyph (khong dung emoji).
 * Chi trang tri (aria-hidden): ten huy hieu luon nam canh hoac trong title cua phan tu cha.
 *
 * @param size   be rong (px); chieu cao tu tinh theo ty le khien
 * @param earned false = chua mo khoa
 */
export default function BadgeEmblem({ code, size = 44, earned = true, className = '' }) {
  const meta = BADGE_META[code]
  if (!meta) return null
  return (
    <span
      className={`ft-emblem${earned ? ' is-earned' : ' is-locked'}${className ? ` ${className}` : ''}`}
      style={{ '--ft-emblem-size': `${size}px` }}
      aria-hidden="true"
    >
      <svg className="ft-emblem-shape" viewBox="0 0 48 52" focusable="false">
        <path className="ft-emblem-rim" d="M24 1.5 45 13.25v25.5L24 50.5 3 38.75v-25.5z" />
        <path className="ft-emblem-core" d="M24 7 40 16v20L24 45 8 36V16z" />
      </svg>
      <Icon name={meta.glyph} size={Math.max(10, Math.round(size * 0.44))} />
    </span>
  )
}
