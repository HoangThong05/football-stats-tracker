import { useEffect, useLayoutEffect, useRef } from 'react'

/*
 * Vi tri cuon khi doi man. App khong co router: moi man chi la state, va ca app cuon bang CUA SO (khung cuon rieng chi co o
 * khung chat va hop thoai) -> doi man ma khong lam gi thi man moi giu nguyen do cuon cua man cu.
 *
 * Man moi: ve dau trang. Quay lai (markBack truoc khi doi state): ve dung cho da roi di.
 */
const saved = new Map() // khoa man -> do cuon luc roi di
let lastY = 0 // do cuon truoc khi doi man: doc window.scrollY sau khi DOM doi thi co the da bi trinh duyet cat bot
let goingBack = false
let stopRestore = null

window.addEventListener('scroll', () => { lastY = window.scrollY }, { passive: true })

/** Goi ngay TRUOC khi doi state de quay lai man truoc. */
export function markBack() {
  goingBack = true
  setTimeout(() => { goingBack = false }) // bam ma man khong doi -> khong de danh cho lan chuyen sau
}

/** Dang quay lai man truoc? Chi dung luc man moi ve lan dau (vd chon lai tab cu). */
export const isGoingBack = () => goingBack

export const forgetScroll = (key) => saved.delete(key)

function put(top) {
  if (Math.abs(window.scrollY - top) > 1) window.scrollTo({ top, behavior: 'instant' })
  lastY = top
}

const USER_INPUT = ['touchstart', 'pointerdown', 'wheel', 'keydown']
const RESTORE_MS = 8000

/**
 * Man quay lai thuong phai tai lai du lieu: doi trang du cao (hoac het khung xuong) roi moi dat. ResizeObserver chay truoc khi
 * ve nen khong thay nhay. Nguoi dung cham / cuon / go phim -> thoi ngay, khong gianh cuon.
 */
function restore(y) {
  const root = document.documentElement
  const attempt = () => {
    const max = root.scrollHeight - root.clientHeight
    if (max >= y || !document.querySelector('.ft-skel')) put(Math.max(0, Math.min(y, max)))
  }
  put(0)
  attempt()
  const observer = new ResizeObserver(attempt)
  observer.observe(document.body)
  const timer = setTimeout(() => stopRestore?.(), RESTORE_MS)
  USER_INPUT.forEach((type) => window.addEventListener(type, stop, { passive: true }))
  function stop() {
    observer.disconnect()
    clearTimeout(timer)
    USER_INPUT.forEach((type) => window.removeEventListener(type, stop))
    stopRestore = null
  }
  stopRestore = stop
}

/** @param on false = van theo doi khoa nhung khong cuon (vd hai khung canh nhau tren man rong: doi cuoc chat khong phai doi man) */
export function useScreenScroll(key, on = true) {
  const last = useRef(key)
  useLayoutEffect(() => {
    if (last.current === key) return
    const from = last.current
    last.current = key
    const back = goingBack
    goingBack = false
    if (!on) return
    stopRestore?.()
    saved.set(from, lastY)
    const y = back ? saved.get(key) ?? 0 : 0
    if (y > 0) restore(y)
    else put(0)
  }, [key, on])
}

/**
 * Khung chat: luon o tin moi nhat cho toi khi nguoi dung tu cuon LEN doc tin cu; ve gan cuoi thi bam lai. Noi dung cao them (anh
 * tai xong) khong tinh la cuon len. Khung thap lai (ban phim ao, dong thong bao) van giu tin cuoi trong tam nhin.
 * @returns ref: dat .current = true de buoc ve tin cuoi o lan cap nhat ke tiep (vua gui tin)
 */
export function useStickToBottom(boxRef, deps, near = 80) {
  const stick = useRef(true)
  const last = useRef(0) // do cuon da biet gan nhat, ke ca lan tu cuon (su kien scroll den muon hon)

  // Nguoi dung vua cuon di dau?
  const check = (box) => {
    if (box.scrollHeight - box.scrollTop - box.clientHeight < near) stick.current = true
    else if (box.scrollTop < last.current) stick.current = false
    last.current = box.scrollTop
  }
  const follow = (box) => {
    if (box.scrollTop < last.current) check(box) // vua cuon len, su kien scroll chua toi
    if (!stick.current) return
    box.scrollTop = box.scrollHeight
    last.current = box.scrollTop
  }

  useLayoutEffect(() => {
    if (boxRef.current) follow(boxRef.current)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)

  useEffect(() => {
    const box = boxRef.current
    if (!box) return undefined
    const onScroll = () => check(box)
    const onGrow = () => follow(box)
    const observer = new ResizeObserver(onGrow)
    observer.observe(box)
    box.addEventListener('scroll', onScroll, { passive: true })
    // load / loadedmetadata khong noi bot -> nghe o pha capture
    box.addEventListener('load', onGrow, true)
    box.addEventListener('loadedmetadata', onGrow, true)
    return () => {
      observer.disconnect()
      box.removeEventListener('scroll', onScroll)
      box.removeEventListener('load', onGrow, true)
      box.removeEventListener('loadedmetadata', onGrow, true)
    }
    // check / follow chi dung ref nen ban cua lan render dau van dung
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [boxRef, near])

  return stick
}
