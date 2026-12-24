import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { shortTeamName } from '../utils'
import { LEAGUES } from '../constants'
import { LIVE_STATUSES, useTodayMatches } from '../useLiveMatches'
import { Icon } from './icons'
import { StatusChip, statusKind } from './MatchStatus'
import { formatTime } from '../i18n/format'

/** Toc do chay, pixel moi giay. Doc thoai mai o muc nay, khong phai duoi mat theo. */
const SPEED_PX_PER_S = 70
/** Vuot/cuon tay xong bao lau thi bang tu chay lai (neu nguoi dung khong bam Tam dung). */
const RESUME_AFTER_MS = 4000

const LEAGUE_CODES = new Set(LEAGUES.map((l) => l.code))

function prefersReducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
}

/** Vi tri translateX hien tai cua bang chay (dang o giua animation). */
function currentOffset(track) {
  if (!track) return 0
  const tf = getComputedStyle(track).transform
  if (!tf || tf === 'none') return 0
  return new DOMMatrixReadOnly(tf).m41
}

/**
 * Thanh ty so kieu bang dien truyen hinh, dat ngay duoi header.
 *
 * Nguon tran lay tu useTodayMatches - dung chung voi bang xep hang, de "the nao la
 * dang da" chi dinh nghia o MOT cho. Component nay KHONG goi them API nao.
 *
 * Hai che do:
 * - TU CHAY (mac dinh): bang truot ngang 70px/giay. Ro chuot vao thi dung tam.
 * - CUON TAY: bam nut Tam dung, hoac dang dung ban phim/vuot tay trong bang, hoac may bat
 *   "giam chuyen dong". Khung thanh vung cuon ngang that (chuot, cham, phim mui ten).
 * Doi che do thi giu nguyen vi tri dang thay - khong nhay ve dau.
 *
 * Trai mua giai thi khong co tran nao -> component tu tra null, khong de lai thanh
 * rong chiem cho.
 */
