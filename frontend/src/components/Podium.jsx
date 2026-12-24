import Avatar from './Avatar'
import BadgeFlair from './BadgeFlair'
import { Icon } from './icons'

/**
 * Buc vinh danh Top 3 (Phase 8 Package 3) - dung chung cho BXH du doan va BXH Mini League.
 *
 * Chi trinh bay: nhan dung cac hang backend da xep (thu tu, hang, diem giu nguyen - KHONG tinh lai). Mau huy chuong theo
 * HANG backend tra ve (dong hang -> cung mau), vi tri tren buc theo thu tu danh sach. Man rong: 2 - 1 - 3; man hep:
 * 1 tren cung, 2 va 3 chia doi. It hon 3 nguoi -> chi ve so nguoi co, can giua.
 *
 * @param items [{ key, rank, name, avatarUrl, points, meta, flair, crown, isMe, onSelect }]
 *              avatarUrl null = chu cai (Avatar); onSelect bo trong = the khong bam duoc
 */
export default function Podium({ items, label, pointsLabel, youLabel }) {
  if (!items || items.length === 0) return null
  return (
    <ol className={`ft-podium is-n${items.length}`} aria-label={label}>
      {items.map((it, i) => {
        const tone = it.rank <= 1 ? 'gold' : it.rank === 2 ? 'silver' : 'bronze'
        const Card = it.onSelect ? 'button' : 'div'
        const action = it.onSelect ? { type: 'button', onClick: it.onSelect } : {}
        return (
          <li
            key={it.key}
            className={`ft-podium-place is-place-${i + 1} is-${tone}${it.isMe ? ' is-me' : ''}`}
            style={{ '--ft-podium-i': i }}
          >
            <Card className="ft-podium-card" {...action}>
              <span className="ft-podium-rank ft-num">
                {tone === 'gold' && <Icon name="trophy" size={14} />}
                {it.rank}
              </span>
              <span className="ft-podium-avatar">
                <Avatar name={it.name} src={it.avatarUrl} size={i === 0 ? 76 : 60} />
              </span>
              <span className="ft-podium-name">
                <span className="ft-podium-name-text">{it.name}</span>
                <BadgeFlair code={it.flair} />
              </span>
              {(it.crown || it.isMe) && (
                <span className="ft-podium-tags">
                  {it.crown && (
                    <span className="ft-podium-crown">
                      <Icon name="trophy" size={12} />
                      {it.crown}
                    </span>
                  )}
                  {it.isMe && <span className="ft-lb-you">{youLabel}</span>}
                </span>
              )}
              <span className="ft-podium-points">
                <b className="ft-num">{it.points}</b>
                <small>{pointsLabel}</small>
              </span>
              {it.meta && <span className="ft-podium-meta">{it.meta}</span>}
            </Card>
          </li>
        )
      })}
    </ol>
  )
}
