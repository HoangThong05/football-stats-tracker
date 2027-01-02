import { useTranslation } from 'react-i18next'
import { LEAGUES } from '../../constants'
import { formatNumber } from '../../i18n/format'
import { abilityAxes, EXACT_BENCHMARK, MIN_RATE, MIN_SETTLED, MIN_X2 } from '../../predictionAnalytics'
import EmptyState from '../EmptyState'
import AbilityRadar from './AbilityRadar'

const AXIS_TEXT = {
  accuracy: { labelKey: 'predictions:ability.accuracy', rawKey: 'predictions:ability.raw_accuracy' },
  exact: { labelKey: 'predictions:ability.exact', rawKey: 'predictions:ability.raw_exact' },
  form: { labelKey: 'predictions:ability.form', rawKey: 'predictions:ability.raw_form' },
  x2: { labelKey: 'predictions:ability.x2', rawKey: 'predictions:ability.raw_x2' },
  consistency: { labelKey: 'predictions:ability.consistency', rawKey: 'predictions:ability.raw_consistency' },
}

const leagueName = (code) => LEAGUES.find((l) => l.code === code)?.name || code

/** Tab Thong ke: radar nang luc, diem goc / thuong x2 / diem nhan, thanh tich theo giai. */
export default function ProfileAnalytics({ summary }) {
  const { t, i18n: { language: lang } } = useTranslation()
  if (summary.settled === 0) return <EmptyState icon="target">{t('predictions:perf.empty')}</EmptyState>

  const one = (v) => formatNumber(v, lang, { minimumFractionDigits: 1, maximumFractionDigits: 1 })
  const two = (v) => formatNumber(v, lang, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  const rate = (hit, of) => (of >= MIN_RATE ? `${Math.round((hit / of) * 100)}%` : `${hit}/${of}`)
  const axes = abilityAxes(summary).map((a) => ({ ...a, label: t(AXIS_TEXT[a.key].labelKey) }))
  const ready = summary.settled >= MIN_SETTLED
  const available = axes.filter((a) => a.value != null)
  const { x2 } = summary

  /** So that dung sau diem cua truc. */
  const detail = (a) => {
    if (a.key === 'x2' && !x2) return t('predictions:ability.x2_unknown')
    if (a.value == null) return t('predictions:ability.need_x2', { n: a.of, min: MIN_X2 })
    return t(AXIS_TEXT[a.key].rawKey, { hit: a.hit, n: a.of, pct: one((a.hit / a.of) * 100) })
  }

  return (
    <>
      <section className="ft-psec">
        <h4 className="ft-ptitle">{t('predictions:ability.title')}</h4>
        {ready ? (
          <>
            <p className="ft-pnote">
              {available.length === axes.length
                ? t('predictions:ability.subtitle', { n: summary.settled })
                : t('predictions:ability.subtitle_partial', { k: available.length, n: summary.settled })}
            </p>
            <div className="ft-ability-wrap">
              <AbilityRadar
                axes={axes}
                label={`${t('predictions:ability.title')}: ${axes.map((a) => `${a.label} ${a.value == null ? t('predictions:ability.missing') : Math.round(a.value)}`).join(', ')}`}
              />
              <ul className="ft-ability-list">
                {axes.map((a) => (
                  <li key={a.key} className={a.value == null ? 'is-missing' : undefined}>
                    <span className="ft-ability-name">{a.label}</span>
                    <span className="ft-ability-value ft-num">{a.value == null ? '—' : Math.round(a.value)}</span>
                    <span className="ft-pnote">{detail(a)}</span>
                  </li>
                ))}
              </ul>
            </div>
          </>
        ) : (
          <div className="ft-ability-locked">
            <div className="ft-pline"><span style={{ width: `${(summary.settled / MIN_SETTLED) * 100}%` }} /></div>
            <p className="ft-pnote">{t('predictions:ability.locked', { n: summary.settled, min: MIN_SETTLED })}</p>
          </div>
        )}
        <details className="ft-ability-how">
          <summary>{t('predictions:ability.how')}</summary>
          <ul>
            <li>{t('predictions:ability.how_accuracy')}</li>
            <li>{t('predictions:ability.how_exact', { pct: EXACT_BENCHMARK * 100 })}</li>
            <li>{t('predictions:ability.how_form')}</li>
            <li>{t('predictions:ability.how_x2', { min: MIN_X2 })}</li>
            <li>{t('predictions:ability.how_consistency')}</li>
          </ul>
        </details>
      </section>

      <section className="ft-psec">
        <h4 className="ft-ptitle">{t('predictions:points.title')}</h4>
        <dl className="ft-pfigures">
          <div><dt>{t('predictions:points.base')}</dt><dd className="ft-num">{summary.basePoints}</dd></div>
          <div><dt>{t('predictions:points.bonus')}</dt><dd className="ft-num">+{summary.bonusPoints}</dd></div>
          <div className="is-key"><dt>{t('predictions:points.awarded')}</dt><dd className="ft-num">{summary.awardedPoints}</dd></div>
          <div><dt>{t('predictions:points.avg')}</dt><dd className="ft-num">{two(summary.basePoints / summary.settled)}</dd></div>
          {x2 && <div><dt>{t('predictions:points.x2_hits')}</dt><dd className="ft-num">{x2.correct}/{x2.settled}</dd></div>}
        </dl>
        <p className="ft-pnote">{t('predictions:points.note')}</p>
      </section>

      {summary.competitions && (
        <section className="ft-psec">
          <h4 className="ft-ptitle">{t('predictions:bycomp.title')}</h4>
          <table className="ft-bycomp">
            <thead>
              <tr>
                <th scope="col">{t('predictions:bycomp.competition')}</th>
                <th scope="col">{t('predictions:bycomp.settled')}</th>
                <th scope="col">{t('predictions:bycomp.correct')}</th>
                <th scope="col">{t('predictions:bycomp.exact')}</th>
                <th scope="col">{t('predictions:bycomp.avg')}</th>
              </tr>
            </thead>
            <tbody>
              {summary.competitions.map((c) => (
                <tr key={c.competition}>
                  <th scope="row">{leagueName(c.competition)}</th>
                  <td className="ft-num">{c.settled}</td>
                  <td className="ft-num">
                    {rate(c.correct, c.settled)}
                    {c.settled >= MIN_RATE && (
                      <span className="ft-pline" aria-hidden="true"><span style={{ width: `${(c.correct / c.settled) * 100}%` }} /></span>
                    )}
                  </td>
                  <td className="ft-num">{c.exact}</td>
                  <td className="ft-num">{two(c.basePoints / c.settled)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="ft-pnote">{t('predictions:bycomp.note', { min: MIN_RATE })}</p>
        </section>
      )}
    </>
  )
}
