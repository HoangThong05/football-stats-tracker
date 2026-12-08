import { Icon } from './icons'

/**
 * Trang thai rong dung chung cho cac man hinh du lieu (Phase 3): icon SVG + mot cau giai thich.
 * Thay cho alert xam + emoji. Khong phai loi -> khong dung mau do, khong role="alert".
 */
export default function EmptyState({ icon = 'calendar', children }) {
  return (
    <div className="ft-empty-state">
      <Icon name={icon} size={22} className="ft-empty-state-icon" />
      <div className="ft-empty-state-text">{children}</div>
    </div>
  )
}