export default function LiveTicker({ onSelectMatch }) {
  const { t, i18n: { language: lang } } = useTranslation()
  const matches = useTodayMatches()

  const viewportRef = useRef(null)
  const trackRef = useRef(null)
  const setRef = useRef(null)
  const [motion, setMotion] = useState({ copies: 1, from: 0, to: 0, duration: 20, setWidth: 0, fits: true })

  // Nguoi dung da bam Tam dung (giu nguyen ca khi roi chuot / doi focus)
  const [userPaused, setUserPaused] = useState(false)
  const [reduced, setReduced] = useState(prefersReducedMotion)
  // Tam giu o che do cuon tay vi dang focus ban phim / vuot tay trong bang
  const [held, setHeld] = useState(false)
  const [hover, setHover] = useState(false)

  /*
   * May bat "giam chuyen dong": LUON cuon tay va an nut chay/dung. Quy tac giam chuyen dong
   * chung cua app (cuoi index.css) ep moi animation ve 0.001ms - neu cho chay, bang se nhay
   * toi diem cuoi va bien mat.
   */
  const paused = reduced || userPaused
  const manual = paused || held

  // Vi tri can giu khi doi che do: do TRUOC khi doi (luc animation con dang chay)
  const pendingOffset = useRef(null)
  const focusInside = useRef(false)
  const hoverRef = useRef(false)
  const resumeTimer = useRef(null)
  const prevManual = useRef(manual)

  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)')
    if (!mq) return undefined
    const onChange = () => setReduced(mq.matches)
    mq.addEventListener?.('change', onChange)
    return () => mq.removeEventListener?.('change', onChange)
  }, [])

  useEffect(() => () => clearTimeout(resumeTimer.current), [])

  /*
   * HAI KIEU CHAY khac han nhau, chon theo noi dung co dai hon khung hay khong.
   *
   * a) Noi dung DAI HON khung (nhieu tran): lap du ban sao cho kin, chay vong lien
   *    tuc, het mot ban sao thi nhay ve 0 - mat khong thay diem noi.
   *
   * b) Noi dung NGAN HON khung (1-2 tran): chi MOT ban duy nhat, di tu mep phai sang
   *    het mep trai roi quay lai. Lap cho kin o truong hop nay se ra canh mot tran bi
   *    nhan ban chuc lan nam canh nhau - nhin nhu bi ket dia.
   *
   * Toc do co dinh 70px/giay cho ca hai -> it tran hay nhieu tran deu mot nhip.
   */
  useLayoutEffect(() => {
    const viewport = viewportRef.current
    const oneSet = setRef.current
    if (!viewport || !oneSet || matches.length === 0) return undefined

    const measure = () => {
      const setWidth = oneSet.scrollWidth
      const viewWidth = viewport.clientWidth
      if (setWidth <= 0 || viewWidth <= 0) return

      if (setWidth > viewWidth) {
        setMotion({
          copies: Math.max(2, Math.ceil((viewWidth * 2) / setWidth)),
          from: 0,
          to: -setWidth,
          duration: Math.max(12, setWidth / SPEED_PX_PER_S),
          setWidth,
          fits: false,
        })
      } else {
        setMotion({
          copies: 1,
          from: viewWidth,
          to: -setWidth,
          duration: Math.max(10, (viewWidth + setWidth) / SPEED_PX_PER_S),
          setWidth,
          fits: true,
        })
      }
    }

    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(viewport)
    return () => observer.disconnect()
    // Do lai moi khi danh sach tran doi (do dai noi dung thay doi theo)
  }, [matches])

  /*
   * Chuyen che do ma GIU vi tri:
   * - tu chay -> cuon tay: animation dung o x px -> dat scrollLeft = -x (noi dung dung yen).
   * - cuon tay -> tu chay: tinh nguoc tu scrollLeft ra tien do animation, cho animation
   *   chay tiep tu do bang animation-delay am.
   */
  useLayoutEffect(() => {
    const viewport = viewportRef.current
    const track = trackRef.current
    const wasManual = prevManual.current
    prevManual.current = manual
    if (!viewport || !track || wasManual === manual) return

    const { copies, from, to, duration, setWidth } = motion
    if (manual) {
      const x = pendingOffset.current ?? 0
      pendingOffset.current = null
      if (x > 0) {
        // Noi dung ngan dang truot vao tu ben phai: truot mem ve mep trai thay vi nhay
        viewport.scrollLeft = 0
        if (!prefersReducedMotion()) {
          track.style.transform = `translateX(${x}px)`
          void track.offsetWidth // ep trinh duyet ghi nhan vi tri dau truoc khi chuyen
          track.style.transition = 'transform 360ms var(--ft-ease)'
          track.style.transform = ''
          const done = () => { track.style.transition = '' }
          track.addEventListener('transitionend', done, { once: true })
        }
      } else {
        viewport.scrollLeft = -x
      }
      // Dang focus mot tran nam ngoai tam nhin -> keo no vao
      const active = document.activeElement
      if (focusInside.current && viewport.contains(active)) {
        active.scrollIntoView({ block: 'nearest', inline: 'nearest' })
      }
    } else {
      const s = viewport.scrollLeft
      let progress = 0
      if (copies > 1 && setWidth > 0) progress = (s % setWidth) / setWidth
      else if (from !== to) progress = Math.min(1, Math.max(0, (from + s) / (from - to)))
      track.style.animationDelay = `${-(progress * duration).toFixed(3)}s`
      viewport.scrollLeft = 0
    }
  }, [manual, motion])

  if (matches.length === 0) return null

  /** Chup vi tri ngay luc nay, truoc khi state doi sang cuon tay. */
  const captureOffset = () => {
    if (!manual) pendingOffset.current = currentOffset(trackRef.current)
  }

  const armResume = () => {
    clearTimeout(resumeTimer.current)
    resumeTimer.current = setTimeout(function check() {
      if (focusInside.current || hoverRef.current) {
        resumeTimer.current = setTimeout(check, RESUME_AFTER_MS)
        return
      }
      setHeld(false)
    }, RESUME_AFTER_MS)
  }

  const hold = () => {
    if (!manual) captureOffset()
    setHeld(true)
  }

  const togglePause = () => {
    if (!paused) captureOffset()
    setUserPaused(!paused)
  }

  const scrollStep = (dir) => {
    const viewport = viewportRef.current
    if (!viewport) return
    viewport.scrollBy({
      left: dir * Math.max(160, viewport.clientWidth * 0.8),
      behavior: prefersReducedMotion() ? 'auto' : 'smooth',
    })
  }

  const timeOf = (utcDate) =>
    formatTime(new Date(utcDate), lang, {
      hour: '2-digit',
      minute: '2-digit',
    })

  const hasLive = matches.some((m) => LIVE_STATUSES.has(m.status))

  /*
   * Moi tran la mot <button> that. Ban sao (de chay vong) van BAM DUOC bang chuot/cham
   * (khong de lai o "chet"), nhung tabIndex=-1 va nam trong aria-hidden -> ban phim va
   * trinh doc man hinh chi gap moi tran MOT lan.
   */
  const renderItem = (m, key, clone) => {
    // Trang thai doi chieu qua MatchStatus - cung nhan voi lich thi dau / ket qua (F-36)
    const kind = statusKind(m.status)
    const live = kind === 'live'
    const onBreak = kind === 'break'
    const finished = kind === 'ft'
    const hasScore = m.homeScore != null && m.awayScore != null
    const code = LEAGUE_CODES.has(m.competition) ? m.competition : undefined

    return (
      <button
        type="button"
        key={key}
        className={`ft-ticker-item${live || onBreak ? ' is-live' : ''}${finished ? ' is-ft' : ''}`}
        data-league={code}
        tabIndex={clone ? -1 : undefined}
        onClick={() => onSelectMatch?.(m.id)}
      >
        <span className="ft-ticker-comp">{m.competition}</span>
        <span className="ft-ticker-team ft-ticker-home">
          {m.homeCrest && (
            <img src={m.homeCrest} alt="" width="18" height="18" loading="lazy" decoding="async" />
          )}
          <span className="ft-ticker-name">{shortTeamName(m.homeTeam)}</span>
        </span>
        {hasScore ? (
          <span className="ft-ticker-score">
            {live && <span className="ft-live-dot" aria-hidden="true" />}
            <span>{m.homeScore}</span>
            <span className="ft-ticker-sep" aria-hidden="true">–</span>
            <span>{m.awayScore}</span>
          </span>
        ) : (
          <span className="ft-ticker-score ft-ticker-kickoff">{timeOf(m.utcDate)}</span>
        )}
        <span className="ft-ticker-team ft-ticker-away">
          <span className="ft-ticker-name">{shortTeamName(m.awayTeam)}</span>
          {m.awayCrest && (
            <img src={m.awayCrest} alt="" width="18" height="18" loading="lazy" decoding="async" />
          )}
        </span>
        {/* Dang da: o ty so do + cham da noi ro (nhan dau thanh cung ghi Truc tiep) -> khong lap chip chu, chi giu chu
            cho trinh doc man hinh. Nghi / KT / hoan: giu chip chu ngan. */}
        {live ? (
          <span className="visually-hidden">{t('football:ticker.live')}</span>
        ) : (
          <StatusChip status={m.status} className="ft-ticker-status" />
        )}
      </button>
    )
  }

  const canStep = manual && !motion.fits

  return (
    <section
      className={`ft-ticker${manual ? ' is-manual' : ''}${hover ? ' is-hover' : ''}`}
      aria-label={t('football:ticker.region')}
      data-bs-theme="dark"
    >
      {/*
        Nhan doi theo tinh hinh that: co tran dang da thi bao "TRUC TIEP" mau do, khong
        thi la "TRAN DAU". Goi tat ca la "TY SO" thi sai voi cac tran chua da - chung
        moi chi co gio, chua co ti so nao.
      */}
      <div className={hasLive ? 'ft-ticker-label live' : 'ft-ticker-label'}>
        {hasLive && <span className="ft-live-dot" aria-hidden="true" />}
        {hasLive ? t('football:ticker.label_live') : t('football:ticker.label')}
      </div>

      <div
        className="ft-ticker-viewport"
        ref={viewportRef}
        onMouseEnter={() => { hoverRef.current = true; setHover(true) }}
        onMouseLeave={() => { hoverRef.current = false; setHover(false) }}
        onFocus={() => {
          focusInside.current = true
          hold()
        }}
        onBlur={(e) => {
          if (e.currentTarget.contains(e.relatedTarget)) return
          focusInside.current = false
          armResume()
        }}
        onPointerDown={(e) => {
          if (e.pointerType !== 'mouse') {
            hold()
            armResume()
          }
        }}
        onWheel={(e) => {
          // Cuon ngang bang trackpad/shift+lan chuot khi dang tu chay -> chuyen sang cuon tay
          if (!manual && Math.abs(e.deltaX) > Math.abs(e.deltaY)) {
            hold()
            armResume()
          }
        }}
        onScroll={() => {
          if (held && !paused) armResume()
        }}
      >
        {/*
          Bang chay gom `copies` BAN SAO giong het nhau cua danh sach tran.
          Chay het mot ban sao thi nhay ve 0 - luc do ban sao ke tiep dang o dung
          vi tri cu, mat khong thay diem noi.
        */}
        <div
          ref={trackRef}
          className="ft-ticker-track"
          style={{
            '--ft-ticker-from': `${motion.from}px`,
            '--ft-ticker-to': `${motion.to}px`,
            '--ft-ticker-duration': `${motion.duration}s`,
          }}
        >
          {Array.from({ length: motion.copies }, (_, copy) => (
            <span
              key={copy}
              ref={copy === 0 ? setRef : undefined}
              className="ft-ticker-set"
              // Chi ban sao dau tien duoc trinh doc man hinh doc, tranh doc lap lai
              aria-hidden={copy > 0 ? 'true' : undefined}
            >
              {matches.map((m) => renderItem(m, `${copy}-${m.id}`, copy > 0))}
            </span>
          ))}
        </div>
      </div>

      <div className="ft-ticker-controls">
        {canStep && (
          <>
            <button type="button" className="ft-ticker-btn" onClick={() => scrollStep(-1)}
              aria-label={t('football:ticker.prev')} title={t('football:ticker.prev')}>
              <Icon name="chevron-left" />
            </button>
            <button type="button" className="ft-ticker-btn" onClick={() => scrollStep(1)}
              aria-label={t('football:ticker.next')} title={t('football:ticker.next')}>
              <Icon name="chevron-right" />
            </button>
          </>
        )}
        {!reduced && (
          <button
            type="button"
            className="ft-ticker-btn"
            onClick={togglePause}
            // Nut bat/tat: ten co dinh "Tam dung", trang thai nam o aria-pressed (tranh doi ca ten lan trang thai)
            aria-pressed={paused}
            aria-label={t('football:ticker.pause')}
            title={paused ? t('football:ticker.play') : t('football:ticker.pause')}
          >
            <Icon name={paused ? 'play' : 'pause'} />
          </button>
        )}
      </div>
    </section>
  )
}
