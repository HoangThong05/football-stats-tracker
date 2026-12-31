import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import EmptyState from './EmptyState'

/**
 * Het luot goi nguon (503 upstream_busy + Retry-After) va chua co ban luu nao de hien: noi ro phai cho bao lau thay cho khung
 * xuong keo dai. Chi dem nguoc tai cho - lan hoi lai duy nhat do loadViewData (App.jsx) lo.
 */
export default function QuotaWait({ until }) {
  const { t } = useTranslation()
  const secondsLeft = () => Math.max(0, Math.ceil((until - Date.now()) / 1000))
  const [left, setLeft] = useState(secondsLeft)

  useEffect(() => {
    setLeft(secondsLeft())
    const id = setInterval(() => setLeft(secondsLeft()), 1000)
    return () => clearInterval(id)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [until])

  return (
    <EmptyState icon="history">
      <div className="ft-quota-wait-title" role="status">{t('common:quota.title')}</div>
      {/* Ngoai role="status": trinh doc man hinh khong doc lai moi giay */}
      <div className="ft-quota-wait-hint">
        {left > 0 ? t('common:quota.retry_in', { count: left }) : t('common:quota.retrying')}
      </div>
    </EmptyState>
  )
}
