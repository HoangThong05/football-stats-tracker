import { useEffect, useId, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Icon } from './icons'
import { useDialogA11y } from '../useDialogA11y'

/*
 * Hop xac nhan trong app, thay cho confirm()/prompt() goc trinh duyet (trong lac que
 * so voi giao dien con lai).
 *
 * Dung o cap module nhu toast: goi confirmDialog(...) tu bat ky dau, tra ve Promise.
 *   - Che do thuong: resolve true (Dong y) hoac null (Huy/dong).
 *   - Che do nhap (input:true): resolve chuoi da nhap (co the rong) hoac null neu Huy.
 * Mot <ConfirmDialog/> duy nhat o App lang nghe va ve ra.
 */
let openExternal = null
let resolver = null

export function confirmDialog(options = {}) {
  return new Promise((resolve) => {
    resolver = resolve
    if (openExternal) {
      openExternal(options)
    } else {
      // Chua gan host (hiem) -> ve confirm goc de khong ket
      resolve(window.confirm(options.message || '') ? (options.input ? '' : true) : null)
    }
  })
}

export default function ConfirmDialog() {
  const { t } = useTranslation()
  const [opts, setOpts] = useState(null)
  const [value, setValue] = useState('')
  const inputRef = useRef(null)
  const titleId = `ft-confirm-${useId().replace(/:/g, '')}`
  // Esc, giu focus, khoa cuon, tra focus: dung chung voi moi hop thoai khac (useDialogA11y).
  // Focus dau tien: o nhap (che do nhap) hoac nut HUY - an toan hon cho thao tac xoa.
  const dialogRef = useDialogA11y({
    open: !!opts,
    onClose: () => closeRef.current?.(null),
    initialFocus: opts?.input ? 'textarea' : '.ft-confirm-cancel',
  })
  const closeRef = useRef(null)

  useEffect(() => {
    openExternal = (options) => {
      setOpts(options)
      setValue('')
    }
    return () => {
      openExternal = null
    }
  }, [])

  if (!opts) return null

  const close = (result) => {
    const r = resolver
    resolver = null
    setOpts(null)
    if (r) r(result)
  }

  closeRef.current = close

  const onConfirm = () => close(opts.input ? value.trim() : true)

  return (
    <div className="ft-confirm-overlay" onClick={() => close(null)}>
      <div
        ref={dialogRef}
        className="ft-confirm ft-dialog-in"
        onClick={(e) => e.stopPropagation()}
        role={opts.danger ? 'alertdialog' : 'dialog'}
        aria-modal="true"
        aria-labelledby={opts.title ? titleId : undefined}
        aria-label={opts.title ? undefined : opts.message}
      >
        {/* Phase 8 Package 4: icon dau hop (nguy hiem = canh bao do) - chi trang tri, noi dung giu nguyen */}
        <div className="ft-confirm-head">
          <span className={`ft-confirm-icon${opts.danger ? ' is-danger' : ''}`} aria-hidden="true">
            <Icon name={opts.danger ? 'alert' : opts.input ? 'edit' : 'info'} size={20} />
          </span>
          <div className="ft-confirm-text">
            {opts.title && <h3 id={titleId} className="ft-confirm-title">{opts.title}</h3>}
            {opts.message && <p className="ft-confirm-msg">{opts.message}</p>}
          </div>
        </div>

        {opts.input && (
          <textarea
            ref={inputRef}
            className="form-control mb-1"
            rows={2}
            maxLength={opts.maxLength || 200}
            placeholder={opts.placeholder || ''}
            value={value}
            onChange={(e) => setValue(e.target.value)}
          />
        )}

        <div className="ft-confirm-actions">
          <button type="button" className="btn btn-outline-secondary ft-confirm-cancel" onClick={() => close(null)}>
            {opts.cancelText || t('common:confirm.cancel')}
          </button>
          <button
            type="button"
            className={`btn ${opts.danger ? 'btn-danger' : 'btn-primary'}`}
            onClick={onConfirm}
          >
            {opts.confirmText || t('common:confirm.ok')}
          </button>
        </div>
      </div>
    </div>
  )
}
