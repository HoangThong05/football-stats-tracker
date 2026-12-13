import { useEffect, useState } from 'react'
import { useTranslation } from '../i18n'
import { getLoadedPhotoMap, isPhotoFailed, loadPhotoMap, markPhotoFailed, resolvePhoto } from '../playerPhotos'

/*
 * Avatar cau thu (Phase 3 -> Phase 7: co anh that).
 *
 * Chi dung anh Wikimedia Commons da xac minh danh tinh (public/player-photos.json, khoa = id football-data + doi
 * chieu ten), khong co -> chu cai dau. KHONG dung `photoUrl` cua backend (P-07c): backend ghep anh API-Football
 * theo ten -> ho, khong du bang chung danh tinh.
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

export default function PlayerAvatar({ name, playerId, size = 34, className = '' }) {
  const map = usePlayerPhotoMap()
  const src = resolvePhoto(map, playerId, name)?.src
  const [loadState, setLoadState] = useState({ src: null, status: 'idle' })
  const mine = loadState.src === src ? loadState.status : 'idle'
  const showImg = !!src && mine !== 'failed' && !isPhotoFailed(src)

  return (
    <span
      className={`ft-pavatar${showImg && mine === 'loaded' ? ' has-photo' : ''}${className ? ` ${className}` : ''}`}
      style={{ '--ft-avatar-size': `${size}px` }}
      data-player-id={playerId ?? undefined}
      aria-hidden="true"
    >
      <span className="ft-pavatar-initials">{initialsOf(name)}</span>
      {showImg && (
        <img
          className="ft-pavatar-img"
          src={src}
          alt=""
          width={size}
          height={size}
          loading="lazy"
          decoding="async"
          onLoad={() => setLoadState({ src, status: 'loaded' })}
          onError={() => {
            markPhotoFailed(src)
            setLoadState({ src, status: 'failed' })
          }}
        />
      )}
    </span>
  )
}

/**
 * Ghi cong anh (giay phep CC BY / CC BY-SA yeu cau ten tac gia + giay phep + nguon) cho cac cau thu dang hien
 * tren man hinh co anh Commons. Khong co anh nao -> khong render.
 * @param players [{ id, name }]
 */
export function PhotoCredits({ players }) {
  const { t } = useTranslation()
  const map = usePlayerPhotoMap()
  const seen = new Set()
  const items = []
  for (const p of players || []) {
    if (seen.has(p.id)) continue
    seen.add(p.id)
    const photo = resolvePhoto(map, p.id, p.name)
    if (photo) items.push({ ...photo, id: p.id, name: p.name })
  }
  if (items.length === 0) return null

  return (
    <details className="ft-photo-credits">
      <summary>
        {t('photo_credits_title')} <span className="ft-num">({items.length})</span>
      </summary>
      <ul>
        {items.map((it) => (
          <li key={it.id}>
            <span className="fw-semibold">{it.name}</span>
            {' — '}
            <a href={it.fileUrl} target="_blank" rel="noreferrer">
              {t('photo_credits_photo')}
            </a>
            {`: ${it.author} · `}
            {it.licenceUrl ? (
              <a href={it.licenceUrl} target="_blank" rel="noreferrer license">
                {it.licence}
              </a>
            ) : (
              it.licence
            )}
          </li>
        ))}
      </ul>
    </details>
  )
}
