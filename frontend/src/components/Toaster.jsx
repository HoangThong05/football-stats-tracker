import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { subscribe, dismiss } from '../ui/toast'
import { Icon } from './icons'

// Moi loai co HINH rieng, khong chi khac mau
const ICONS = { success: 'check', warning: 'alert', error: 'close', info: 'info', message: 'mail' }

/**
 * Noi hien cac toast. Dat MOT lan o goc App. Bam vao mot toast de dong som.
 * Khung luon co mat (rong thi vo hinh): vung aria-live phai co san thi trinh doc man hinh moi doc noi dung them vao.
 */
export default function Toaster() {
  const { t } = useTranslation()
  const [items, setItems] = useState([])
  useEffect(() => subscribe(setItems), [])

  return (
    <div className="ft-toaster" role="status" aria-live="polite">
      {items.map((item) => (
        <button
          key={item.id}
          type="button"
          className={`ft-toast ft-toast-${item.type}`}
          title={item.title || t('common:modal.close')}
          onClick={() => { dismiss(item.id); item.onOpen?.() }}
        >
          <span className="ft-toast-icon"><Icon name={ICONS[item.type] || 'info'} size={15} /></span>
          <span className="ft-toast-msg">{item.message}</span>
        </button>
      ))}
    </div>
  )
}
