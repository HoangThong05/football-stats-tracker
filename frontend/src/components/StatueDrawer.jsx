import { useEffect, useState } from 'react'
import { useTranslation } from '../i18n'
import Modal from './Modal'
import Statue3D from './Statue3D'
import { Icon } from './icons'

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
   * Man hinh hep (Phase 3): nut tron nam de len cot DIEM cua bang xep hang. Khi da cuon xuong
   * thi tam an nut (CSS truot ra ngoai + visibility:hidden -> khong con trong thu tu Tab),
   * cuon ve dau trang la hien lai. Chi doc vi tri cuon - khong goi mang, khong timer.
   */
  const [tucked, setTucked] = useState(false)

  useEffect(() => {
    const mq = window.matchMedia?.('(max-width: 575.98px)')
    const update = () => setTucked(!!mq?.matches && window.scrollY > 160)
    window.addEventListener('scroll', update, { passive: true })
    mq?.addEventListener?.('change', update)
    update()
    return () => {
      window.removeEventListener('scroll', update)
      mq?.removeEventListener?.('change', update)
    }
  }, [])

  return (
    <>
      {!open && (
        <button
          type="button"
          className={tucked ? 'ft-statue-fab is-tucked' : 'ft-statue-fab'}
          onClick={() => setOpen(true)}
          title={t('statue_open')}
          aria-label={t('statue_open')}
        >
          <Icon name="trophy" size={22} />
        </button>
      )}

      {open && (
        <Modal onClose={() => setOpen(false)} label={t('statue_open')} size="lg">
          {/* Chi den day Statue3D moi ton tai -> den day three.js va .glb moi duoc tai */}
          <Statue3D height={340} />
        </Modal>
      )}
    </>
  )
}
