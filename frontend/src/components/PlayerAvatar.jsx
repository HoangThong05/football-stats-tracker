import { useEffect, useState, useSyncExternalStore } from 'react'
import { useTranslation } from 'react-i18next'
import {
  getFailedCount,
  getLoadedPhotoMap,
  isPhotoFailed,
  loadPhotoMap,
  markPhotoFailed,
  resolvePhoto,
  subscribePhotoFailed,
} from '../playerPhotos'

/*
 * Avatar cau thu (Phase 3 -> Phase 7: co anh that).
 *
 * Chi dung anh da xac minh danh tinh trong public/player-photos.json (khoa = id football-data + doi chieu ten):
 * Wikimedia Commons, TheSportsDB, UEFA, OneFootball, Bundesliga, EA SPORTS FC, Premier League; nguon loi -> nguon tiep theo -> chu cai dau. KHONG dung `photoUrl` cua
 * backend (P-07c): backend ghep anh API-Football theo ten -> ho, khong du bang chung danh tinh.
 * Chu cai luon nam duoi anh: dang tai / anh loi / khong co anh deu giu nguyen o co dinh -> khong xo lech hang,
 * khong bao gio hien icon anh vo. Anh loi duoc nho trong phien (khong tai lai, khong vong lap).
 * Ten cau thu luon dung ngay canh -> avatar la trang tri (aria-hidden, alt rong), khong doc lap lai.
 */
function initialsOf(name) {
  const parts = String(name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean)
  if (parts.length === 0) return '?'
  const first = parts[0].charAt(0)
  const last = parts.length > 1 ? parts[parts.length - 1].charAt(0) : ''
  return (first + last).toUpperCase()
}

/** Mapping anh (tai 1 lan cho ca phien, chi khi co man hinh can anh cau thu). */
export function usePlayerPhotoMap() {
  const [map, setMap] = useState(getLoadedPhotoMap)
  useEffect(() => {
    if (map) return undefined
    let alive = true
    loadPhotoMap().then((m) => alive && setMap(m))
    return () => {
      alive = false
    }
  }, [map])
  return map
}

/** @param size co co dinh (px). Bo trong = co mac dinh cua CSS (34px; hang vua pha luoi tren dien thoai 30px). */
export default function PlayerAvatar({ name, playerId, size, className = '' }) {
  const map = usePlayerPhotoMap()
  // nguon theo thu tu uu tien; nguon da loi (trong phien hoac o avatar nay) bi bo qua -> thu nguon tiep theo
  const sources = resolvePhoto(map, playerId, name)?.sources || []
  const [failedHere, setFailedHere] = useState([])
  const [loadedSrc, setLoadedSrc] = useState(null)
  const src = sources.map((s) => s.src).find((s) => !failedHere.includes(s) && !isPhotoFailed(s))
  const showImg = !!src

  return (
    <span
      className={`ft-pavatar${showImg && loadedSrc === src ? ' has-photo' : ''}${className ? ` ${className}` : ''}`}
      style={size ? { '--ft-avatar-size': `${size}px` } : undefined}
      data-player-id={playerId ?? undefined}
      aria-hidden="true"
    >
      <span className="ft-pavatar-initials">{initialsOf(name)}</span>
      {showImg && (
        <img
          key={src}
          className="ft-pavatar-img"
          src={src}
          alt=""
          width={size || 34}
          height={size || 34}
          loading="lazy"
          decoding="async"
          onLoad={() => setLoadedSrc(src)}
          onError={() => {
            markPhotoFailed(src)
            setFailedHere((f) => [...f, src])
          }}
        />
      )}
    </span>
  )
}

/**
 * Ghi cong anh (Commons: tac gia + giay phep + file; nguon khac: ten nguon + link) cho cac cau thu dang hien
 * tren man hinh co anh (dung nguon dang hien: nguon dau tien chua loi). Khong co anh nao -> khong render.
 * @param players [{ id, name }]
 */
export function PhotoCredits({ players }) {
  const { t } = useTranslation()
  const map = usePlayerPhotoMap()
  useSyncExternalStore(subscribePhotoFailed, getFailedCount)
  const seen = new Set()
  const items = []
  for (const p of players || []) {
    if (seen.has(p.id)) continue
    seen.add(p.id)
    const photo = resolvePhoto(map, p.id, p.name)?.sources.find((s) => !isPhotoFailed(s.src))
    if (photo) items.push({ ...photo, id: p.id, name: p.name })
  }
  if (items.length === 0) return null

  return (
    <details className="ft-photo-credits">
      <summary>
        {t('football:photo.credits_title')} <span className="ft-num">({items.length})</span>
      </summary>
      <ul>
        {items.map((it) => (
          <li key={it.id}>
            <span className="fw-semibold">{it.name}</span>
            {' — '}
            {it.kind === 'provider' ? (
              <a href={it.pageUrl} target="_blank" rel="noreferrer">
                {t('football:photo.credits_photo')}: {it.provider}
              </a>
            ) : (
              <>
                <a href={it.fileUrl} target="_blank" rel="noreferrer">
                  {t('football:photo.credits_photo')}
                </a>
                {`: ${it.author} · `}
                {it.licenceUrl ? (
                  <a href={it.licenceUrl} target="_blank" rel="noreferrer license">
                    {it.licence}
                  </a>
                ) : (
                  it.licence
                )}
              </>
            )}
          </li>
        ))}
      </ul>
    </details>
  )
}
