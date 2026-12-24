import { useEffect, useState } from 'react'
import { API_BASE } from '../api'
import { LEAGUES } from '../constants'
import { useTranslation } from 'react-i18next'
import EmptyState from './EmptyState'
import ErrorState from './ErrorState'
import { Icon } from './icons'
import Loading from './Loading'
import MatchRow from './MatchRow'
import { statusKind } from './MatchStatus'
import { formatDate } from '../i18n/format'

// Cua so ma MatchSyncService dong bo san trong DB (2 ngay truoc -> 14 ngay toi).
// Ra ngoai khoang nay se khong co du lieu, nen chan luon o UI.
const MIN_OFFSET = -2
const MAX_OFFSET = 14

/** Moc dau/cuoi ngay theo MUI GIO NGUOI DUNG, doi sang ISO de gui len backend. */
function dayRange(offset) {
  const start = new Date()
  start.setDate(start.getDate() + offset)
  start.setHours(0, 0, 0, 0)
  const end = new Date(start)
  end.setDate(end.getDate() + 1)
  return { from: start.toISOString(), to: end.toISOString(), date: start }
}

/*
 * Nhom trang thai cho bo loc (chi hien thi, khong doi du lieu): dang da + nghi = "dang da"; chua da + hoan / huy =
 * "sap da"; da xong = "da xong". Thu tu trong moi giai: dang da truoc, roi sap da, da xong, hoan; cung nhom theo gio.
 */
const BUCKET = { live: 'live', break: 'live', scheduled: 'upcoming', off: 'upcoming', ft: 'finished' }
const KIND_ORDER = { live: 0, break: 0, scheduled: 1, ft: 2, off: 3 }
const FILTERS = ['all', 'live', 'upcoming', 'finished']

/**
 * Trang Hom nay = Match Center (Phase 8 Package 2): tran cua MOI giai trong 1 ngay, nhom theo giai.
 * Doc tu DB (MatchSyncService dong bo moi 30 phut) nen ti so co the tre toi 30 phut. Mot request moi lan doi ngay,
 * bo loc trang thai chay tren du lieu da tai (khong goi them API).
 */
