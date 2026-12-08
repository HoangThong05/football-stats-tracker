/*
 * Phim tat chung cho cac menu tha xuong tren header (tai khoan, tuy chon hien thi, chuong).
 *
 * - Esc: dong menu va tra focus ve nut mo menu (khong de focus "roi" ra body).
 * - Mui ten len/xuong, Home/End: di chuyen giua cac nut trong bang menu.
 *
 * Chi dieu khien FOCUS, khong dong vao viec menu lam gi khi bam.
 *
 * @param {KeyboardEvent} e
 * @param {{ open: boolean, close: () => void, trigger: HTMLElement|null, panel: HTMLElement|null }} ctx
 */
export function handleMenuKeys(e, { open, close, trigger, panel }) {
  if (!open) return
  if (e.key === 'Escape') {
    e.preventDefault()
    e.stopPropagation()
    close()
    trigger?.focus()
    return
  }
  if (!panel || !['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) return
  const items = [...panel.querySelectorAll('button:not([disabled]), a[href]')]
  if (items.length === 0) return
  e.preventDefault()
  const i = items.indexOf(document.activeElement)
  let next
  if (e.key === 'Home') next = 0
  else if (e.key === 'End') next = items.length - 1
  else if (e.key === 'ArrowDown') next = i < 0 ? 0 : (i + 1) % items.length
  else next = i < 0 ? items.length - 1 : (i - 1 + items.length) % items.length
  items[next].focus()
}
