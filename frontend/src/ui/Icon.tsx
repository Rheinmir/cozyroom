import type { ReactElement } from 'react'
import './Icon.css'

// Icon set "Bìa" (ported from prototypes/redesign-2212/a-skins/a1-bia.html, extended for the whole app):
// 24 px grid, 1.75 stroke, round caps and joins, stroke = currentColor. Transport glyphs (play, pause,
// next, prev) and the ⋯ dots are FILLED with ~1.5 px rounded corners: easier to hit at 26 px one-handed.
// One set for the app: no emoji, no text glyphs, no other icon library.
type Glyph = { d: ReactElement; fill?: boolean }
const g = (d: ReactElement, fill?: boolean): Glyph => ({ d, fill })

const NOTE = g(<><path d="M9 17.5V6.2c0-.5.35-.9.85-1l8.5-1.6c.6-.1 1.15.35 1.15.95V15.5" /><circle cx="6.6" cy="17.6" r="2.6" /><circle cx="17.1" cy="15.6" r="2.6" /><path d="M9 9.2l10.5-2" /></>)
const DISC = g(<><circle cx="12" cy="12" r="8.5" /><circle cx="12" cy="12" r="2.6" /><path d="M12 6.2a5.8 5.8 0 0 1 5.8 5.8" opacity=".6" /></>)
const SPARKLE = g(<><path d="M11 4.5l1.6 4.4c.2.6.6 1 1.2 1.2l4.7 1.9-4.7 1.7c-.6.2-1 .6-1.2 1.2L11 19.5l-1.6-4.6c-.2-.6-.6-1-1.2-1.2L3.5 12l4.7-1.9c.6-.2 1-.6 1.2-1.2z" /><path d="M18.5 3v3.5M16.75 4.75h3.5" /></>)
const MORE = g(<><circle cx="5.8" cy="12" r="1.7" /><circle cx="12" cy="12" r="1.7" /><circle cx="18.2" cy="12" r="1.7" /></>, true)
const CLOSE = g(<path d="M6.8 6.8l10.4 10.4M17.2 6.8L6.8 17.2" />)

