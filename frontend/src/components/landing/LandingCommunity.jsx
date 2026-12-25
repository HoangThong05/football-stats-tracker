import { useTranslation } from 'react-i18next'
import { relativeTime } from '../../utils'
import Avatar from '../Avatar'
import BadgeFlair from '../BadgeFlair'
import { Icon } from '../icons'
import ReactionBar from '../ReactionBar'
import { DEMO_PLAYERS } from './demo'
import Reveal from './Reveal'
import SectionLink from './SectionLink'

const [AN, QUAN, LINH, DUC, TRANG] = DEMO_PLAYERS
const ago = (minutes) => new Date(Date.now() - minutes * 60_000).toISOString()
const noop = () => {}

const REQUESTS = [DUC, TRANG]

function Comment({ by, text }) {
  const { t } = useTranslation()
  return (
    <div className="d-flex gap-2">
      <Avatar name={t(by.nameKey)} size={28} />
      <div className="ft-comment-bubble">
        <span className="ft-comment-head">
          <span className="fw-semibold">{t(by.nameKey)}</span>
          <BadgeFlair code={by.badge} />
        </span>
        <div>{text}</div>
      </div>
    </div>
  )
}

/**
 * Cong dong: ba lop chong nhau - loi moi ket ban, bai dien dan, cuoc chat - dung lop va component cua Forum / FriendsList / DmChat.
 * Ca khoi la hinh minh hoa (inert): khong nut nao gui gi di.
 */
export default function LandingCommunity({ onOpen }) {
  const { t, i18n: { language: lang } } = useTranslation()
  const message = (text, minutes, mine) => (
    <div className={`ft-dm-row ${mine ? 'mine' : ''}`}>
      <div className="ft-dm-msg">
        <div className="ft-dm-bubble-wrap">
          <div className="ft-dm-bubble"><span className="ft-dm-text">{text}</span></div>
        </div>
        <time className="ft-dm-time">{relativeTime(ago(minutes), t, lang)}</time>
      </div>
    </div>
  )

  return (
    <section id="ft-land-community" className="ft-land-section ft-land-community" aria-labelledby="ft-land-community-title" tabIndex={-1}>
      <div className="ft-container">
        <Reveal className="ft-land-community-head">
          <h2 id="ft-land-community-title" className="ft-land-h2">{t('landing:community.title')}</h2>
          <p className="ft-land-sub">{t('landing:community.lead')}</p>
          <SectionLink onClick={onOpen}>{t('landing:community.open')}</SectionLink>
        </Reveal>

        <div className="ft-land-collage" inert="">
          <Reveal from="left" className="ft-land-friends">
            <div className="ft-card p-3">
              <div className="fw-semibold mb-2">{`${t('social:friends.requests')} (${REQUESTS.length})`}</div>
              {REQUESTS.map((p) => (
                <div key={p.nameKey} className="ft-land-friend">
                  <Avatar name={t(p.nameKey)} size={36} presence="online" />
                  <span className="fw-medium">{t(p.nameKey)}</span>
                  <button type="button" className="btn btn-sm btn-primary">{t('social:friend.accept')}</button>
                </div>
              ))}
            </div>
          </Reveal>

          <Reveal className="ft-land-post">
            <article className="ft-card ft-post">
              <header className="ft-post-head">
                <Avatar name={t(AN.nameKey)} size={40} presence="online" />
                <div>
                  <span className="ft-post-author">{t(AN.nameKey)} <BadgeFlair code={AN.badge} /></span>
                  <span className="ft-post-when">{relativeTime(ago(42), t, lang)}</span>
                </div>
              </header>
              <p className="ft-post-text">{t('landing:community.post')}</p>
              <div className="ft-post-actions">
                <ReactionBar current="LOVE" counts={{ LOVE: 9, LIKE: 6, WOW: 3 }} total={18} onReact={noop} onShowReactors={noop} />
                <span className="ft-post-action"><Icon name="comment" size={18} /> <span className="ft-num">2</span></span>
              </div>
              <div className="ft-comments">
                <div className="ft-comment-thread">
                  <Comment by={QUAN} text={t('landing:community.comment')} />
                  <div className="ft-comment-reply"><Comment by={LINH} text={t('landing:community.reply')} /></div>
                </div>
              </div>
            </article>
          </Reveal>

          <Reveal from="right" className="ft-land-chat">
            <div className="ft-dm-chat">
              <div className="ft-dm-chat-head">
                <span className="ft-dm-peer">
                  <Avatar name={t(LINH.nameKey)} size={36} presence="online" />
                  <span className="ft-dm-peer-text">
                    <span className="ft-dm-peer-name">{t(LINH.nameKey)}</span>
                    <span className="ft-online-text">{t('social:presence.online')}</span>
                  </span>
                </span>
              </div>
              <div className="ft-dm-scroll">
                {message(t('landing:community.dm_1'), 9)}
                {message(t('landing:community.dm_2'), 7, true)}
                {message(t('landing:community.dm_3'), 4)}
              </div>
            </div>
          </Reveal>
        </div>
        <p className="ft-land-demo">{t('landing:demo.accounts')}</p>
      </div>
    </section>
  )
}
