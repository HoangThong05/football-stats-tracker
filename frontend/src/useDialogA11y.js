import { useEffect, useRef } from 'react'

/*
 * Nen tang tro nang dung chung cho moi hop thoai/lop phu (Phase 2I).
 *
 * Truoc day moi hop thoai tu bat Esc va tu khoa cuon trang rieng: mo hai cai chong nhau
 * thi mot lan Esc dong ca hai, dong cai tren la trang da cuon lai duoc du cai duoi con mo,
 * va focus ban phim thi lot ra trang phia sau.
 *
 * Hook nay giu MOT ngan xep hop thoai dang mo:
 * - Esc chi dong hop thoai TREN CUNG (va khong lot xuong cac phim tat khac).
 * - Tab / Shift+Tab xoay vong trong hop thoai tren cung.
 * - Khoa cuon trang theo bo dem: chi mo lai khi hop thoai CUOI CUNG dong.
 * - Mo: dua focus vao trong (o nhap dau tien neu co). Dong: tra focus ve nut da mo no,
 *   neu nut do con tren trang va dang hien.
 *
 * Chi dieu khien focus/phim/cuon - khong dong vao viec hop thoai lam gi (gui form, dang nhap...).
 */
const stack = []
let lockCount = 0
let savedOverflow = ''

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), iframe, [tabindex]:not([tabindex="-1"])'

function visible(el) {
  return el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden'
}

function focusables(node) {
  return [...node.querySelectorAll(FOCUSABLE)].filter(visible)
}

/**
 * @param {object} opts
 * @param {boolean} [opts.open=true]   hop thoai dang mo (cho component luon mount nhu ConfirmDialog)
 * @param {() => void} opts.onClose    dong hop thoai (Esc)
 * @param {string} [opts.initialFocus] selector phan tu nhan focus dau tien
 * @param {boolean} [opts.closeOnEscape=true]
 * @returns ref gan vao phan tu goc cua hop thoai (khung chua noi dung)
 */
export function useDialogA11y({ open = true, onClose, initialFocus, closeOnEscape = true } = {}) {
  const ref = useRef(null)
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose
  const escRef = useRef(closeOnEscape)
  escRef.current = closeOnEscape

  /*
   * Nut da mo hop thoai phai chup NGAY LUC RENDER (truoc commit): o nhap co autoFocus ben
   * trong (vd email dang nhap) duoc React focus trong luc commit, TRUOC khi effect chay -
   * doi den effect moi doc activeElement thi "nut mo" lai la chinh o email, dong hop thoai
   * xong focus roi ve <body>. Chi doc DOM, khong ghi gi.
   */
  const openerRef = useRef(null)
  const wasOpenRef = useRef(false)
  if (open && !wasOpenRef.current && typeof document !== 'undefined') {
    openerRef.current = document.activeElement
  }
  wasOpenRef.current = open

  useEffect(() => {
    if (!open) return undefined
    const node = ref.current
    if (!node) return undefined

    const captured = openerRef.current
    const opener = captured && !node.contains(captured) ? captured : document.activeElement
    const entry = { node }
    stack.push(entry)
    const isTop = () => stack[stack.length - 1] === entry

    if (lockCount === 0) {
      savedOverflow = document.body.style.overflow
      document.body.style.overflow = 'hidden'
    }
    lockCount += 1

    const focusInitial = () => {
      const preferred = initialFocus ? node.querySelector(initialFocus) : null
      const target = (preferred && visible(preferred) ? preferred : null) || focusables(node)[0] || node
      if (target === node && !node.hasAttribute('tabindex')) node.setAttribute('tabindex', '-1')
      target.focus({ preventScroll: true })
    }
    // Con ben trong da tu dat focus (vd autoFocus o o email) -> ton trong, khong giat lai
    if (!node.contains(document.activeElement)) focusInitial()

    const onKey = (e) => {
      if (!isTop()) return
      if (e.key === 'Escape') {
        if (!escRef.current) return
        e.stopPropagation()
        e.preventDefault()
        onCloseRef.current?.()
        return
      }
      if (e.key !== 'Tab') return
      const items = focusables(node)
      if (items.length === 0) {
        e.preventDefault()
        node.focus({ preventScroll: true })
        return
      }
      const first = items[0]
      const last = items[items.length - 1]
      const active = document.activeElement
      if (e.shiftKey && (active === first || !node.contains(active))) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && (active === last || !node.contains(active))) {
        e.preventDefault()
        first.focus()
      }
    }

    // Focus lot ra phan trang phia sau (vd bam chuot len vung ngoai) -> keo ve hop thoai.
    // Chi xet phan tu trong #root: popup/iframe cua Google dang nhap gan vao <body> nen khong bi giat.
    const onFocusIn = (e) => {
      if (!isTop()) return
      const root = document.getElementById('root')
      if (root && root.contains(e.target) && !node.contains(e.target)) focusInitial()
    }

    // capture o window: Esc duoc xu ly truoc moi phim tat khac cua trang
    window.addEventListener('keydown', onKey, true)
    document.addEventListener('focusin', onFocusIn)

    return () => {
      window.removeEventListener('keydown', onKey, true)
      document.removeEventListener('focusin', onFocusIn)
      const i = stack.indexOf(entry)
      if (i >= 0) stack.splice(i, 1)
      lockCount = Math.max(0, lockCount - 1)
      if (lockCount === 0) document.body.style.overflow = savedOverflow
      // Tra focus ve nut da mo - chi khi no con tren trang va dang hien
      if (
        opener instanceof HTMLElement &&
        opener !== document.body &&
        opener.isConnected &&
        visible(opener)
      ) {
        opener.focus({ preventScroll: true })
      } else if (stack.length > 0) {
        const top = stack[stack.length - 1].node
        if (!top.contains(document.activeElement)) focusables(top)[0]?.focus({ preventScroll: true })
      }
    }
    // Chi chay lai khi mo/dong - doi onClose (ham viet thang trong JSX) khong lam mat focus
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  return ref
}
