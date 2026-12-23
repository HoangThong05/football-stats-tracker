import { useState } from 'react'
import { ART_MOBILE_MEDIA, artFor, keepArt } from '../stadiumArt'

/*
 * Giai vua hien anh (chung cho moi instance: khung xuong Loading va khoi tom tat that). Dung de chi chay chuyen
 * canh khi NGUOI DUNG DOI GIAI - lan tai trang dau (LCP) va lan khung xuong -> khoi that cung giai thi khong.
 */
let lastShown = null

/**
 * Anh dien anh cua khoi tom tat giai (Phase 8 "Stadium Elite", ban ghep hoan chinh).
 *
 * Hai lop cung khung (stadiumArt.js): scene (anh sang san + mau giai, hien ngay = phan tu LCP) va cast (cau thu,
 * WebP trong suot). Cast chi hien sau khi scene da hien -> khong bao gio thanh phan tu LCP moi.
 * - Lan dau: hien ngay, cau thu buoc vao ngan. Doi giai: canh hoa vao + cau thu truot vao + vet sang quet mot lan.
 * - Khong chuyen dong lien tuc, khong theo con tro. Anh trang tri -> aria-hidden, alt rong.
 * - Moi giai mot instance (key) -> khong bao gio hien anh cu khi bam doi giai lien tuc.
 * - Uu tien tai: scene cao (LCP), cast + nen trang thap (fetchpriority viet thuong - React 18).
 * - Khong ghi cong tren anh: ghi cong day du o chan trang -> Gioi thieu -> Ghi cong hinh anh.
 */
export default function LeagueArt({ code }) {
  if (!artFor(code)) return null
  return <LeagueArtLayers key={code} code={code} />
}

function LeagueArtLayers({ code }) {
  const art = artFor(code)
  const [switching] = useState(() => lastShown !== null && lastShown !== code)
  const [scene, setScene] = useState('loading')
  const [cast, setCast] = useState('loading')
  const castState = scene === 'ready' ? cast : 'loading'

  const loaded = (setter, onReady) => (e) => {
    keepArt(e.currentTarget.currentSrc)
    setter('ready')
    if (onReady) onReady()
  }

  return (
    <span className={switching ? 'ft-hero-art is-switch' : 'ft-hero-art'} aria-hidden="true">
      {scene !== 'error' && (
        <picture className={`ft-hero-scene is-${scene}`}>
          <source media={ART_MOBILE_MEDIA} srcSet={art.scene.mobile} />
          <img src={art.scene.desktop} alt="" decoding="async" fetchpriority="high"
            onLoad={loaded(setScene, () => { lastShown = code })} onError={() => setScene('error')} />
        </picture>
      )}
      {cast !== 'error' && (
        <picture className={`ft-hero-cast is-${castState}`}>
          <source media={ART_MOBILE_MEDIA} srcSet={art.cast.mobile} />
          <img src={art.cast.desktop} alt="" decoding="async" fetchpriority="low" onLoad={loaded(setCast)} onError={() => setCast('error')} />
        </picture>
      )}
    </span>
  )
}
