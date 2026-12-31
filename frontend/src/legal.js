import { API_BASE, authHeaders } from './api'

/*
 * Phien ban van ban phap ly DI KEM ban giao dien nay (noi dung o infoContent.js + info.json).
 *
 * Chi khai bao, KHONG bat tinh nang: may chu chi hoi khi LEGAL_VERSION tren Render duoc dat, va phai trung so o day
 * (LEGAL_PRIVACY_VERSION trong = dung chung). Doi van ban thi tang so o day va o info:ui.legal_version; doi rieng
 * Chinh sach thi chi tang privacy.
 */
export const LEGAL_VERSIONS = { terms: '1.0', privacy: '1.0' }

export const TERMS = 'TERMS_ACCEPTED'
export const PRIVACY = 'PRIVACY_NOTICE_ACKNOWLEDGED'
export const AGE = 'AGE_18_DECLARED'

/** { required, termsVersion, privacyVersion, outstanding }. Khong token = nguoi dang chuan bi dang ky (can ca ba). */
export async function fetchLegalStatus(token) {
  const res = await fetch(`${API_BASE}/auth/legal`, token ? { headers: authHeaders(token) } : undefined)
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return res.json()
}

/** Van ban nguoi dung dang doc co dung la ban may chu yeu cau khong. */
export const legalVersionsMatch = (status) =>
  status.termsVersion === LEGAL_VERSIONS.terms && status.privacyVersion === LEGAL_VERSIONS.privacy

export const legalChecked = (status, value) =>
  (!status.outstanding.includes(TERMS) || value.terms) && (!status.outstanding.includes(AGE) || value.age)

/** Chi gui nhung gi da thuc su duoc hoi / hien ra; ba viec tach rieng. */
export const legalPayload = (status, value) => ({
  termsVersion: LEGAL_VERSIONS.terms,
  privacyVersion: LEGAL_VERSIONS.privacy,
  acceptTerms: status.outstanding.includes(TERMS) && value.terms,
  acknowledgePrivacy: status.outstanding.includes(PRIVACY),
  confirmAge: status.outstanding.includes(AGE) && value.age,
})
