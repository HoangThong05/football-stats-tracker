import { useEffect } from 'react'
import { describeError } from '../errors'
import { useTranslation } from 'react-i18next'
import { Icon } from './icons'

/**
 * Khung bao LOI tai du lieu dung chung (khac EmptyState: do, role="alert"). Nhan loi goc, tu dich theo ngon ngu
 * dang chon; chi tiet ky thuat chi ghi vao console.
 */
export default function ErrorState({ error, prefix, known }) {
  const { t } = useTranslation()

  useEffect(() => {
    console.warn('[Football Tracker]', error)
  }, [error])

  return (
    <div className="alert alert-danger ft-error-state" role="alert">
      <Icon name="alert" size={20} className="ft-error-state-icon" />
      <span>
        <strong className="ft-error-state-title">{prefix || t('errors:error.generic')}</strong> {describeError(error, t, known)}
      </span>
    </div>
  )
}
