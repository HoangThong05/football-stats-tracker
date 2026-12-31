import { useState } from 'react'
import { ART_DESKTOP_MEDIA, ART_MOBILE_MEDIA, artFor, keepArt } from '../stadiumArt'

/*
 * Giai vua hien anh (chung cho moi instance: khung xuong Loading va khoi tom tat that). Dung de chi chay chuyen
 * canh khi NGUOI DUNG DOI GIAI - lan tai trang dau (LCP) va lan khung xuong -> khoi that cung giai thi khong.
 */
let lastShown = null

/**
 * Anh dien anh cua khoi tom tat giai: mot anh / giai (stadiumArt.js), hien ngay khi tai xong (phan tu LCP, khong hoa dan).
 *
 * - Doi giai: anh hoa vao + truot nhe + vet sang quet mot lan. Khong chuyen dong lien tuc, khong theo con tro.
 * - Anh trang tri -> aria-hidden, alt rong. Moi giai mot instance (key) -> khong bao gio hien anh cu khi doi giai lien tuc.
 * - fetchpriority viet thuong (React 18). Khong ghi cong tren anh: xem chan trang -> Gioi thieu -> Ghi cong hinh anh.
 */
export default function LeagueArt({ code }) {
  if (!artFor(code)) return null
  return <LeagueArtLayers key={code} code={code} />
}

/** "load" bao truoc khi anh giai ma xong: hien ngay luc do co the ra khoi trong (cup hien ma chua co cau thu) */
function whenDecoded(img, show) {
  if (img.decode) img.decode().then(show, show)
  else show()
}

function LeagueArtLayers({ code }) {
  const art = artFor(code)
  const [switching] = useState(() => lastShown !== null && lastShown !== code)
  const [scene, setScene] = useState('loading')
  const [trophy, setTrophy] = useState(false)

  const loaded = (e) => {
    keepArt(e.currentTarget.currentSrc)
    lastShown = code
    whenDecoded(e.currentTarget, () => setScene('ready'))
  }

  return (
    <span className={switching ? 'ft-hero-art is-switch' : 'ft-hero-art'} aria-hidden="true">
      {scene !== 'error' && (
        <picture className={`ft-hero-scene is-${scene}`}>
          <source media={ART_MOBILE_MEDIA} srcSet={art.mobile} />
          <img src={art.desktop} alt="" decoding="async" fetchpriority="high" onLoad={loaded} onError={() => setScene('error')} />
        </picture>
      )}
      {/* Cup: khong co src du phong -> di dong khong tai file. Hien cung canh, khong hien truoc cau thu */}
      {art.trophy && (
        <picture className={trophy && scene === 'ready' ? 'ft-hero-trophy is-ready' : 'ft-hero-trophy'}>
          <source media={ART_DESKTOP_MEDIA} srcSet={art.trophy} />
          <img
            alt=""
            decoding="async"
            fetchpriority="low"
            onLoad={(e) => {
              keepArt(e.currentTarget.currentSrc)
              whenDecoded(e.currentTarget, () => setTrophy(true))
            }}
            onError={() => setTrophy(false)}
          />
        </picture>
      )}
    </span>
  )
}
