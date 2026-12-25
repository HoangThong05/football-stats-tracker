import { infoPath } from '../infoPages'

/** Lien ket that toi trang thong tin (mo the moi, sao chep duoc); bam thuong thi chuyen trang ngay trong app, khong tai lai. */
export default function InfoLink({ page, onOpen, children, ...rest }) {
  const handleClick = (e) => {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
    e.preventDefault()
    onOpen(page)
  }
  return <a href={infoPath(page)} onClick={handleClick} {...rest}>{children}</a>
}
