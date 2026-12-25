import { useEffect, useState } from 'react'
import { applyAccent, savedAccent } from './theme'

/** Giao dien sang / toi: dung chung cho ung dung va cac trang phap ly doc lap. */
export default function useTheme() {
  const [theme, setTheme] = useState(() => localStorage.getItem('ft_theme') || 'light')

  // Bootstrap 5.3 doi giao dien toi khi <html data-bs-theme="dark">
  useEffect(() => {
    document.documentElement.setAttribute('data-bs-theme', theme)
    localStorage.setItem('ft_theme', theme)
    // Ap lai mau accent tuy chon MOI khi doi theme (doi theme ghi de lai cac bien accent goc)
    applyAccent(savedAccent())
  }, [theme])

  return [theme, setTheme]
}
