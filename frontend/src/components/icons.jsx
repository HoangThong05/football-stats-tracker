/*
 * Bo icon SVG tu ve cua app (khong dung thu vien icon).
 *
 * Quy uoc chung: khung 24x24, net 1.75, dau net tron, mau = currentColor -> icon tu an
 * theo mau chu cua nut chua no, sang/toi hay accent nao cung dung.
 * Mac dinh la HINH TRANG TRI (aria-hidden): ten cua nut nam o chu hoac aria-label cua nut.
 * Chi khi icon dung mot minh ma mang nghia thi truyen `title` -> thanh role="img" co ten.
 */
const PATHS = {
  today: (
    <>
      <rect x="3.5" y="5" width="17" height="15.5" rx="2" />
      <path d="M3.5 9.5h17M8 3v4M16 3v4" />
      <circle cx="12" cy="15" r="1.7" fill="currentColor" stroke="none" />
    </>
  ),
  calendar: (
    <>
      <rect x="3.5" y="5" width="17" height="15.5" rx="2" />
      <path d="M3.5 9.5h17M8 3v4M16 3v4M7.5 13.5h2M11 13.5h2M14.5 13.5h2M7.5 17h2M11 17h2" />
    </>
  ),
  trophy: (
    <>
      <path d="M7 4h10v4.5a5 5 0 0 1-10 0V4Z" />
      <path d="M7 6H4.5a2.6 2.6 0 0 0 2.9 3.6M17 6h2.5a2.6 2.6 0 0 1-2.9 3.6M12 13.5v3.5M8.5 20.5h7M10 17h4l.6 3.5h-5.2L10 17Z" />
    </>
  ),
  shield: (
    <>
      <path d="M12 3 19.5 6v5.6c0 4.4-3.1 8-7.5 9.4-4.4-1.4-7.5-5-7.5-9.4V6L12 3Z" />
      <path d="m12 8.2 1.15 2.35 2.6.38-1.88 1.83.44 2.58L12 14.12l-2.31 1.22.44-2.58-1.88-1.83 2.6-.38L12 8.2Z" />
    </>
  ),
  'shield-check': (
    <>
      <path d="M12 3 19.5 6v5.6c0 4.4-3.1 8-7.5 9.4-4.4-1.4-7.5-5-7.5-9.4V6L12 3Z" />
      <path d="m8.6 12 2.4 2.4 4.5-4.7" />
    </>
  ),
  community: (
    <>
      <path d="M4.5 4.5h9a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2H9l-3.5 2.8V13.5h-1a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2Z" />
      <path d="M18 9h1.5a2 2 0 0 1 2 2v4.5a2 2 0 0 1-2 2h-1v2.7L15 17.5h-3.5" />
    </>
  ),
  bell: (
    <>
      <path d="M6 16.5V11a6 6 0 1 1 12 0v5.5l1.5 2h-15l1.5-2Z" />
      <path d="M10 20.5a2.1 2.1 0 0 0 4 0" />
    </>
  ),
  sun: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.55 1.55M17.15 17.15l1.55 1.55M5.3 18.7l1.55-1.55M17.15 6.85l1.55-1.55" />
    </>
  ),
  moon: <path d="M19.5 14.6A7.8 7.8 0 0 1 9.4 4.5a7.8 7.8 0 1 0 10.1 10.1Z" />,
  globe: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M3.5 12h17M12 3.5c2.3 2.4 3.5 5.2 3.5 8.5s-1.2 6.1-3.5 8.5c-2.3-2.4-3.5-5.2-3.5-8.5s1.2-6.1 3.5-8.5Z" />
    </>
  ),
  'chevron-down': <path d="m6.5 9.5 5.5 5.5 5.5-5.5" />,
  'chevron-left': <path d="m14.5 6.5-5.5 5.5 5.5 5.5" />,
  'chevron-right': <path d="m9.5 6.5 5.5 5.5-5.5 5.5" />,
  'arrow-up': <path d="M12 19V5.5M6.5 11 12 5.5l5.5 5.5" />,
  more: (
    <>
      <circle cx="5.5" cy="12" r="1.6" fill="currentColor" stroke="none" />
      <circle cx="12" cy="12" r="1.6" fill="currentColor" stroke="none" />
      <circle cx="18.5" cy="12" r="1.6" fill="currentColor" stroke="none" />
    </>
  ),
  menu: <path d="M4.5 7h15M4.5 12h15M4.5 17h15" />,
  close: <path d="M6.5 6.5l11 11M17.5 6.5l-11 11" />,
  logout: <path d="M14.5 4H18a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3.5M10 8l-4 4 4 4M6 12h10" />,
  mail: (
    <>
      <rect x="3" y="5.5" width="18" height="13" rx="2" />
      <path d="m3.8 7 8.2 6.2L20.2 7" />
    </>
  ),
  user: (
    <>
      <circle cx="12" cy="8.5" r="3.8" />
      <path d="M4.5 20.5c1.2-3.6 4.1-5.4 7.5-5.4s6.3 1.8 7.5 5.4" />
    </>
  ),
  star: <path d="m12 3.6 2.55 5.2 5.75.85-4.15 4.05.98 5.7L12 16.7l-5.13 2.7.98-5.7L3.7 9.65l5.75-.85L12 3.6Z" />,
  history: <path d="M3.8 12a8.2 8.2 0 1 0 2.4-5.8M3.8 4.5V8h3.5M12 7.8V12l2.9 1.9" />,
  admin: (
    <>
      <path d="M12 3 19.5 6v5.6c0 4.4-3.1 8-7.5 9.4-4.4-1.4-7.5-5-7.5-9.4V6L12 3Z" />
      <path d="m8.8 12.1 2.2 2.2 4.2-4.4" />
    </>
  ),
  play: <path d="M8 5.8v12.4l9.6-6.2L8 5.8Z" fill="currentColor" />,
  pause: (
    <>
      <rect x="6.5" y="5.5" width="3.6" height="13" rx="1" fill="currentColor" stroke="none" />
      <rect x="13.9" y="5.5" width="3.6" height="13" rx="1" fill="currentColor" stroke="none" />
    </>
  ),
  alert: (
    <>
      <path d="M12 3.8 2.8 19.8h18.4L12 3.8Z" />
      <path d="M12 10v4.3" />
      <circle cx="12" cy="17" r="1" fill="currentColor" stroke="none" />
    </>
  ),
  wrench: (
    <path d="M14.6 3.9a4.6 4.6 0 0 0-5.1 6.2L3.9 15.7a1.9 1.9 0 0 0 2.7 2.7l5.6-5.6a4.6 4.6 0 0 0 6.2-5.1l-2.8 2.8-2.6-.4-.4-2.6 2-3.6Z" />
  ),
  megaphone: <path d="M4 9.8v4.4h3l7.5 4.3V5.5L7 9.8H4ZM7 14.2l1.2 5h2.3l-1-4.4M18 9.2a3.8 3.8 0 0 1 0 5.6" />,
  lock: (
    <>
      <rect x="5" y="10.5" width="14" height="10" rx="2" />
      <path d="M8.2 10.5V8a3.8 3.8 0 0 1 7.6 0v2.5" />
    </>
  ),
  // Huy chuong top 3 (Phase 3): mat tron to dac bang currentColor nhat, day deo phia tren
  medal: (
    <>
      <path d="M8.2 3.5h3l1.6 5.2M15.8 3.5h-3" />
      <circle cx="12" cy="14.6" r="5.6" fill="currentColor" fillOpacity="0.22" />
      <path d="m12 11.9.8 1.6 1.8.3-1.3 1.2.3 1.8-1.6-.9-1.6.9.3-1.8-1.3-1.2 1.8-.3.8-1.6Z" />
    </>
  ),
  search: (
    <>
      <circle cx="10.8" cy="10.8" r="6.3" />
      <path d="m15.6 15.6 4.6 4.6" />
    </>
  ),
  columns: (
    <>
      <rect x="3.5" y="5" width="17" height="14" rx="2" />
      <path d="M9.2 5v14M14.8 5v14" />
    </>
  ),
  // Phase 5: cong dong / tin nhan / ho so
  edit: <path d="M4 20h4L18.6 9.4a2 2 0 0 0 0-2.8l-1.2-1.2a2 2 0 0 0-2.8 0L4 16v4ZM13.5 6.5l4 4" />,
  trash: (
    <>
      <path d="M4.5 7h15M9.5 7V4.8h5V7M6.5 7l.9 12.2a1.6 1.6 0 0 0 1.6 1.5h6a1.6 1.6 0 0 0 1.6-1.5L17.5 7" />
      <path d="M10.2 11v6M13.8 11v6" />
    </>
  ),
  expand: <path d="M14.5 4.5h5v5M9.5 19.5h-5v-5M19.5 4.5 13.6 10.4M4.5 19.5l5.9-5.9" />,
  comment: <path d="M4.5 5.5h15v10h-8l-4.5 4v-4h-2.5v-10Z" />,
  image: (
    <>
      <rect x="3.5" y="5" width="17" height="14" rx="2" />
      <circle cx="9" cy="10" r="1.6" />
      <path d="m4.5 17.5 4.8-4.6 3.4 3.1 2.6-2.4 4.2 3.9" />
    </>
  ),
  pin: <path d="M9 3.8h6l-1 5.2 3.6 3.6v1.6H6.4v-1.6L10 9 9 3.8ZM12 14.2V20.5" />,
  'bell-off': (
    <>
      <path d="M8.3 5.4A5.6 5.6 0 0 1 17.6 9.7v3.4l1.6 2.7M15 17.8H4.8l1.6-2.7V9.7" />
      <path d="M10 20.3a2.2 2.2 0 0 0 4 0M3.5 3.5l17 17" />
    </>
  ),
  reply: <path d="M9.5 6.5 4.5 11l5 4.5M4.8 11h9.2a5.5 5.5 0 0 1 5.5 5.5v1" />,
  smile: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M8.6 14.2a4.2 4.2 0 0 0 6.8 0" />
      <circle cx="9.2" cy="10" r=".9" fill="currentColor" stroke="none" />
      <circle cx="14.8" cy="10" r=".9" fill="currentColor" stroke="none" />
    </>
  ),
  flame: <path d="M12 20.5c3.6 0 6-2.4 6-5.8 0-3.7-3-5.4-3.6-9.2-1.9 1.3-3 3.2-3 5.1-1.1-.6-1.8-1.6-2-2.8C7.6 9.4 6 11.7 6 14.7c0 3.4 2.4 5.8 6 5.8Z" />,
  gear: (
    <>
      <circle cx="12" cy="12" r="3" />
      <path d="M12 3.5v2.2M12 18.3v2.2M20.5 12h-2.2M5.7 12H3.5M18 6l-1.6 1.6M7.6 16.4 6 18M18 18l-1.6-1.6M7.6 7.6 6 6" />
    </>
  ),
  key: (
    <>
      <circle cx="8" cy="15.5" r="3.8" />
      <path d="m10.8 12.8 8.2-8.2M15.8 7.8l2.4 2.4M13.6 10l1.8 1.8" />
    </>
  ),
  plus: <path d="M12 5v14M5 12h14" />,
  eye: (
    <>
      <path d="M2.8 12S6.2 5.8 12 5.8 21.2 12 21.2 12 17.8 18.2 12 18.2 2.8 12 2.8 12Z" />
      <circle cx="12" cy="12" r="2.8" />
    </>
  ),
  'eye-off': (
    <>
      <path d="M9.9 6.1c.7-.2 1.4-.3 2.1-.3 5.8 0 9.2 6.2 9.2 6.2a16 16 0 0 1-2.6 3.3M6.3 7.9A15.6 15.6 0 0 0 2.8 12s3.4 6.2 9.2 6.2c1.6 0 3-.5 4.2-1.1" />
      <path d="M10 10a2.8 2.8 0 0 0 4 4M4 4l16 16" />
    </>
  ),
  check: <path d="m5 12.5 4.4 4.4L19 7.3" />,
  info: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 11.3v5" />
      <circle cx="12" cy="8" r="1" fill="currentColor" stroke="none" />
    </>
  ),
  camera: (
    <>
      <path d="M4 8h3.4l1.5-2.5h6.2L16.6 8H20v11H4V8Z" />
      <circle cx="12" cy="13.2" r="3.3" />
    </>
  ),
  palette: (
    <>
      <path d="M12 3.8a8.2 8.2 0 1 0 0 16.4c1.4 0 1.9-.9 1.6-1.9-.4-1.3.3-2.4 1.8-2.4h1.9c1.8 0 2.9-1.2 2.9-3.3 0-4.9-3.7-8.8-8.2-8.8Z" />
      <circle cx="8" cy="11" r="1" fill="currentColor" stroke="none" />
      <circle cx="11.6" cy="7.8" r="1" fill="currentColor" stroke="none" />
      <circle cx="15.8" cy="9.6" r="1" fill="currentColor" stroke="none" />
    </>
  ),
  flag: <path d="M6 20.5V4.5h11.5l-2.4 4 2.4 4H6" />,
  volume: <path d="M4 9.8v4.4h3l4.5 3.8V6L7 9.8H4ZM15 9.2a4 4 0 0 1 0 5.6M17.4 6.8a7.4 7.4 0 0 1 0 10.4" />,
  'volume-off': <path d="M4 9.8v4.4h3l4.5 3.8V6L7 9.8H4ZM15.5 9.8l4.5 4.5M20 9.8l-4.5 4.5" />,
  shirt: <path d="M9 4.5 4 7l1.6 4L8 10.2v9.3h8v-9.3l2.4.8L20 7l-5-2.5a3 3 0 0 1-6 0Z" />,
  stadium: <path d="M3.5 9c0-2 3.8-3.5 8.5-3.5S20.5 7 20.5 9s-3.8 3.5-8.5 3.5S3.5 11 3.5 9ZM3.5 9v6.5c0 2 3.8 3.5 8.5 3.5s8.5-1.5 8.5-3.5V9M9.5 12.3v6.5M14.5 12.3v6.5" />,
  copy: (
    <>
      <rect x="8.5" y="8.5" width="11" height="11" rx="2" />
      <path d="M15.5 8.5v-2a2 2 0 0 0-2-2h-7a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h2" />
    </>
  ),
  share: <path d="M12 14.5V4M8.2 7.6 12 3.8l3.8 3.8M7.5 10.5h-2v9.5h13v-9.5h-2" />,
  download: <path d="M12 4v10.8M7.8 10.8 12 15l4.2-4.2M5 19.5h14" />,
  card: (
    <>
      <path d="M8 3.5h8L19 6.5v11l-3 3H8l-3-3v-11l3-3Z" />
      <circle cx="12" cy="9.8" r="2.3" />
      <path d="M8.5 16.5h7" />
    </>
  ),
  external: <path d="M13.5 4.5h6v6M19.5 4.5l-8.5 8.5M17.5 13.5v6h-13v-13h6" />,
  /* Phase 8: icon cho tab muc du lieu (BXH, ket qua, vua pha luoi, so sanh, du doan) */
  standings: (
    <>
      <rect x="3.5" y="4.5" width="17" height="15" rx="2" />
      <path d="M3.5 9.5h17M3.5 14.5h17M8.5 4.5v15" />
    </>
  ),
  scoreboard: (
    <>
      <rect x="3" y="5" width="18" height="12.5" rx="2" />
      <path d="M12 8v6.5M6.8 9.6l1.2-.9v5.3M14.8 8.7h2.4v5.3h-2.4ZM8 20.5h8" />
    </>
  ),
  ball: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="m12 8.2 3.1 2.25-1.18 3.65h-3.84L8.9 10.45 12 8.2Z" />
      <path d="M12 8.2V3.6M15.1 10.45l4.3-1.4M13.92 14.1l2.6 3.6M10.08 14.1l-2.6 3.6M8.9 10.45l-4.3-1.4" />
    </>
  ),
  compare: <path d="M12 4v16M4.5 8h5M6.5 12h3M3.5 16h6M14.5 8h4M14.5 12h6M14.5 16h3" />,
  target: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <circle cx="12" cy="12" r="4.5" />
      <circle cx="12" cy="12" r="1.2" fill="currentColor" stroke="none" />
    </>
  ),
}

/**
 * @param {string} name   ten icon trong PATHS
 * @param {number} size   be rong/cao (px)
 * @param {string} title  co ten -> icon mang nghia (role="img"); bo trong -> trang tri
 */
export function Icon({ name, size = 18, className = '', title }) {
  const content = PATHS[name]
  if (!content) return null
  return (
    <svg
      className={`ft-icon ${className}`.trim()}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      focusable="false"
      {...(title ? { role: 'img', 'aria-label': title } : { 'aria-hidden': 'true' })}
    >
      {content}
    </svg>
  )
}
