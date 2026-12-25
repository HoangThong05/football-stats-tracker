import { useTranslation } from 'react-i18next'
import { LEAGUES } from '../../constants'
import { formatDate } from '../../i18n/format'
import CompareTeams from '../CompareTeams'
import MatchList from '../MatchList'
import ScorersTable from '../ScorersTable'
import StandingsTable from '../StandingsTable'
import Reveal, { NearView } from './Reveal'
import SectionLink from './SectionLink'
import snapshot from './snapshot.json'

const PL = LEAGUES.find((l) => l.code === 'PL')
const noop = () => {}

/**
 * Phan tich bong da: chinh cac component cua app, so lieu THAT chup mot lan (snapshot.json, ghi ngay tren trang).
 * Khong goi backend: bang xep hang live={false}, so sanh headToHead={false}.
 */
export default function LandingAnalytics({ onOpenLeague, onSelectTeam }) {
  const { t, i18n: { language: lang } } = useTranslation()
  const date = formatDate(`${snapshot.takenAt}T12:00:00`, lang, { day: '2-digit', month: '2-digit', year: 'numeric' })

  return (
    <section id="ft-land-analytics" className="ft-land-section ft-land-analytics" aria-labelledby="ft-land-analytics-title" tabIndex={-1}>
      <div className="ft-container">
        <Reveal className="ft-land-head">
          <h2 id="ft-land-analytics-title" className="ft-land-h2">{t('landing:analytics.title')}</h2>
          <p className="ft-land-sub">{t('landing:analytics.lead')}</p>
        </Reveal>

        <div className="ft-land-stage">
          <Reveal className="ft-land-board" role="img" aria-label={t('landing:analytics.table_label')}>
            {/* Bang day du nam trong khung cat -> inert: khong de ban phim roi vao hang bi che */}
            <NearView className="ft-land-board-view">
              <div inert="">
                <StandingsTable rows={snapshot.standings} zones={PL.zones} league={PL} onSelectTeam={noop} live={false} />
              </div>
            </NearView>
          </Reveal>
          <Reveal from="left" className="ft-land-slip is-results">
            <h3 className="ft-land-slip-title">{t('football:view.results')}</h3>
            <MatchList matches={snapshot.results} showScore />
          </Reveal>
          <Reveal from="right" className="ft-land-slip is-fixtures">
            <h3 className="ft-land-slip-title">{t('football:view.upcoming')}</h3>
            <MatchList matches={snapshot.fixtures} />
          </Reveal>
        </div>
        <div className="ft-land-stage-foot">
          <p className="ft-land-source">{t('landing:analytics.snapshot', { date })}</p>
          <SectionLink onClick={() => onOpenLeague('PL')}>{t('landing:analytics.open')}</SectionLink>
        </div>

        <div className="ft-land-scorers">
          <Reveal className="ft-land-side">
            <h3 className="ft-land-h3">{t('landing:analytics.scorers_title')}</h3>
            <p>{t('landing:analytics.scorers_text')}</p>
          </Reveal>
          <Reveal>
            <NearView className="ft-land-scorers-view">
              <ScorersTable scorers={snapshot.scorers} onSelectTeam={onSelectTeam} />
            </NearView>
          </Reveal>
        </div>

        <div className="ft-land-duel">
          <Reveal className="ft-land-duel-head">
            <h3 className="ft-land-h3">{t('landing:analytics.compare_title')}</h3>
            <p>{t('landing:analytics.compare_text')}</p>
          </Reveal>
          <Reveal>
            <CompareTeams rows={snapshot.standings} onSelectTeam={onSelectTeam} headToHead={false} />
          </Reveal>
        </div>
      </div>
    </section>
  )
}
