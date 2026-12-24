import { lazy, Suspense, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import Modal from './Modal'
import Loading from './Loading'
import { Icon } from './icons'

// Phase 6: ma tuong 3D chi tai khi mo ngan keo (three.js va .glb von da tai theo nhu cau)
const Statue3D = lazy(() => import('./Statue3D'))

/**
 * Ngan keo chua tuong CR7 3D: mot nut nho o goc, bam moi mo ra.
 *
 * VI SAO KHONG DE SAN TREN TRANG:
 * 1. Tuong xoay lien tuc ngay canh bang so lieu -> mat bi keo di khi dang doc.
 * 2. Statue3D chi cần mount la keo ve file .glb 8,25MB. Tren mot trang thong ke ma
 *    noi dung chinh chi nang vai KB, bat nguoi dung tai ngan ay cho mot hinh trang
 *    tri la khong dang.
 *
 * De trong ngan keo thi ca hai chi tai khi nguoi dung THUC SU muon xem.
 */
export default function StatueDrawer() {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)

  /*
   * F-38 (Phase 6): man hinh < 1400px khong con nut noi (CSS an .ft-statue-fab) - mo tu nut o
   * chan trang, nut do phat su kien nay. Mot ngan keo duy nhat, khong nhan doi Statue3D.
   */
  useEffect(() => {
    const openDrawer = () => setOpen(true)
    window.addEventListener('ft-open-statue', openDrawer)
    return () => window.removeEventListener('ft-open-statue', openDrawer)
  }, [])

  return (
    <>
      {/*
        F-35 (Phase 6): KHONG go nut khi ngan keo dang mo - go ra thi dong hop thoai xong focus
        roi ve <body>. Nut van nam duoi lop phu cua hop thoai nen khong bam nham duoc.
      */}
      <button
        type="button"
        className="ft-statue-fab"
        onClick={() => setOpen(true)}
        title={t('football:statue.open')}
        aria-label={t('football:statue.open')}
        aria-haspopup="dialog"
      >
        <Icon name="trophy" size={22} />
      </button>

      {open && (
        <Modal onClose={() => setOpen(false)} label={t('football:statue.open')} size="lg">
          {/* Chi den day Statue3D moi ton tai -> den day three.js va .glb moi duoc tai */}
          <Suspense fallback={<Loading rows={3} />}>
            <Statue3D height={340} />
          </Suspense>
        </Modal>
      )}
    </>
  )
}
