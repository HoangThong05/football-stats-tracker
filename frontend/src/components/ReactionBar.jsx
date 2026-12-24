import { useState } from 'react'
import { REACTIONS, REACTION_EMOJI } from '../constants'
import { useTranslation } from 'react-i18next'

/**
 * Thanh cam xuc kieu Facebook cho bai viet / binh luan.
 *
 * @param current  loai cam xuc cua nguoi xem (LIKE/LOVE...), null = chua tha
 * @param counts   { LIKE: 3, LOVE: 1 } - so luot theo loai
 * @param total    tong so luot
 * @param onReact  (type) => void: tha loai do; bam lai dung loai dang co = go
 * @param compact  ban gon cho binh luan
 *
 * Bam nut mo bang chon 6 cam xuc; may co chuot thi ro chuot vao cung mo. Chi nghe con tro CHUOT: tren man
 * hinh cam ung, mot cai cham cung sinh su kien "ro chuot" ngay truoc click -> bang vua mo da bi click dong lai.
 */
export default function ReactionBar({ current, counts, total, onReact, onShowReactors, disabled, compact }) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const cur = REACTIONS.find((r) => r.type === current)

  const pick = (type) => {
    setOpen(false)
    onReact(type)
  }

  // Tối đa 3 biểu tượng nhiều lượt nhất, cho phần tóm tắt
  const topEmojis = Object.entries(counts || {})
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([type]) => REACTION_EMOJI[type] || '👍')

  return (
    <span className={`ft-react ${compact ? 'ft-react-compact' : ''}`} onMouseLeave={() => setOpen(false)}
      onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}
      onBlur={(e) => e.relatedTarget && !e.currentTarget.contains(e.relatedTarget) && setOpen(false)}>
      <button
        type="button"
        className={`ft-react-btn ${cur ? `reacted reacted-${cur.type.toLowerCase()}` : ''}`}
        disabled={disabled}
        aria-expanded={open}
        aria-label={cur ? t('community:react.mine', { r: t(cur.labelKey) }) : t('community:react.like')}
        onClick={() => setOpen((o) => !o)}
        onPointerEnter={(e) => !disabled && e.pointerType === 'mouse' && setOpen(true)}
      >
        {cur ? (
          <span className="ft-react-btn-emoji">{cur.emoji}</span>
        ) : (
          /* Chua tha gi: ngon cai VIEN RONG mau xam - khong phai emoji vang day trong
             giong nhu da like san. Theo currentColor nen tu lay mau xam cua nut. */
          <svg className="ft-react-thumb" viewBox="0 0 24 24" fill="none" stroke="currentColor"
            strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M14 9V5a3 3 0 0 0-3-3l-4 9v11h11.28a2 2 0 0 0 2-1.7l1.38-9a2 2 0 0 0-2-2.3zM7 22H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3" />
          </svg>
        )}
        <span className="ft-react-btn-label">{cur ? t(cur.labelKey) : t('community:react.like')}</span>
      </button>

      {open && !disabled && (
        <span className="ft-react-picker" role="group" aria-label={t('community:react.pick')}>
          {REACTIONS.map((r) => (
            <button
              key={r.type}
              type="button"
              title={t(r.labelKey)}
              aria-label={t(r.labelKey)}
              aria-pressed={current === r.type}
              className={`ft-react-opt ${current === r.type ? 'active' : ''}`}
              onClick={() => pick(r.type)}
            >
              {r.emoji}
            </button>
          ))}
        </span>
      )}

      {total > 0 && (
        <button type="button" className="ft-react-summary" title={t('community:reactors.see')}
          aria-label={`${t('community:reactors.see')} (${total})`}
          onClick={onShowReactors}>
          <span className="ft-react-top">{topEmojis.join('')}</span> <span className="ft-num">{total}</span>
        </button>
      )}
    </span>
  )
}
