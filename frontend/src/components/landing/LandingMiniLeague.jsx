import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { BADGE_META } from '../../constants'
import BadgeEmblem from '../BadgeEmblem'
import BadgeFlair from '../BadgeFlair'
import { Icon } from '../icons'
import Podium from '../Podium'
import { DEMO_PLAYERS, INVITE_CODE } from './demo'
import Reveal from './Reveal'
import SectionLink from './SectionLink'

const BADGES = Object.keys(BADGE_META)

/** Phong Mini League minh hoa: buc vinh danh + bang diem dung chung component / lop voi MiniLeague.jsx. */
function Room() {
  const { t } = useTranslation()
  const name = t('landing:mini.room')
  const record = (p) => `${p.exact} ${t('miniLeague:ml.col_exact').toLowerCase()} · ${p.played} ${t('miniLeague:ml.col_played').toLowerCase()}`
  return (
    <div className="ft-ml-detail ft-land-room">
      <header className="ft-ml-detail-head" data-bs-theme="dark">
        <span className="ft-ml-detail-mono" aria-hidden="true">{name.charAt(0)}</span>
        <div className="ft-ml-detail-id">
          <h3 className="ft-ml-detail-name">{name}</h3>
          <span className="ft-ml-room-count">
            <Icon name="community" size={14} /> {DEMO_PLAYERS.length} {t('miniLeague:ml.members_count')}
          </span>
        </div>
        <div className="ft-ml-invite">
          <span className="ft-ml-invite-label">{t('miniLeague:ml.invite_code')}</span>
          <code className="ft-ml-invite-code">{INVITE_CODE}</code>
        </div>
      </header>
      <Podium
        label={t('miniLeague:ml.podium')}
        pointsLabel={t('miniLeague:ml.col_points')}
        items={DEMO_PLAYERS.slice(0, 3).map((p, i) => ({
          key: p.nameKey, rank: i + 1, name: t(p.nameKey), avatarUrl: null, points: p.points, flair: p.badge, meta: record(p),
        }))}
      />
      <div className="ft-ml-table-wrap">
        <table className="table align-middle mb-0 ft-ml-table">
          <caption className="visually-hidden">{t('miniLeague:ml.board_caption', { name })}</caption>
          <thead>
            <tr>
              <th scope="col" className="ft-col-pos">{t('miniLeague:ml.col_rank')}</th>
              <th scope="col">{t('miniLeague:ml.col_member')}</th>
              <th scope="col" className="text-center ft-ml-col-pts">{t('miniLeague:ml.col_points')}</th>
            </tr>
          </thead>
          <tbody>
            {DEMO_PLAYERS.slice(3).map((p, i) => (
              <tr key={p.nameKey}>
                <td className="ft-col-pos"><span className="ft-pos">{i + 4}</span></td>
                <td>
                  <span className="ft-ml-member">{t(p.nameKey)}<BadgeFlair code={p.badge} /></span>
                  <span className="ft-ml-member-sub">{record(p)}</span>
                </td>
                <td className="text-center ft-ml-col-pts"><span className="ft-lb-points">{p.points}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

export default function LandingMiniLeague({ onOpen }) {
  const { t } = useTranslation()
  const [badge, setBadge] = useState('WEEKLY_KING')
  const meta = BADGE_META[badge]
  return (
    <section id="ft-land-mini" className="ft-land-section ft-land-mini" aria-labelledby="ft-land-mini-title" tabIndex={-1}>
      <div className="ft-container">
        <div className="ft-land-mini-top">
          <Reveal from="left">
            <Room />
          </Reveal>
          <Reveal className="ft-land-side">
            <h2 id="ft-land-mini-title" className="ft-land-h2">{t('landing:mini.title')}</h2>
            <p className="ft-land-sub">{t('landing:mini.lead')}</p>
            <SectionLink onClick={onOpen}>{t('landing:mini.open')}</SectionLink>
            <p className="ft-land-demo">{t('landing:demo.accounts')}</p>
          </Reveal>
        </div>

        <Reveal className="ft-land-shelf">
          <h3 className="ft-land-h3">{t('landing:mini.badges_title')}</h3>
          <p>{t('landing:mini.badges_text')}</p>
          <ul className="ft-land-badges">
            {BADGES.map((code, i) => (
              <li key={code} style={{ '--i': i }}>
                <button type="button" aria-pressed={badge === code} aria-label={t(BADGE_META[code].titleKey)}
                  title={t(BADGE_META[code].titleKey)} onClick={() => setBadge(code)}>
                  <BadgeEmblem code={code} size={92} />
                </button>
              </li>
            ))}
          </ul>
          <p className="ft-land-badge-info" role="status">
            <b>{t(meta.titleKey)}</b>
            <span>{t(meta.descKey)}</span>
          </p>
        </Reveal>
      </div>
    </section>
  )
}
