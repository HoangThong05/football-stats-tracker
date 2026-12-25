import { useState } from 'react'
import { ART_MOBILE_MEDIA, STADIUM } from '../stadiumArt'

/**
 * San van dong phia sau toan trang (Phase 8 "Stadium Elite", ban tinh chinh 2026-12-25).
 *
 * MOT anh san van dong ban dem that (STADIUM, dung chung moi giai, khong trung anh cau thu): hai dai den pha tren mai
 * nam o hai goc tren -> luon o le trai / phai tren desktop. Doi giai chi doi mau anh sang (--ft-stage-tint, 450ms).
 *
 * Lop (position:fixed, z-index:-1, khong an chuot), xem layout/background.css:
 *   .ft-stage          nen chuyen mau theo theme (tinh)
 *   .ft-stage-media    lop chung: bo loc theme + do dam cho ca anh mo, anh that va troi dem phia tren (khong lo noi)
 *   .ft-stage-lqip     anh mo xem truoc CUNG khung voi anh that, nam ngay trong CSS (khong request) -> den pha va
 *                      khan dai co tu khung hinh dau tien; anh that tai xong thi phu len (hoa 400ms, giam chuyen dong:
 *                      tuc thi). Truoc day (den 2026-12-24) lop du phong la san SVG ve tay va BI AN khi anh tai xong
 *                      -> hai cot den hien luc tai roi bien mat.
 *   .ft-stage-photos   anh that (desktop 2400 / di dong 768)
 *   .ft-stage-grade    anh sang mau giai + khan dai chim dan vao bong toi phia duoi
 *   .ft-stage-haze-a   quang teal rat nhe tren mat san
 *   .ft-stage-vignette toi nhe tren / duoi (khong toi le hai ben)
 *
 *   - Chi tai anh khi `league` co gia tri (App chi truyen sau khi biet trang thai bao tri) -> man bao tri khong tai anh.
 *   - Anh loi -> giu anh mo xem truoc (van cung bo cuc / mau), khong loi hien thi.
 *   - KHONG co chuyen dong lien tuc hay theo con tro: nen dung yen khi doc / cuon.
 */
export default function PitchBackdrop({ league }) {
  const [photo, setPhoto] = useState('loading')
  const hasArt = photo === 'ready'

  return (
    <div className={hasArt ? 'ft-stage has-art' : 'ft-stage'} data-league={league || undefined} aria-hidden="true">
      {/* Mot lop chung (bo loc theme + do dam) cho anh mo, anh that va phan troi dem phia tren -> khong lo duong noi */}
      <div className="ft-stage-media">
        <div className="ft-stage-lqip" />
        {league && photo !== 'error' && (
          <picture className="ft-stage-photos">
            <source media={ART_MOBILE_MEDIA} srcSet={STADIUM.mobile} />
            <img
              className={hasArt ? 'ft-stage-photo is-ready' : 'ft-stage-photo'}
              src={STADIUM.desktop}
              alt=""
              decoding="async"
              /* Nen trang nhuong bang thong cho anh khoi tom tat giai (phan tu LCP) - React 18: thuoc tinh viet thuong */
              fetchpriority="low"
              onLoad={() => setPhoto('ready')}
              onError={() => setPhoto('error')}
            />
          </picture>
        )}
      </div>
      <div className="ft-stage-grade" />
      <div className="ft-stage-haze ft-stage-haze-a" />
      <div className="ft-stage-vignette" />
    </div>
  )
}
