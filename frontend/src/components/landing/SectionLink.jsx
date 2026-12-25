import { Icon } from '../icons'

/** Loi vao man hinh that cua app o cuoi moi phan gioi thieu. */
export default function SectionLink({ children, onClick }) {
  return (
    <button type="button" className="ft-land-more" onClick={onClick}>
      {children}
      <Icon name="chevron-right" size={18} />
    </button>
  )
}
