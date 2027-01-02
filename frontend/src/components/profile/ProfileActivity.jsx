import { useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { BADGE_META } from '../../constants'
import { formatDate } from '../../i18n/format'
import { buildActivity } from '../../profileActivity'
import { isVideoUrl } from '../../utils'
import BadgeEmblem from '../BadgeEmblem'
import EmptyState from '../EmptyState'
import ErrorState from '../ErrorState'
import Loading from '../Loading'
import { Icon } from '../icons'

const PAGE = 12
/* dateKey: ngay ben phai la ngay GI. Cot moc du doan ghi theo gio bong lan, khac voi ngay dat huy hieu / trao danh hieu. */
const TYPES = {
  post: { group: 'posts', icon: 'comment', labelKey: 'social:activity.post', dateKey: 'social:activity.date_posted' },
  badge: { group: 'achievements', labelKey: 'social:activity.badge', dateKey: 'social:activity.date_earned' },
  weekly: { group: 'achievements', icon: 'trophy', labelKey: 'social:activity.weekly', dateKey: 'social:activity.date_awarded', gold: true },
  firstSettled: { group: 'milestones', icon: 'flag', labelKey: 'social:activity.first_settled', dateKey: 'social:activity.date_match' },
  settled: { group: 'milestones', icon: 'target', labelKey: 'social:activity.settled', dateKey: 'social:activity.date_match' },
  firstExact: { group: 'milestones', icon: 'star', labelKey: 'social:activity.first_exact', dateKey: 'social:activity.date_match', gold: true },
  streak: { group: 'milestones', icon: 'flame', labelKey: 'social:activity.streak', dateKey: 'social:activity.date_match' },
  joined: { icon: 'user', labelKey: 'social:activity.joined', dateKey: 'social:activity.date_joined' },
}
const FILTERS = [
  { key: 'all', labelKey: 'social:activity.filter_all' },
  { key: 'posts', labelKey: 'social:activity.filter_posts' },
  { key: 'achievements', labelKey: 'social:activity.filter_achievements' },
  { key: 'milestones', labelKey: 'social:activity.filter_milestones' },
]

function PostDetail({ post }) {
  const { t } = useTranslation()
  return (
    <>
      {post.content && <span className="ft-tl-excerpt">{post.content}</span>}
      {post.imageUrl && !isVideoUrl(post.imageUrl) && <img className="ft-tl-media" src={post.imageUrl} alt="" loading="lazy" />}
      <span className="ft-pnote ft-tl-counts">
        {post.totalReactions > 0 && <span>{t('social:activity.reactions', { count: post.totalReactions })}</span>}
        {post.commentCount > 0 && <span>{t('social:activity.comments', { count: post.commentCount })}</span>}
      </span>
    </>
  )
}

/**
 * Tab Hoat dong: dong thoi gian moi truoc, gom theo thang.
 *
 * @param posts   useAuthorPosts - chi tai khi bo loc dang xem can den bai dang
 * @param settled du doan da cham, CHI truyen o ho so cua minh: cot moc ca nhan khong hien cho nguoi khac
 */
export default function ProfileActivity({ posts, settled, champions, badges, joinedAt, onSelectPost }) {
  const { t, i18n: { language: lang } } = useTranslation()
  const [filter, setFilter] = useState('all')
  const [shown, setShown] = useState(PAGE)
  const mine = !!settled

  const withPosts = filter === 'all' || filter === 'posts'
  const untouched = withPosts && posts.items === null && !posts.loading && !posts.error
  const { loadMore } = posts
  useEffect(() => { if (untouched) loadMore() }, [untouched, loadMore])

  const all = useMemo(() => buildActivity({
    settled, champions, joinedAt, posts: posts.items || [], badges: (badges || []).filter((b) => BADGE_META[b.code]),
  }), [settled, champions, joinedAt, posts.items, badges])

  // Con bai cu hon chua tai: chi hien toi bai cu nhat da tai, de lan tai sau khong chen len giua danh sach
  const more = withPosts && posts.items !== null && posts.hasMore
  const events = all
    .filter((e) => filter === 'all' || TYPES[e.type].group === filter)
    .filter((e) => !more || !posts.oldest || new Date(e.at) >= new Date(posts.oldest))

  const months = []
  for (const e of events.slice(0, shown)) {
    const label = formatDate(e.at, lang, { month: 'long', year: 'numeric' })
    if (months[months.length - 1]?.label !== label) months.push({ label, items: [] })
    months[months.length - 1].items.push(e)
  }

  const showMore = () => {
    if (more && events.length < shown + PAGE) loadMore()
    setShown(shown + PAGE)
  }

  const row = (e) => {
    const meta = TYPES[e.type]
    const badge = e.code && BADGE_META[e.code]
    const title = t(meta.labelKey, { count: e.count, name: badge ? t(badge.titleKey) : '' })
    const detail = badge ? t(badge.descKey)
      : e.weekStart ? t('social:achieve.week_of', { date: formatDate(e.weekStart, lang) })
      : e.match && t('social:activity.match', { match: e.match })
    return (
      <li key={`${e.type}-${e.post?.id ?? e.code ?? e.count ?? ''}-${e.at}`}>
        <span className={`ft-tl-node${meta.gold ? ' is-gold' : ''}`}>
          {badge ? <BadgeEmblem code={e.code} size={30} /> : <Icon name={meta.icon} size={17} />}
        </span>
        <div className="ft-tl-text">
          {e.post
            ? <button type="button" className="ft-tl-title ft-name-link" onClick={() => onSelectPost(e.post.id)}>{title}</button>
            : <span className="ft-tl-title">{title}</span>}
          {e.post ? <PostDetail post={e.post} /> : detail && <span className="ft-pnote">{detail}</span>}
        </div>
        <span className="ft-tl-date">
          <time dateTime={e.at}>{formatDate(e.at, lang, { day: 'numeric', month: 'short' })}</time>
          <span>{t(meta.dateKey)}</span>
        </span>
      </li>
    )
  }

  const firstLoad = withPosts && posts.items === null && !posts.error
  return (
    <section className="ft-psec">
      <div className="ft-tl-filters" role="group" aria-label={t('social:activity.filter_label')}>
        {FILTERS.filter((f) => mine || f.key !== 'milestones').map((f) => (
          <button key={f.key} type="button" aria-pressed={f.key === filter} className={`ft-tl-filter${f.key === filter ? ' active' : ''}`}
            onClick={() => { setFilter(f.key); setShown(PAGE) }}>
            {t(f.labelKey)}
          </button>
        ))}
      </div>

      {firstLoad ? <Loading rows={5} /> : (
        <>
          {months.map((m) => (
            <div key={m.label} className="ft-tl-month">
              <h4 className="ft-tl-label">{m.label}</h4>
              <ol className="ft-tl">{m.items.map(row)}</ol>
            </div>
          ))}
          {events.length === 0 && !more && !(withPosts && posts.error) && <EmptyState icon="history">{t('social:activity.empty')}</EmptyState>}
          {withPosts && posts.error && (
            <div className="ft-tl-error">
              <ErrorState error={posts.error} prefix={t('social:activity.posts_failed')} />
              <button type="button" className="btn btn-sm btn-outline-secondary" onClick={loadMore}>{t('social:activity.retry')}</button>
            </div>
          )}
          {(events.length > shown || (more && !posts.error)) && (
            <button type="button" className="btn btn-sm btn-outline-secondary ft-tl-more" disabled={posts.loading} onClick={showMore}>
              {t('social:activity.more')}
            </button>
          )}
          {mine && filter !== 'posts' && filter !== 'achievements' && <p className="ft-pnote">{t('social:activity.note_mine')}</p>}
        </>
      )}
    </section>
  )
}
