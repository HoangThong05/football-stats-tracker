// Khoi tao ban dia hoa TRUOC App: tu dien nap san, dong bo -> lan ve dau da dung ngon ngu (khong nhap nhay)
import './i18n/index.js'
import React from 'react'
import ReactDOM from 'react-dom/client'
import Root from './Root.jsx'
import 'bootstrap/dist/css/bootstrap.min.css'
import './index.css'

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <Root />
  </React.StrictMode>
)
// Dang ky Service Worker cho PWA
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {})
  })
}