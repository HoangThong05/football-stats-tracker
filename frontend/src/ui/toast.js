/*
 * Toast: thong bao noi ngan (luu thanh cong / loi) o goc man hinh, tu bien mat.
 *
 * Dung mo hinh pub/sub o cap module de BAT KY file nao cung goi duoc `toast.success(...)`
 * ma khong phai luong context qua ca cay component. Mot <Toaster/> duy nhat o App lang
 * nghe va ve ra.
 */
let idSeq = 0
const listeners = new Set()
let items = []

function emit() {
  listeners.forEach((l) => l(items))
}

/** Component Toaster goi de nhan cap nhat danh sach toast. Tra ham huy dang ky. */
export function subscribe(listener) {
  listeners.add(listener)
  listener(items)
  return () => listeners.delete(listener)
}

function push(type, message, ttl, extra) {
  const id = ++idSeq
  // key trung = thong bao moi thay thong bao cu cung nguon (vd cung mot cuoc chat)
  items = [...items.filter((t) => !extra?.key || t.key !== extra.key), { id, type, message, ...extra }]
  emit()
  if (ttl > 0) {
    setTimeout(() => dismiss(id), ttl)
  }
  return id
}

export function dismiss(id) {
  items = items.filter((t) => t.id !== id)
  emit()
}

export const toast = {
  success: (message) => push('success', message, 3200),
  error: (message) => push('error', message, 4600),
  warning: (message) => push('warning', message, 4600),
  info: (message) => push('info', message, 3200),
  /** Tin nhan moi: bam vao thi chay onOpen (mo cuoc chat) thay vi chi dong. */
  message: (message, { key, title, onOpen }) => push('message', message, 6000, { key, title, onOpen }),
  clearMessages: () => { items = items.filter((t) => t.type !== 'message'); emit() },
}