const GLYPHS = {
  // navigation
  home: g(<><path d="M4 10.8L12 4.2l8 6.6" /><path d="M6.2 9.3V19a1 1 0 0 0 1 1h3.3v-5h3v5h3.3a1 1 0 0 0 1-1V9.3" /></>),
  library: g(<><rect x="3.5" y="3.5" width="7.5" height="7.5" rx="2" /><rect x="13" y="3.5" width="7.5" height="7.5" rx="2" /><rect x="3.5" y="13" width="7.5" height="7.5" rx="2" /><circle cx="16.75" cy="16.75" r="3.75" /><circle cx="16.75" cy="16.75" r=".9" fill="currentColor" /></>),
  tracks: NOTE,
  music: NOTE,
  search: g(<><circle cx="10.8" cy="10.8" r="6.3" /><path d="M15.6 15.6l4.4 4.4" /></>),
  more: MORE,
  chevron: g(<path d="M9.2 5.5l6.6 6.5-6.6 6.5" />),
  'more-horizontal': MORE,
  'chevron-down': g(<path d="M6.5 9.5l5.5 5.5 5.5-5.5" />),
  'chevron-up': g(<path d="M6.5 14.5L12 9l5.5 5.5" />),
  'chevron-left': g(<path d="M14.5 5.5L8 12l6.5 6.5" />),
  'chevron-right': g(<path d="M9.5 6l6 6-6 6" />),
  close: CLOSE,
  'x-circle': g(<><circle cx="12" cy="12" r="8.5" /><path d="M9.3 9.3l5.4 5.4M14.7 9.3l-5.4 5.4" /></>),
  // transport
  play: g(<path d="M8.8 4.6c-.9-.55-2.05.1-2.05 1.15v12.5c0 1.05 1.15 1.7 2.05 1.15l10.3-6.25a1.35 1.35 0 0 0 0-2.3z" />, true),
  pause: g(<><rect x="6" y="4.6" width="4.2" height="14.8" rx="1.6" /><rect x="13.8" y="4.6" width="4.2" height="14.8" rx="1.6" /></>, true),
  next: g(<><path d="M5.9 6.1c0-1 1.1-1.6 1.95-1.05l8 5.4a1.3 1.3 0 0 1 0 2.15l-8 5.4c-.85.55-1.95-.05-1.95-1.05z" /><rect x="16.6" y="5" width="2.6" height="14" rx="1.3" /></>, true),
  prev: g(<><path d="M18.1 6.1c0-1-1.1-1.6-1.95-1.05l-8 5.4a1.3 1.3 0 0 0 0 2.15l8 5.4c.85.55 1.95-.05 1.95-1.05z" /><rect x="4.8" y="5" width="2.6" height="14" rx="1.3" /></>, true),
  shuffle: g(<><path d="M3.5 7.5h2.6c2 0 3.1 1 4.1 2.6l3.1 4.8c1 1.6 2.1 2.6 4.1 2.6h3" /><path d="M3.5 16.5h2.6c1.3 0 2.2-.4 2.9-1.1M14.6 8.6c.7-.7 1.6-1.1 2.8-1.1h3" /><path d="M18.3 5l2.6 2.5-2.6 2.5M18.3 15l2.6 2.5-2.6 2.5" /></>),
  repeat: g(<><path d="M4.5 11.2V10a3.5 3.5 0 0 1 3.5-3.5h11.5" /><path d="M17 4l2.5 2.5L17 9" /><path d="M19.5 12.8V14a3.5 3.5 0 0 1-3.5 3.5H4.5" /><path d="M7 20l-2.5-2.5L7 15" /></>),
  'repeat-one': g(<><path d="M4.5 11.2V10a3.5 3.5 0 0 1 3.5-3.5h11.5" /><path d="M17 4l2.5 2.5L17 9" /><path d="M19.5 12.8V14a3.5 3.5 0 0 1-3.5 3.5H4.5" /><path d="M7 20l-2.5-2.5L7 15" /><path d="M11.2 10.6l1.3-.9v4.8" /></>),
  queue: g(<><path d="M4 6.5h16M4 11h16M4 15.5h7" /><path d="M15 14.6v5.2c0 .5.5.8.9.55l4-2.6a.6.6 0 0 0 0-1.1l-4-2.6c-.4-.25-.9.05-.9.55z" fill="currentColor" stroke="none" /></>),
  'play-next': g(<><path d="M4 6.5h11M4 11h11M4 15.5h6" /><path d="M17.5 13v7M14 16.5h7" /></>),
  lyrics: g(<><path d="M4 6.5h11M4 11h16M4 15.5h9" /><path d="M17 15.2v4.3" /><circle cx="15.6" cy="19.5" r="1.5" /></>),
  // library objects
  cover: DISC,
  disc: DISC,
  album: DISC,
  artist: g(<><circle cx="12" cy="8.2" r="3.7" /><path d="M4.8 20.2a7.2 7.2 0 0 1 14.4 0" /></>),
  artists: g(<><circle cx="9" cy="8.4" r="3.4" /><path d="M3 19.8a6 6 0 0 1 12 0" /><path d="M15.8 5.2a3.3 3.3 0 0 1 0 6.4M17.6 14.3a6 6 0 0 1 3.4 5.5" /></>),
  playlist: g(<><path d="M4 6.5h12M4 11h12M4 15.5h7" /><path d="M17.8 18.6V10.4l2.7-.9" /><circle cx="15.9" cy="18.6" r="1.9" /></>),
  video: g(<><rect x="3.5" y="5.5" width="17" height="13" rx="3" /><path d="M10.3 9.4v5.2c0 .4.45.65.8.43l4.1-2.6a.5.5 0 0 0 0-.86l-4.1-2.6c-.35-.22-.8.03-.8.43z" fill="currentColor" stroke="none" /></>),
  book: g(<><path d="M12 6.6c-1.8-1.3-4.3-2-7.5-2v13c3.2 0 5.7.7 7.5 2 1.8-1.3 4.3-2 7.5-2v-13c-3.2 0-5.7.7-7.5 2z" /><path d="M12 6.6v12.9" /></>),
  comic: g(<><path d="M6 4.5h12a2.5 2.5 0 0 1 2.5 2.5v7a2.5 2.5 0 0 1-2.5 2.5h-6.6l-4.1 3.1c-.4.3-.9 0-.9-.4v-2.7A2.5 2.5 0 0 1 3.5 14V7A2.5 2.5 0 0 1 6 4.5z" /><circle cx="8.5" cy="10.5" r="1" fill="currentColor" stroke="none" /><circle cx="12" cy="10.5" r="1" fill="currentColor" stroke="none" /><circle cx="15.5" cy="10.5" r="1" fill="currentColor" stroke="none" /></>),
  trending: g(<><path d="M3.5 16.5l5.2-5.2 3.8 3.8L20 7.6" /><path d="M15 7.5h5v5" /></>),
  notes: g(<><path d="M6.5 3.5h8l4 4V19a1.5 1.5 0 0 1-1.5 1.5H6.5A1.5 1.5 0 0 1 5 19V5a1.5 1.5 0 0 1 1.5-1.5z" /><path d="M14.5 3.5v4h4" /><path d="M8.5 12h7M8.5 15.5h5" /></>),
  ai: SPARKLE,
  sparkle: SPARKLE,
  stats: g(<path d="M4.5 20v-7M9.5 20V8.5M14.5 20v-6M19.5 20V4.5" />),
  tools: g(<path d="M15.2 4.1a4.4 4.4 0 0 0-4.5 5.9l-6.1 6.1a1.95 1.95 0 0 0 2.75 2.75l6.1-6.1a4.4 4.4 0 0 0 5.9-4.5l-2.7 2.7-2.45-.45-.45-2.45z" />),
  log: g(<><rect x="5" y="3.5" width="14" height="17" rx="2.2" /><path d="M8.5 8h7M8.5 12h7M8.5 16h4" /></>),
  // states and actions
  heart: g(<path d="M12 19.6s-7.3-4.3-7.3-9.9a4.1 4.1 0 0 1 7.3-2.6 4.1 4.1 0 0 1 7.3 2.6c0 5.6-7.3 9.9-7.3 9.9z" />),
  'heart-filled': g(<path d="M12 19.6s-7.3-4.3-7.3-9.9a4.1 4.1 0 0 1 7.3-2.6 4.1 4.1 0 0 1 7.3 2.6c0 5.6-7.3 9.9-7.3 9.9z" />, true),
  plus: g(<path d="M12 5v14M5 12h14" />),
  check: g(<path d="M5.5 12.5l4.2 4.2L18.5 8" />),
  download: g(<><path d="M12 4.5v10" /><path d="M7.5 10.5L12 15l4.5-4.5" /><path d="M5 19.5h14" /></>),
  offline: g(<><circle cx="12" cy="12" r="8.5" /><path d="M12 7.3v7.4" /><path d="M8.9 11.6l3.1 3.1 3.1-3.1" /></>),
  install: g(<><rect x="6.5" y="2.8" width="11" height="18.4" rx="2.5" /><path d="M12 7.2v6.6M9.3 11.2L12 13.9l2.7-2.7" /><path d="M10.5 18h3" /></>),
  trash: g(<><path d="M4.5 6.5h15M9.5 6.5V4.8c0-.7.5-1.3 1.2-1.3h2.6c.7 0 1.2.6 1.2 1.3v1.7" /><path d="M6.5 6.5l.8 12.3a1.8 1.8 0 0 0 1.8 1.7h5.8a1.8 1.8 0 0 0 1.8-1.7l.8-12.3" /><path d="M10 10.5v6M14 10.5v6" /></>),
  edit: g(<><path d="M15.2 5.3l3.5 3.5L9 18.5l-4.5 1 1-4.5z" /><path d="M13.2 7.3l3.5 3.5" /></>),
  filter: g(<path d="M4.5 5.5h15l-5.8 7v5.6l-3.4 1.6v-7.2z" />),
  sort: g(<><path d="M7.5 4.5v15M4.5 16.5l3 3 3-3" /><path d="M16.5 19.5v-15M13.5 7.5l3-3 3 3" /></>),
  // settings
  settings: g(<><path d="M4 7h9M17 7h3M4 17h3M11 17h9" /><circle cx="15" cy="7" r="2" /><circle cx="9" cy="17" r="2" /></>),
  sun: g(<><circle cx="12" cy="12" r="3.8" /><path d="M12 3v1.8M12 19.2V21M5.6 5.6l1.3 1.3M17.1 17.1l1.3 1.3M3 12h1.8M19.2 12H21M5.6 18.4l1.3-1.3M17.1 6.9l1.3-1.3" /></>),
  moon: g(<path d="M19.5 14.8A7.8 7.8 0 0 1 9.2 4.5a7.8 7.8 0 1 0 10.3 10.3z" />),
  lamp: g(<><path d="M8.6 3.5h6.8l3.1 7.5h-13z" /><path d="M12 11v7.5M8 20.5h8" /></>),
  language: g(<><circle cx="12" cy="12" r="8.5" /><path d="M3.5 12h17M12 3.5c2.3 2.3 3.5 5.1 3.5 8.5s-1.2 6.2-3.5 8.5c-2.3-2.3-3.5-5.1-3.5-8.5s1.2-6.2 3.5-8.5z" /></>),
  // Last.fm = "scrobble": broadcast waves (not the trademark logo)
  lastfm: g(<><circle cx="12" cy="12" r="1.9" /><path d="M8.3 8.3a5.2 5.2 0 0 0 0 7.4M15.7 8.3a5.2 5.2 0 0 1 0 7.4M5.5 5.5a9.2 9.2 0 0 0 0 13M18.5 5.5a9.2 9.2 0 0 1 0 13" /></>),
  sound: g(<path d="M3.5 9.5c2.1 0 2.1-2 4.25-2s2.1 2 4.25 2 2.1-2 4.25-2 2.1 2 4.25 2M3.5 15.5c2.1 0 2.1-2 4.25-2s2.1 2 4.25 2 2.1-2 4.25-2 2.1 2 4.25 2" />),
  // chat, notes, system pages (stage 4)
  send: g(<><path d="M12 19.5V5" /><path d="M6 11l6-6 6 6" /></>),
  history: g(<><path d="M4.6 12a7.4 7.4 0 1 0 2.2-5.3" /><path d="M4.2 4.5v3.4h3.4" /><path d="M12 8.2V12l2.8 1.8" /></>),
  refresh: g(<><path d="M19.2 12a7.2 7.2 0 1 1-2.1-5.1" /><path d="M19.6 4.4v3.8h-3.8" /></>),
  logout: g(<><path d="M10 4.5H6.5a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2H10" /><path d="M14.5 8l4 4-4 4M18.5 12H9.5" /></>),
  lock: g(<><rect x="5" y="10.5" width="14" height="9.5" rx="2.2" /><path d="M8.3 10.5V8a3.7 3.7 0 0 1 7.4 0v2.5" /></>),
  // forms: what a sheet is made of (t-<kind of question>)
  grip: g(<><circle cx="9" cy="6" r="1.6" /><circle cx="15" cy="6" r="1.6" /><circle cx="9" cy="12" r="1.6" /><circle cx="15" cy="12" r="1.6" /><circle cx="9" cy="18" r="1.6" /><circle cx="15" cy="18" r="1.6" /></>, true),
  copy: g(<><rect x="8.5" y="8.5" width="11" height="11" rx="2" /><path d="M15.5 8.5V6a1.5 1.5 0 0 0-1.5-1.5H6A1.5 1.5 0 0 0 4.5 6v8A1.5 1.5 0 0 0 6 15.5h2.5" /></>),
  palette: g(<><path d="M12 3.5a8.5 8.5 0 1 0 0 17c1.4 0 2-.9 1.7-2-.4-1.500.5-2.700 2-2.700h2.300c1.500 0 2.500-1 2.500-2.700C20.500 7.500 16.700 3.500 12 3.500z" /><path d="M7.800 12h.01M9.500 8h.01M14 7.300h.01M17 10.300h.01" strokeWidth="2.600" /></>),
  link: g(<><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1" /><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" /></>),
  eye: g(<><path d="M3 12s3.3-6 9-6 9 6 9 6-3.3 6-9 6-9-6-9-6z" /><circle cx="12" cy="12" r="2.6" /></>),
  print: g(<><path d="M7 9V4.5h10V9" /><rect x="4" y="9" width="16" height="7.5" rx="1.5" /><path d="M7.5 14h9v5.5h-9z" /></>),
  't-short': g(<><path d="M4 12h9" /><path d="M17 7v10M15.3 7h3.4M15.3 17h3.4" /></>),
  't-long': g(<path d="M4.5 7h15M4.5 12h15M4.5 17h9" />),
  't-email': g(<><rect x="3.5" y="6" width="17" height="12" rx="2" /><path d="M4.5 7.5L12 13l7.5-5.5" /></>),
  't-phone': g(<path d="M6 4.5h3l1.5 4-2 1.5a11 11 0 0 0 5 5l1.5-2 4 1.5v3a1.5 1.5 0 0 1-1.5 1.5C11 19 5 13 4.5 6A1.5 1.5 0 0 1 6 4.5z" />),
  't-number': g(<path d="M9.5 5L8 19M16 5l-1.5 14M5 9.5h14.5M4.5 14.5H19" />),
  't-one': g(<><circle cx="6.5" cy="7.5" r="2.8" /><circle cx="6.5" cy="7.5" r=".6" /><circle cx="6.5" cy="16.5" r="2.8" /><path d="M12.5 7.5h7.5M12.5 16.5h7.5" /></>),
  't-many': g(<><rect x="3.7" y="4.7" width="5.6" height="5.6" rx="1" /><path d="M5.2 7.5l1.1 1.1 1.7-2" /><rect x="3.7" y="13.7" width="5.6" height="5.6" rx="1" /><path d="M12.5 7.5h7.5M12.5 16.5h7.5" /></>),
  't-drop': g(<><rect x="3.5" y="7" width="17" height="10" rx="2" /><path d="M13.7 11l1.8 1.9 1.8-1.9" /></>),
  't-yesno': g(<><path d="M3.5 12.5l3 3 5-6.5" /><path d="M14.5 9l6 6M20.5 9l-6 6" /></>),
  't-grid1': g(<><path d="M4 5.5h16M4 12h16M4 18.5h16" /><circle cx="9.5" cy="8.8" r="1.2" /><circle cx="16" cy="15.2" r="1.2" /></>),
  't-gridn': g(<><path d="M4 5.5h16M4 12h16M4 18.5h16" /><rect x="8.3" y="7.7" width="2.3" height="2.3" /><rect x="14.8" y="7.7" width="2.3" height="2.3" /><rect x="14.8" y="14.2" width="2.3" height="2.3" /></>),
  't-scale': g(<><path d="M3.5 14h17M5 11.5v5M10 11.5v5M15 11.5v5M20 11.5v5" /><path d="M8 7l2 2.5L12 7z" /></>),
  't-stars': g(<path d="M12 4.5l2.3 4.8 5.2.7-3.8 3.6.9 5.2L12 16.3l-4.6 2.5.9-5.2L4.5 10l5.2-.7z" />),
  't-date': g(<><rect x="4" y="5.5" width="16" height="14" rx="2" /><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4" /></>),
  't-time': g(<><circle cx="12" cy="12" r="8.3" /><path d="M12 7.3V12l3.2 2" /></>),
  't-datetime': g(<><path d="M11 19.5H6a2 2 0 0 1-2-2v-10a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2V10M4 10h9M8.5 3.5v4M15.5 3.5v4" /><circle cx="17" cy="16.5" r="4" /><path d="M17 14.7v1.9l1.3.8" /></>),
  't-file': g(<path d="M18.5 11.5l-6.7 6.7a4 4 0 0 1-5.7-5.7l7-7a2.7 2.7 0 0 1 3.8 3.8l-7 7a1.3 1.3 0 0 1-1.9-1.9l6.3-6.3" />),
  't-sign': g(<><path d="M3.5 16c3-1 4.5-9 6.5-9s-1.5 9 .5 9 2-4 3.5-4 .5 3 2 3 1.5-1 4.5-1" /><path d="M4 20h16" /></>),
  't-section': g(<><path d="M5 5v9M13 5v9M5 9.5h8" /><path d="M4 19h16" /></>),
  't-text': g(<path d="M6 6h12M12 6v13M9.5 19h5" />),
  't-image': g(<><rect x="3.5" y="5" width="17" height="14" rx="2" /><circle cx="8.5" cy="10" r="1.5" /><path d="M4 17l4.5-4 3.5 3 3-2.5 5 4" /></>),
  't-break': g(<><path d="M6 4v5h12V4M6 20v-5h12v5" /><path d="M3 12h2.5M8.5 12H11M14 12h2.5M19.5 12H21" /></>),
  't-table': g(<><rect x="3.5" y="5" width="17" height="14" rx="2" /><path d="M3.5 9.7h17M3.5 14.3h17M9.2 9.7V19M14.8 9.7V19" /></>),
} satisfies Record<string, Glyph>

export type IconName = keyof typeof GLYPHS
export const ICON_NAMES = Object.keys(GLYPHS) as IconName[]

export type IconProps = {
  name: IconName
  /** CSS px; default 24 (the grid). Prefer sizing from CSS (`.x .ui-icon { width: 20px }`) */
  size?: number
  className?: string
  /** Give a label only when the icon alone carries meaning; otherwise it is hidden from screen readers. */
  label?: string
}

export function Icon({ name, size = 24, className, label }: IconProps) {
  const gl = GLYPHS[name]
  return (
    <svg
      viewBox="0 0 24 24" width={size} height={size}
      className={className ? `ui-icon ${className}` : 'ui-icon'}
      fill={gl.fill ? 'currentColor' : 'none'} stroke={gl.fill ? 'none' : 'currentColor'}
      strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" focusable="false"
      {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}
    >
      {gl.d}
    </svg>
  )
}