export default function TodayMatches({ onBack, onSelectMatch, favorites = [] }) {
  const { t, i18n: { language: lang } } = useTranslation()
  const [offset, setOffset] = useState(0)
  const [matches, setMatches] = useState([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [filter, setFilter] = useState('all')

  const { from, to, date } = dayRange(offset)

  useEffect(() => {
    setLoading(true)
    setError(null)

    fetch(`${API_BASE}/matches/range?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`)
      .then((res) => {
        if (!res.ok) throw new Error(`Loi ${res.status}`)
        return res.json()
      })
      .then((data) => setMatches(data))
      .catch((err) => setError(err))
      .finally(() => setLoading(false))
    // from/to duoc tinh tu offset nen chi can theo doi offset
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [offset])

    const bucketOf = (m) => BUCKET[statusKind(m.status)]
  const counts = { all: matches.length, live: 0, upcoming: 0, finished: 0 }
  for (const m of matches) counts[bucketOf(m)] += 1
  const visible = filter === 'all' ? matches : matches.filter((m) => bucketOf(m) === filter)
  const byStatus = (a, b) =>
    KIND_ORDER[statusKind(a.status)] - KIND_ORDER[statusKind(b.status)] || new Date(a.utcDate) - new Date(b.utcDate)

  // Giu dung thu tu giai nhu tab chon giai o trang chinh
  const groups = LEAGUES.map((l) => ({
    code: l.code,
    short: l.short,
    name: l.name,
    matches: visible.filter((m) => m.competition === l.code).sort(byStatus),
  })).filter((g) => g.matches.length > 0)

  /*
   * Tran cua doi dang theo doi duoc gom rieng len dau trang.
   *
   * VAN GIU CHUNG trong nhom giai ben duoi chu khong cat ra: mot tran bien mat khoi
   * giai cua no la kho hieu hon nhieu so voi viec no xuat hien hai lan. Dau ★ o duoi
   * cho biet vi sao no duoc dua len tren.
   */
  const followedIds = new Set(favorites.map((f) => f.teamId))
  const isMine = (m) => followedIds.has(m.homeTeamId) || followedIds.has(m.awayTeamId)
  const myMatches = followedIds.size ? visible.filter(isMine).sort(byStatus) : []

  const dayLabel =
    offset === 0
      ? t('football:today.label')
      : formatDate(date, lang, { weekday: 'short', day: '2-digit', month: '2-digit' })
  const fullDate = formatDate(date, lang, { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' })
  const star = <Icon name="star" size={13} title={t('football:today.my_teams')} className="ft-icon-inline" />

  const rows = (list, withStar) => (
    <ul className="ft-mgroup-list ft-stagger">
      {list.map((m) => (
        <li key={m.id}>
          <MatchRow
            match={m}
            hide={['scheduled']}
            lead={withStar && isMine(m) ? star : null}
            onSelect={onSelectMatch}
          />
        </li>
      ))}
    </ul>
  )

  return (
    <div className="ft-fade ft-today">
      <button className="btn btn-link ps-0 mb-3" onClick={onBack}>
        {t('common:back.default')}
      </button>

      <section className="ft-mc-head" data-bs-theme="dark" aria-labelledby="ft-mc-title">
        <div className="ft-mc-top">
          <div className="ft-mc-heading">
            <h2 id="ft-mc-title" className="ft-mc-title">{t('football:today.title')}</h2>
            <span className="ft-mc-date">{fullDate}</span>
          </div>
          <div className="ft-day-nav">
            <button
              className="btn btn-sm"
              onClick={() => setOffset((o) => o - 1)}
              disabled={offset <= MIN_OFFSET}
              aria-label={t('football:today.prev_day')}
            >
              <Icon name="chevron-left" size={16} />
            </button>
            <span className="ft-day-label">{dayLabel}</span>
            <button
              className="btn btn-sm"
              onClick={() => setOffset((o) => o + 1)}
              disabled={offset >= MAX_OFFSET}
              aria-label={t('football:today.next_day')}
            >
              <Icon name="chevron-right" size={16} />
            </button>
          </div>
        </div>

        {/* Bo loc trang thai: so tran tung nhom tu du lieu da tai; dang tai -> "–" (giu cho, khong nhay bo cuc) */}
        <div className="ft-mc-filters" role="group" aria-label={t('football:today.filter_label')}>
          {FILTERS.map((f) => (
            <button
              key={f}
              type="button"
              className={`ft-mc-filter is-${f}${filter === f ? ' active' : ''}${f === 'live' && counts.live > 0 && !loading ? ' has-live' : ''}`}
              aria-pressed={filter === f}
              onClick={() => setFilter(f)}
            >
              {f === 'live' && counts.live > 0 && <span className="ft-live-dot" aria-hidden="true" />}
              {t(`football:today.filter_${f}`)}
              <span className="ft-mc-count ft-num">{loading || error ? '–' : counts[f]}</span>
            </button>
          ))}
        </div>
      </section>

      {loading && <Loading variant="matches" rows={5} />}
      {error && <ErrorState error={error} />}

      {!loading && !error && matches.length === 0 && (
        <EmptyState icon="calendar">{t('football:today.empty')}</EmptyState>
      )}
      {!loading && !error && matches.length > 0 && visible.length === 0 && (
        <EmptyState icon="calendar">{t('football:today.filter_empty')}</EmptyState>
      )}

      {!loading && !error && (
        <div className="ft-mc-groups">
          {myMatches.length > 0 && (
            <section className="ft-mgroup has-side ft-mc-group is-mine">
              <h3 className="ft-mgroup-head">
                <span className="ft-mc-badge is-mine" aria-hidden="true">{star}</span>
                <span className="ft-mc-group-name">{t('football:today.my_teams')}</span>
                <span className="ft-mgroup-aside ft-num">{myMatches.length}</span>
              </h3>
              {rows(myMatches, false)}
            </section>
          )}

          {groups.map((g) => {
            const live = g.matches.filter((m) => bucketOf(m) === 'live').length
            return (
              <section
                key={g.code}
                className={`ft-mgroup ft-mc-group${g.matches.some(isMine) ? ' has-side' : ''}`}
                data-league={g.code}
              >
                <h3 className="ft-mgroup-head">
                  <span className="ft-comp-badge ft-mc-badge" aria-hidden="true">{g.short}</span>
                  <span className="ft-mc-group-name">{g.name}</span>
                  {live > 0 && (
                    <span className="ft-status is-live ft-mc-live">
                      <span className="ft-live-dot" aria-hidden="true" />
                      <span className="ft-num">{live}</span>
                      <span className="visually-hidden">{t('football:today.filter_live')}</span>
                    </span>
                  )}
                  <span className="ft-mgroup-aside ft-num">{g.matches.length}</span>
                </h3>
                {rows(g.matches, true)}
              </section>
            )
          })}
        </div>
      )}

      {!loading && !error && matches.length > 0 && (
        <p className="ft-legend text-secondary ps-1 mt-3">{t('football:today.sync_note')}</p>
      )}
    </div>
  )
}
