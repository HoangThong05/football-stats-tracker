import { useTranslation } from 'react-i18next'
/**
 * Bang ten kieu the FUT, de goc canvas 3D.
 *
 * TRUOC DAY cho la the chi so (OVR 99, PAC, SHO...) nhung TOAN BO so do la go tay:
 * du an khong co nguon du lieu chi so cau thu nao. Dat so bia len mot trang web ma
 * gia tri nam o thong ke that thi chinh no la thu duy nhat noi doi.
 *
 * Gio chi giu nhung thong tin DUNG va khong bao gio cu: ten, so ao, quoc tich.
 */
const NAME_FIRST = 'CRISTIANO'
const NAME_LAST = 'RONALDO'
const SHIRT_NUMBER = 7

export default function FutCard() {
  const { t } = useTranslation()
  return (
    <div className="ft-fut-card" aria-hidden="true">
      <div className="ft-fut-shine" />

      <div className="ft-fut-number">{SHIRT_NUMBER}</div>

      <div className="ft-fut-name">
        <span className="ft-fut-name-first">{NAME_FIRST}</span>
        <span className="ft-fut-name-last">{NAME_LAST}</span>
      </div>

      <div className="ft-fut-country">{t('football:statue.country_portugal')}</div>
    </div>
  )
}
