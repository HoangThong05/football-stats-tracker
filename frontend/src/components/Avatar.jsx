import { useState } from 'react'

/** Mau vong tron chu cai: bam ten thanh mot so, lay so do lam goc mau. The nguoi choi (playerCard.js) dung chung. */
export function avatarColor(name) {
  let hash = 0
  for (let i = 0; i < (name || '').length; i += 1) {
    hash = (hash * 31 + name.charCodeAt(i)) % 360
  }
  return `hsl(${hash}, 45%, 32%)`
}

/**
 * Anh dai dien: anh that neu nguoi dung da tai len, khong thi ve vong tron chu cai dau.
 *
 * Mau cua vong tron suy ra TU TEN nen mot nguoi luon co dung mot mau o moi cho - nho vay
 * mat nhan ra nguoi quen truoc ca khi doc ten.
 */
export default function Avatar({ name, src, size = 36, presence }) {
  /*
   * Anh hong (link chet, Cloudinary xoa file...) thi lang le quay ve vong tron chu cai.
   * Khong co dong nay thi trinh duyet hien o anh vo - xau hon han ma khong noi len gi.
   */
  const [broken, setBroken] = useState(false)

  let inner
  if (src && !broken) {
    inner = (
      <img
        className="ft-avatar ft-avatar-img"
        src={src}
        alt=""
        width={size}
        height={size}
        style={{ width: size, height: size }}
        loading="lazy"
        onError={() => setBroken(true)}
      />
    )
  } else {
    const label = (name || '?').trim().charAt(0).toUpperCase()

    inner = (
      <span
        className="ft-avatar"
        style={{
          width: size,
          height: size,
          fontSize: size * 0.42,
          /*
           * Mau suy ra tu ten (cung nguoi = cung mau o moi noi). Do sang 32% (truoc 42%): chu
           * trang dat >= 4.75:1 o MOI goc mau - goc vang-xanh (60 do) truoc chi con 2.93:1 (F-14).
           */
          background: avatarColor(name),
        }}
        aria-hidden="true"
      >
        {label}
      </span>
    )
  }

  // Chi boc them khung khi co trang thai (presence: 'online' | 'offline') - noi khac giu nguyen
  if (presence !== 'online' && presence !== 'offline') return inner
  return (
    <span className="ft-avatar-wrap" style={{ width: size, height: size }}>
      {inner}
      <span className={`ft-online-dot${size >= 72 ? ' ft-online-dot-lg' : ''}${presence === 'offline' ? ' ft-online-dot-away' : ''}`} />
    </span>
  )
}
