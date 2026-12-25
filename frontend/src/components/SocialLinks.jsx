import { useTranslation } from 'react-i18next'

/* Kenh cua tac gia (chu du an cung cap). Bieu tuong mot mau, theo mau chu. */
const SOCIALS = [
  {
    site: 'GitHub', handle: 'HoangThong05', url: 'https://github.com/HoangThong05',
    d: 'M12 .3a12 12 0 0 0-3.8 23.38c.6.12.83-.26.83-.57L9 21.07c-3.34.72-4.04-1.61-4.04-1.61-.55-1.39-1.34-1.76-1.34-1.76-1.08-.74.09-.73.09-.73 1.2.09 1.83 1.24 1.83 1.24 1.08 1.83 2.81 1.3 3.5 1 .1-.78.42-1.31.76-1.61-2.67-.3-5.47-1.33-5.47-5.93 0-1.31.47-2.38 1.24-3.22-.14-.3-.54-1.52.1-3.18 0 0 1-.32 3.3 1.23a11.5 11.5 0 0 1 6 0c2.28-1.55 3.29-1.23 3.29-1.23.64 1.66.24 2.88.12 3.18a4.65 4.65 0 0 1 1.23 3.22c0 4.61-2.8 5.63-5.48 5.92.42.36.81 1.1.81 2.22l-.01 3.29c0 .31.2.69.82.57A12 12 0 0 0 12 .3Z',
  },
  {
    site: 'Facebook', handle: 'phanhoangthong.1508', url: 'https://www.facebook.com/phanhoangthong.1508/',
    d: 'M14 8.5V6.8c0-.8.2-1.3 1.4-1.3H17V2.4A22 22 0 0 0 14.6 2.2C12.2 2.2 10.5 3.7 10.5 6.4v2.1H7.8V12h2.7v9.8H14V12h2.7l.4-3.5H14Z',
  },
  {
    site: 'TikTok', handle: '@hthong.05', url: 'https://www.tiktok.com/@hthong.05',
    d: 'M12.5.02c1.3-.02 2.6-.01 3.9-.02.1 1.53.64 3.1 1.76 4.17 1.11 1.11 2.69 1.62 4.23 1.79v4.03a10.2 10.2 0 0 1-5.8-1.9l-.03 8.75a7.6 7.6 0 1 1-6.5-7.53v4.43a3.5 3.5 0 1 0 2.43 3.6c.05-1 .03-17.32.01-17.32Z',
  },
  {
    site: 'YouTube', handle: '@padoithong05', url: 'https://www.youtube.com/@padoithong05',
    d: 'M23.5 6.2a3 3 0 0 0-2.12-2.14C19.5 3.55 12 3.55 12 3.55s-7.5 0-9.38.5A3 3 0 0 0 .5 6.2C0 8.07 0 12 0 12s0 3.93.5 5.8a3 3 0 0 0 2.12 2.15c1.88.5 9.38.5 9.38.5s7.5 0 9.38-.5a3 3 0 0 0 2.12-2.14C24 15.93 24 12 24 12s0-3.93-.5-5.8ZM9.55 15.57V8.43L15.82 12l-6.27 3.57Z',
  },
]

/** detailed = kem ten mang va ten tai khoan (trang tac gia, lien he); mac dinh chi bieu tuong (chan trang). */
export default function SocialLinks({ detailed = false }) {
  const { t } = useTranslation()
  return (
    <ul className={detailed ? 'ft-social is-detailed' : 'ft-social'}>
      {SOCIALS.map((s) => (
        <li key={s.site}>
          <a href={s.url} target="_blank" rel="noopener noreferrer" aria-label={t('common:footer.social', { name: s.handle, site: s.site })}>
            <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true"><path d={s.d} /></svg>
            {detailed && <span><strong>{s.site}</strong><small>{s.handle}</small></span>}
          </a>
        </li>
      ))}
    </ul>
  )
}
