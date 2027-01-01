import { useEffect, useState } from 'react'
import { LEGAL_REQUIRED_EVENT } from './api'
import { fetchLegalStatus } from './legal'

const DISMISSED = 'ft_legal_dismissed'

function readDismissed() {
  try { return sessionStorage.getItem(DISMISSED) } catch { return null }
}

/**
 * Tai khoan con thieu xac nhan Dieu khoan / 18+: dai thong bao, muc menu va hop thoai dung chung trang thai nay.
 *
 * "De sau" CHI an dai thong bao (sessionStorage, theo tai khoan + phien ban van ban), khong phai dong y: may chu van la noi
 * chan thao tac ghi (LegalGateFilter). Hoi may chu mot lan moi token, khong hoi lap lai.
 *
 * @param active dang o trong ung dung va da biet trang thai bao tri (khong bi chan)
 */
export function useLegalGate({ token, accountId, active }) {
  const [loaded, setLoaded] = useState(null) // { token, status }: trang thai cua tai khoan khac khong bao gio duoc dung
  const [dialogFor, setDialogFor] = useState(null) // token dang mo hop thoai
  const [dismissed, setDismissed] = useState(readDismissed)

  const status = token && loaded?.token === token ? loaded.status : null
  const known = status != null
  const needed = Boolean(active && status?.required && status.outstanding.length > 0)
  const key = needed ? `${accountId}|${status.termsVersion}|${status.privacyVersion}` : null

  useEffect(() => {
    if (!token || !active || known) return undefined
    let cancelled = false
    // Loi mang / may chu cu chua co endpoint: khong hoi; may chu van tu chan neu can
    fetchLegalStatus(token).then((s) => { if (!cancelled) setLoaded({ token, status: s }) }).catch(() => {})
    return () => { cancelled = true }
  }, [token, active, known])

  // May chu vua tu choi mot thao tac vi thieu xac nhan -> mo hop thoai; man hinh ben duoi (va noi dung dang nhap) giu nguyen
  useEffect(() => {
    if (!token || !active) return undefined
    let cancelled = false
    const onRequired = (e) => {
      if (e.detail !== token) return // phan hoi muon cua phien truoc
      if (needed) { setDialogFor(token); return }
      // Yeu cau moi xuat hien sau khi da hoi: hoi lai roi moi mo
      fetchLegalStatus(token).then((s) => {
        if (cancelled) return
        setLoaded({ token, status: s })
        setDialogFor(token)
      }).catch(() => {})
    }
    window.addEventListener(LEGAL_REQUIRED_EVENT, onRequired)
    return () => { cancelled = true; window.removeEventListener(LEGAL_REQUIRED_EVENT, onRequired) }
  }, [token, active, needed])

  return {
    status,
    needed,
    bannerVisible: needed && dismissed !== key,
    dialogOpen: needed && dialogFor === token,
    review: () => setDialogFor(token),
    closeDialog: () => setDialogFor(null),
    dismiss: () => {
      setDismissed(key)
      try { sessionStorage.setItem(DISMISSED, key) } catch { /* che do rieng tu: chi nho den khi tai lai */ }
    },
    saved: (next) => { setLoaded({ token, status: next }); setDialogFor(null) },
    /** Phien dang nhap moi: nhac lai. */
    resetDismissal: () => {
      setDismissed(null)
      try { sessionStorage.removeItem(DISMISSED) } catch { /* bo qua */ }
    },
  }
}
