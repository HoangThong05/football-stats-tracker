import { useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { profilePath } from '../../entry'
import { toast } from '../../ui/toast'
import Modal from '../Modal'
import { Icon } from '../icons'

/** Chia se lien ket ho so cong khai: sao chep, hoac bang chia se cua may neu co. Lien ket chi chua id, khong co email. */
export default function ShareProfileDialog({ userId, name, onClose }) {
  const { t } = useTranslation()
  const inputRef = useRef(null)
  const [copied, setCopied] = useState(false)
  const url = window.location.origin + profilePath(userId)

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url)
      setCopied(true)
      toast.success(t('social:share.copied'))
    } catch {
      // Trinh duyet chan bo nho tam: boi san lien ket de chep tay
      inputRef.current.focus()
      inputRef.current.select()
      toast.error(t('social:share.copy_failed'))
    }
  }

  const share = async () => {
    try {
      await navigator.share({ title: t('social:share.text', { name }), url })
    } catch (err) {
      if (err?.name === 'AbortError') return
      console.warn('[Football Tracker]', err)
      toast.error(t('social:share.failed'))
    }
  }

  return (
    <Modal onClose={onClose} label={t('social:share.title')}>
      <div className="ft-pshare">
        <h2 className="ft-gcard-title">{t('social:share.title')}</h2>
        <p className="ft-pnote">{t('social:share.note')}</p>
        <div className="ft-pshare-row">
          <input ref={inputRef} type="text" className="form-control" readOnly value={url} aria-label={t('social:share.link')}
            onFocus={(e) => e.target.select()} />
          <button type="button" className="btn btn-primary" onClick={copy}>
            <Icon name={copied ? 'check' : 'copy'} size={17} /> {t('social:share.copy')}
          </button>
        </div>
        {typeof navigator.share === 'function' && (
          <button type="button" className="btn btn-outline-secondary" onClick={share}>
            <Icon name="share" size={17} /> {t('social:share.native')}
          </button>
        )}
      </div>
    </Modal>
  )
}
