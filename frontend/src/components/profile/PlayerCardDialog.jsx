import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { BADGE_META } from '../../constants'
import { formatDate } from '../../i18n/format'
import { CARD_H, CARD_W, cardBlob, drawPlayerCard } from '../../playerCard'
import { MIN_RATE } from '../../predictionAnalytics'
import { toast } from '../../ui/toast'
import { normalizeText } from '../../utils'
import FootballMark from '../FootballMark'
import Modal from '../Modal'
import { Icon } from '../icons'

/** Chia se duoc tep anh (dien thoai, mot so trinh duyet may tinh)? */
function canShareFiles() {
  try {
    return !!navigator.canShare?.({ files: [new File([''], 'card.png', { type: 'image/png' })] })
  } catch {
    return false
  }
}

/**
 * The nguoi choi: xem truoc + tai PNG. Chi nhan nhung gi von cong khai tren ho so (ten, anh, huy hieu ghim, so lieu da cham);
 * email khong duoc truyen vao day.
 */
export default function PlayerCardDialog({ name, avatarUrl, featured, summary, weeklyWins, onClose }) {
  const { t, i18n: { language: lang } } = useTranslation()
  const canvasRef = useRef(null)
  const artRef = useRef(null)
  const [state, setState] = useState('drawing') // drawing | ready | failed
  const badge = featured ? BADGE_META[featured] : null
  const { settled, correct } = summary

  const stats = [
    { label: t('predictions:stats.points'), value: summary.awardedPoints, key: true },
    { label: t('predictions:stats.predicted'), value: settled, note: t('predictions:stats.settled_only') },
    { label: t('predictions:stats.exact'), value: summary.exact },
    {
      label: t('predictions:stats.hit_rate'),
      value: !settled ? '—' : settled < MIN_RATE ? `${correct}/${settled}` : `${Math.round((correct / settled) * 100)}%`,
      note: settled >= MIN_RATE ? `${correct}/${settled}` : null,
    },
    { label: t('social:card.best_streak'), value: summary.longestStreak },
    { label: t('social:card.weekly_titles'), value: weeklyWins },
  ]
  const spoken = `${name}. ${badge ? `${t(badge.titleKey)}. ` : ''}${stats.map((s) => `${s.label}: ${s.value}`).join(', ')}.`

  useEffect(() => {
    let cancelled = false
    const canvas = document.createElement('canvas') // ve ngoai man hinh: mo lai / doi ngon ngu khong de hai lan ve chong nhau
    const [mark, glyph] = artRef.current.querySelectorAll('svg')
    drawPlayerCard(canvas, {
      name, avatarUrl, stats, mark, glyph,
      title: badge ? t(badge.titleKey) : null,
      cardLabel: t('social:card.title'),
      asOf: t('social:card.as_of', { date: formatDate(new Date(), lang) }),
      host: window.location.host,
    }).then(() => {
      if (cancelled) return
      const view = canvasRef.current
      view.width = CARD_W
      view.height = CARD_H
      view.getContext('2d').drawImage(canvas, 0, 0)
      setState('ready')
    }).catch((err) => {
      console.warn('[Football Tracker]', err)
      if (!cancelled) setState('failed')
    })
    return () => { cancelled = true }
    // Du lieu cua the khong doi trong luc hop thoai mo; chi ve lai khi doi ngon ngu
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang])

  const file = async () => {
    const slug = normalizeText(name).replace(/đ/g, 'd').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
    return new File([await cardBlob(canvasRef.current)], `player-card${slug ? `-${slug}` : ''}.png`, { type: 'image/png' })
  }

  const download = async () => {
    try {
      const png = await file()
      const url = URL.createObjectURL(png)
      const a = document.createElement('a')
      a.href = url
      a.download = png.name
      a.click()
      setTimeout(() => URL.revokeObjectURL(url), 10000)
    } catch (err) {
      console.warn('[Football Tracker]', err)
      toast.error(t('social:card.failed'))
    }
  }

  const share = async () => {
    try {
      await navigator.share({ files: [await file()], title: name })
    } catch (err) {
      if (err?.name === 'AbortError') return // nguoi dung tu dong bang chia se
      console.warn('[Football Tracker]', err)
      toast.error(t('social:share.failed'))
    }
  }

  return (
    <Modal onClose={onClose} label={t('social:card.title')} size="lg">
      <div className="ft-gcard">
        <div className={`ft-gcard-stage is-${state}`}>
          <canvas ref={canvasRef} width={CARD_W} height={CARD_H} role="img" aria-label={spoken} />
        </div>
        <div className="ft-gcard-side">
          <h2 className="ft-gcard-title">{t('social:card.title')}</h2>
          <p className="ft-pnote">{t('social:card.about')}</p>
          {state === 'failed' && <p className="text-danger small" role="alert">{t('social:card.failed')}</p>}
          <button type="button" className="btn btn-primary" disabled={state !== 'ready'} onClick={download}>
            <Icon name="download" size={17} /> {t('social:card.download')}
          </button>
          {canShareFiles() && (
            <button type="button" className="btn btn-outline-secondary" disabled={state !== 'ready'} onClick={share}>
              <Icon name="share" size={17} /> {t('social:card.share')}
            </button>
          )}
        </div>
        {/* Nguon hinh cho canvas, khong hien */}
        <div ref={artRef} hidden>
          <FootballMark size={96} />
          {badge && <Icon name={badge.glyph} size={64} />}
        </div>
      </div>
    </Modal>
  )
}
