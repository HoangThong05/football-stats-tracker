import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { formatDate } from '../../i18n/format'
import { STADIUM } from '../../stadiumArt'
import { shortTeamName } from '../../utils'
import { Icon } from '../icons'
import PredictionHistoryRow, { outcomeOf } from '../PredictionHistoryRow'
import PredictionPointsChart from '../PredictionPointsChart'
import { ScoreStepper } from '../PredictionsView'
import Reveal from './Reveal'
import SectionLink from './SectionLink'
import snapshot from './snapshot.json'

/** Cung luat voi PredictionScoringService o backend: 3 dung ti so, 1 dung ket qua, 0 truot; x2 nhan doi. Chi de choi thu. */
function trialPoints(home, away, m, doubled) {
  const base = home === m.homeScore && away === m.awayScore ? 3
    : Math.sign(home - away) === Math.sign(m.homeScore - m.awayScore) ? 1 : 0
  return doubled ? base * 2 : base
}

const VERDICT = {
  exact: 'landing:arena.verdict_exact',
  outcome: 'landing:arena.verdict_outcome',
  miss: 'landing:arena.verdict_miss',
}

const HISTORY = snapshot.history.map(({ guess, doubled, ...m }) => ({
  ...m,
  matchId: m.id,
  competition: 'PL',
  predictedHomeScore: guess[0],
  predictedAwayScore: guess[1],
  actualHomeScore: m.homeScore,
  actualAwayScore: m.awayScore,
  points: trialPoints(guess[0], guess[1], m, doubled),
}))

/** Choi thu tren mot tran DA da xong (ty so that). Moi thu nam trong state cua trang, khong gui di dau. */
function Trial({ match: m }) {
  const { t, i18n: { language: lang } } = useTranslation()
  const [guess, setGuess] = useState({ home: '', away: '' })
  const [doubled, setDoubled] = useState(false)
  const [points, setPoints] = useState(null)
  const done = points != null
  const valid = [guess.home, guess.away].every((v) => /^\d{1,2}$/.test(v))
  const names = { home: shortTeamName(m.homeTeam), away: shortTeamName(m.awayTeam) }
  const outcome = outcomeOf(points)

  const again = () => {
    setPoints(null)
    setGuess({ home: '', away: '' })
    setDoubled(false)
  }

  const team = (side, crest) => (
    <div className={`ft-pcard-team ft-pcard-${side}`}>
      <span className="ft-pcard-name">{names[side]}</span>
      <span className="ft-pcard-crest"><img src={crest} alt="" width="72" height="72" loading="lazy" /></span>
    </div>
  )
  const stepper = (side) => (
    <ScoreStepper t={t} value={guess[side]} disabled={done} label={t('predictions:predict.goals_of', { team: names[side] })}
      onChange={(v) => setGuess((g) => ({ ...g, [side]: v }))} />
  )

  return (
    <div className={`ft-land-trial${doubled ? ' is-doubled' : ''}${done ? ` is-${outcome}` : ''}`}>
      <p className="ft-land-trial-meta">
        <span>{formatDate(m.utcDate, lang, { day: '2-digit', month: '2-digit', year: 'numeric' })} · {t('football:matchday.label')} {m.matchday}</span>
        <span>{t('landing:arena.trial_note')}</span>
      </p>
      <div className="ft-pcard-main">
        {team('home', m.homeCrest)}
        <div className="ft-pcard-score" role="group" aria-label={`${names.home} – ${names.away}`}>
          {stepper('home')}
          <span className="ft-pcard-sep" aria-hidden="true">–</span>
          {stepper('away')}
        </div>
        {team('away', m.awayCrest)}
      </div>
      <div className="ft-land-trial-act">
        <button type="button" className={`btn ft-x2-btn ${doubled ? 'is-on is-activated' : 'is-available'}`} aria-pressed={doubled}
          disabled={done} aria-label={t('landing:arena.x2')} title={t('landing:arena.x2')} onClick={() => setDoubled((v) => !v)}>
          {t('predictions:x2.mark')}
        </button>
        <button type="button" className="btn btn-primary" disabled={!done && !valid}
          onClick={done ? again : () => setPoints(trialPoints(Number(guess.home), Number(guess.away), m, doubled))}>
          {done ? t('landing:arena.again') : t('landing:arena.reveal')}
        </button>
      </div>
      <div className="ft-land-verdict" role="status">
        {done && (
          <>
            <span className="ft-land-verdict-final">
              {t('landing:arena.final')} <b className="ft-num">{m.homeScore}–{m.awayScore}</b>
            </span>
            <span className="ft-land-verdict-text">{t(VERDICT[outcome])}</span>
            <span className={`ft-myp-points is-${outcome}`}>
              <Icon name={outcome === 'exact' ? 'target' : outcome === 'outcome' ? 'check' : 'close'} size={16} />
              {t('landing:arena.points', { count: points })}
            </span>
          </>
        )}
      </div>
    </div>
  )
}

/** San du doan: phan toi o ca hai theme (nhu hero), choi thu that + luat diem + lich su cua tai khoan minh hoa. */
export default function LandingArena({ onOpen }) {
  const { t } = useTranslation()
  return (
    <section id="ft-land-arena" className="ft-land-section ft-land-arena" data-bs-theme="dark" aria-labelledby="ft-land-arena-title" tabIndex={-1}>
      <img className="ft-land-arena-bg" src={STADIUM.desktop} alt="" loading="lazy" decoding="async" />
      <div className="ft-container">
        <div className="ft-land-arena-top">
          <Reveal>
            <h2 id="ft-land-arena-title" className="ft-land-h2">{t('landing:arena.title')}</h2>
            <p className="ft-land-sub">{t('landing:arena.lead')}</p>
            <ul className="ft-land-rules" aria-label={t('landing:arena.rules_label')}>
              <li className="is-exact"><b className="ft-num">3</b> <span>{t('landing:arena.rule_exact')}</span></li>
              <li className="is-outcome"><b className="ft-num">1</b> <span>{t('landing:arena.rule_outcome')}</span></li>
              <li className="is-x2"><b>{t('predictions:x2.mark')}</b> <span>{t('landing:arena.rule_x2')}</span></li>
            </ul>
          </Reveal>
          <Reveal from="right"><Trial match={snapshot.trial} /></Reveal>
        </div>

        <div className="ft-land-record">
          <Reveal from="left" className="ft-land-record-side">
            <h3 className="ft-land-h3">{t('landing:arena.history_title')}</h3>
            <p>{t('landing:arena.history_text')}</p>
            <PredictionPointsChart history={HISTORY} />
          </Reveal>
          <Reveal>
            <p className="ft-land-demo">{t('landing:demo.history')}</p>
            <ul className="ft-myp-list">
              {HISTORY.slice(0, 5).map((h) => <PredictionHistoryRow key={h.matchId} item={h} />)}
            </ul>
            <SectionLink onClick={onOpen}>{t('landing:arena.open')}</SectionLink>
          </Reveal>
        </div>
      </div>
    </section>
  )
}
