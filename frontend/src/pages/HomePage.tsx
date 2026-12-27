import { Suspense, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { LIBRARY_STALE_TIME, fetchEbooks, fetchPlayStats, fetchStats, fetchVideos } from '../api'
import { MEDIA } from '../endpoints'
import { useBgSounds } from '../BgSoundsContext'
import { usePlayer } from '../PlayerContext'
import { useDesktop } from '../shell/useDesktop'
import { Button, Cover, Icon, IconButton, Sheet, SkeletonRows, type IconName } from '../ui'
import { linksQuery, platesFor, type LinkCard } from '../links/links'
import { LinkTile } from '../links/LinkTile'
import { LivePhoto } from '../paper/LivePhoto'
import { dayOf, issuesQuery } from '../paper/paper'
import { PLACES, type Door, type DoorKey } from '../shell/rooms'
import { recentDoors } from '../shell/recent'
import { dotQuery } from '../trace/api'
import { ROUTES } from '../routes'
import { lazyPage } from '../staleChunk'
import { ThemeSwitch, LanguageSwitch, LastfmSettings, BgSoundsList, InstallHint } from '../shell/Settings'
import { useInstallState } from '../shell/installPrompt'
import comicsPic from './hub/comics.svg'
import notesPic from './hub/notes.svg'
import formsPic from './hub/forms.svg'
import aiPic from './hub/ai.svg'
import systemPic from './hub/system.svg'
import diagramsPic from './hub/diagrams.svg'
import colorsPic from './hub/colors.svg'
import paperPic from './hub/paper.svg'
import githubPic from './hub/github.svg'
import arxivPic from './hub/arxiv.svg'
import topPic from './hub/top.svg'
import { Acts } from './hub/Acts'
import { Bloom, Outlines, thingsOf } from './hub/Bloom'
import { Moods } from './hub/Moods'
import { SPOTS, useHouse } from './hub/room'
import { useCorner } from './hub/useCorner'
import './HomePage.css'

const ThemeGallery = lazyPage(() => import('../shell/ThemeGallery'))
const LinkEditor = lazyPage(() => import('../links/LinkEditor'))
const FIVE_MIN = 5 * 60_000
/** Shown until the covers arrive, or when there are none to show. */
const SPINES = Array.from({ length: 11 }, (_, i) => <i key={i} />)

/** One of our own drawings (scripts/hub-art.py), filling the top of its door. */
const Pic = ({ src }: { src: string }) => <img className="hub-pic" src={src} alt="" decoding="async" />

/** What each door shows. Every door has a picture (FE-A15). Same query keys as the rooms themselves, so opening a room does not ask again (FE-D01). */
function useDoors(): Record<DoorKey, { line?: string; art: ReactNode }> {
  const { t, i18n } = useTranslation()
  const n = new Intl.NumberFormat(i18n.language === 'en' ? 'en' : 'vi')
  const { data: stats } = useQuery({ queryKey: ['stats'], queryFn: fetchStats, staleTime: FIVE_MIN })
  const { data: plays } = useQuery({ queryKey: ['stats', 'plays', 90], queryFn: () => fetchPlayStats(90), staleTime: FIVE_MIN })
  const { data: videos } = useQuery({ queryKey: ['videos'], queryFn: fetchVideos, staleTime: LIBRARY_STALE_TIME })
  const { data: books } = useQuery({ queryKey: ['ebooks'], queryFn: fetchEbooks, staleTime: LIBRARY_STALE_TIME })
  const { data: issues } = useQuery(issuesQuery)

  // the covers the family plays most, each album once
  const covers = [...new Map((plays?.top ?? []).filter(p => p.cover_url).map(p => [p.cover_url, p])).values()].slice(0, 8)
  const film = videos?.[0]
  // book covers: never one the family marked sensitive, nor a file nobody named the author of (the mark may be missing there)
  const shelf = [...new Map((books ?? []).filter(b => b.cover_url && b.is_nsfw === false && b.format === 'epub' && b.author && !/^unknown/i.test(b.author)).map(b => [b.title, b])).values()].slice(0, 6)
  const issue = issues?.[0]

  return {
    music: {
      line: stats && t('rooms.music_count', { tracks: n.format(stats.tracks), albums: n.format(stats.albums) }),
      art: <span className="hub-covers" data-n={covers.length}>{covers.map(p => <Cover key={p.cover_url} src={p.cover_url} seed={p.cover_url} label={p.album_title} size={200} className="hub-cover" eager />)}</span>,
    },
    news: {
      line: issue && t('rooms.paper_issue', { day: dayOf(issue.date).toLocaleDateString(i18n.language === 'en' ? 'en' : 'vi', { weekday: i18n.language === 'en' ? 'short' : 'long', day: 'numeric', month: 'numeric' }) }),
      art: (
        <>
          {issue && <span className="hub-lead" lang="vi">{issue.lead.title}</span>}
          {issue?.lead.photo ? <LivePhoto photo={issue.lead.photo} className="hub-photo" decorative /> : <Pic src={paperPic} />}
        </>
      ),
    },
    films: {
      line: videos?.length ? t('rooms.films_count', { n: n.format(videos.length) }) : undefined,
      // a still from the newest film; when it cannot load, the lit blue screen behind it stays
      art: <span className="hub-screen">{film && <img key={film.id} src={film.poster_url || `${MEDIA}/video-posters/${film.id}`} alt="" decoding="async" onError={e => { e.currentTarget.hidden = true }} />}</span>,
    },
    books: {
      line: books?.length ? t('rooms.books_count', { n: n.format(books.length) }) : undefined,
      art: <span className="hub-shelf">{shelf.length ? shelf.map(b => <Cover key={b.id} src={b.cover_url} seed={b.id} label={b.title} size={150} className="hub-book" eager />) : SPINES}</span>,
    },
    comics: { art: <Pic src={comicsPic} /> },
    github: { art: <Pic src={githubPic} /> },
    arxiv: { art: <Pic src={arxivPic} /> },
    top: { art: <Pic src={topPic} /> },
    notes: { art: <Pic src={notesPic} /> },
    forms: { art: <Pic src={formsPic} /> },
    ai: { art: <Pic src={aiPic} /> },
    system: { art: <Pic src={systemPic} /> },
    diagrams: { art: <Pic src={diagramsPic} /> },
    colors: { art: <Pic src={colorsPic} /> },
  }
}

function SettingRow({ icon, title, hint, children }: { icon: IconName; title: string; hint?: string; children: ReactNode }) {
  return (
    <div className="home-set">
      <div className="home-set-head">
        <Icon name={icon} />
        <div className="home-set-label">
          <h3>{title}</h3>
          {hint && <p>{hint}</p>}
        </div>
      </div>
      <div className="home-set-body">{children}</div>
    </div>
  )
}

/** Brings corner `at` to the middle of what its sheet leaves free: beside it on a wide screen, above it elsewhere. */
function useCloser(at: number) {
  const pic = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const el = pic.current
    if (!el) return
    const move = () => {
      const sheet = document.querySelector<HTMLElement>('.corner-sheet')
      if (at < 0 || !sheet) { el.style.transform = ''; return }
      const [x, y, w, h] = SPOTS[PLACES[at].key].box, size = el.offsetWidth, home = el.offsetParent!.getBoundingClientRect()
      const beside = innerWidth >= 900 && innerWidth > innerHeight
      const wide = beside ? innerWidth - sheet.offsetWidth - 56 : innerWidth, high = beside ? innerHeight : innerHeight - sheet.offsetHeight
      const s = Math.min(wide * .9 / (w * size), high * .86 / (h * size), 2.2)
      el.style.transform = `translate(${wide / 2 - home.left - el.offsetLeft - (x + w / 2) * size * s}px, ${high / 2 - home.top - el.offsetTop - (y + h / 2) * size * s}px) scale(${s})`
    }
    move()
    addEventListener('resize', move)
    // one's own cards come after the sheet is open and make it higher
    const sheet = document.querySelector('.corner-sheet'), grows = new ResizeObserver(move)
    if (sheet) grows.observe(sheet)
    return () => { removeEventListener('resize', move); grows.disconnect() }
  }, [at])
  return pic
}

/**
 * "/" Trang chủ (PWA start page): a picture of the room, where a corner is chosen, then one of its cards. The signs work right away;
 * numbers and covers arrive after, and a request that fails only leaves the plain line of text.
 * The open corner is in the URL (?goc=nook): Back closes it, and coming back from a room finds it open.
 * What is playing is in the player bar / mini player below, so it is not repeated here.
 */
export default function HomePage() {
  const { t } = useTranslation()
  const bg = useBgSounds(), { track } = usePlayer(), inBar = useDesktop() && !!track   // the player bar has a button for the background sounds: one place is enough
  const doors = useDoors()
  const install = useInstallState()
  const house = useHouse()
  const [sheet, setSheet] = useState<'' | 'settings' | 'themes'>('')
  const [recent] = useState(recentDoors)
  const [params, setParams] = useSearchParams()
  const { state, key: visit } = useLocation()
  const navigate = useNavigate()
  const at = PLACES.findIndex(p => p.key === params.get('goc')), corner = PLACES[at]
  const room = useCloser(at)
  const { data: links = [] } = useQuery(linksQuery)
  const { data: broken = 0 } = useQuery(dotQuery)   // new troubles, on the owner's devices only: a still dot on the System card and its corner (FE-A43)
  const [changing, setChanging] = useState(false), [edit, setEdit] = useState<{ link?: LinkCard; wears: string } | null>(null)
  const mouse = useCorner(!!corner || sheet !== ''), shown = corner ?? PLACES.find(p => p.key === mouse.on)
  const added = links.filter(l => l.place === shown?.key), plates = platesFor(shown?.doors.map(d => d.wears) ?? [], added.length + 1)
  const things = shown ? thingsOf(shown) : []
  // the thing at work for a moment: the one that was pressed, and on coming back from a room the thing of that room ('default': the app has only just been opened)
  const [just, setJust] = useState<string | null>(() => visit === 'default' ? null : recent[0]?.key ?? null)
  useEffect(() => { if (just) { const end = setTimeout(() => setJust(null), 2600); return () => clearTimeout(end) } }, [just])
  const btn = useRef<HTMLButtonElement>(null)
  const h = new Date().getHours()
  const greeting = h < 12 ? 'morning' : h < 18 ? 'afternoon' : 'evening'
  const leave = () => { setChanging(false); if ((state as { here?: boolean } | null)?.here) navigate(-1); else setParams({}, { replace: true }) }

  const door = (d: Door) => {
    const line = doors[d.key].line ?? (d.line && t(d.line))
    const dot = d.key === 'system' && broken > 0
    return (
      <Link key={d.key} to={dot ? ROUTES.trace : d.to} className={`home-tile ${d.wears} door-${d.key}`} data-door={d.key}>
        <i className="hub-crest" aria-hidden="true" />
        <span className="hub-art" aria-hidden="true">{doors[d.key].art}</span>
        <span className="hub-name">{t(d.label)}{dot && <i className="hub-new" role="img" aria-label={t('trace.dot')} />}</span>
        {line && <span className="hub-line">{line}</span>}
      </Link>
    )
  }

  // in the open corner too, the thing of a card is lit in the picture beside it
  const point = (e: { target: EventTarget; currentTarget: Element }) => { const i = [...e.currentTarget.children].findIndex(c => c.contains(e.target as Node)); mouse.setLit(things[i] ?? null) }

  // a sound that starts by itself is silenced where one sees it first
  return (
    <div className="home" data-corner={corner?.key}>
      <header className="home-top">
        <h1>{t(`hub.greeting_${greeting}`)}</h1>
        {bg.day && <button type="button" className="home-custom home-mute" aria-label={t('settings.day_mute')} title={t('settings.day_mute')} onClick={() => bg.setActive(null)}><Icon name="sound" /></button>}
        <button type="button" ref={btn} className="home-custom" aria-label={t('shell.appearance')} aria-haspopup="dialog" aria-expanded={sheet !== ''} onClick={() => setSheet('settings')}>
          <Icon name="settings" /><span>{t('shell.appearance')}</span>
        </button>
      </header>
      <nav className="room" aria-label={t('rooms.choose')}>
        <div className="room-pic" ref={room} {...mouse.pic}>
          <div ref={house} />
          <Moods />
          <Acts lit={mouse.lit} just={just} near={shown ? shown.doors.map(d => d.key) : []}><Outlines place={shown} lit={mouse.lit} /></Acts>
          {PLACES.map(p => {
            const { box: [x, y, w, h], sign } = SPOTS[p.key], names = p.doors.map(d => t(d.label))
            return (
              <button
                key={p.key} type="button" className="room-spot" data-place={p.key} data-on={p.key === mouse.on || undefined} aria-haspopup="dialog" aria-expanded={p === corner}
                style={{ left: `${x * 100}%`, top: `${y * 100}%`, width: `${w * 100}%`, height: `${h * 100}%` }}
                onClick={e => { const at = e.detail ? mouse.hit(e) : null; setJust(at?.thing ?? null); setParams({ goc: at?.place || p.key }, { state: { here: true } }) }}
              >
                <span className="room-sign" style={{ left: `${(sign[0] - x) / w * 100}%`, top: `${(sign[1] - y) / h * 100}%` }}>
                  <b className="place-name">{t(p.label)}{broken > 0 && p.doors.some(d => d.key === 'system') && <i className="hub-new" role="img" aria-label={t('trace.dot')} />}</b>
                  <small className="place-has">{names.length > 4 ? `${names.slice(0, 4).join(', ')}…` : names.join(', ')}</small>
                </span>
              </button>
            )
          })}
        </div>
      </nav>
      {shown && !corner && (
        <Bloom key={shown.key} place={shown} closing={mouse.closing} lit={things.indexOf(mouse.lit ?? '')} onPoint={i => mouse.setLit(i === null ? null : things[i] ?? null)} onEnter={mouse.stay}
          cards={[...shown.doors.map(door), ...added.map((l, i) => <LinkTile key={l.id} link={l} wears={plates[i]} />)]} />
      )}
      <nav className="recent" aria-labelledby="recent">
        <h2 id="recent">{t('hub.recent')}</h2>
        {recent.map(d => <Link key={d.key} to={d.to} data-recent={d.key}><span className={`recent-art door-${d.key}`} aria-hidden="true">{d.key === 'news' ? <Pic src={paperPic} /> : doors[d.key].art}</span>{t(d.label)}</Link>)}
      </nav>
      <Sheet
        open={!!corner} onClose={leave} label={corner ? t(corner.label) : ''} side className="corner-sheet"
        header={corner && <><h2 className="place-name">{t(corner.label)}</h2><p className="place-hint">{t(corner.hint)}</p><IconButton icon="close" label={t('ui.close')} onClick={leave} /></>}
      >
        {corner && <div className="hub"><section className={`place place-${corner.key}`}><div className="place-doors" data-n={corner.doors.length + added.length} onPointerOver={point} onFocus={point} onPointerLeave={() => mouse.setLit(null)}>{corner.doors.map(door)}{added.map((l, i) => <LinkTile key={l.id} link={l} wears={plates[i]} onEdit={changing ? () => setEdit({ link: l, wears: plates[i] }) : undefined} />)}</div></section></div>}
        {corner && (
          <div className="place-more">
            <Button variant="ghost" icon="plus" onClick={() => setEdit({ wears: plates[added.length] })}>{t('links.new')}</Button>
            {added.length > 0 && <Button variant="ghost" icon={changing ? 'check' : 'edit'} aria-pressed={changing} onClick={() => setChanging(!changing)}>{t(changing ? 'links.done' : 'links.change')}</Button>}
          </div>
        )}
      </Sheet>
      {edit && corner && <Suspense fallback={null}><LinkEditor place={corner.key} placeName={t(corner.label)} {...edit} onClose={() => setEdit(null)} /></Suspense>}
      <Sheet open={sheet === 'settings'} onClose={() => setSheet('')} label={t('shell.appearance')} cancelLabel={t('ui.close')} anchor={btn.current} className="home-sheet">
        <SettingRow icon="sun" title={t('settings.theme')}><ThemeSwitch onAll={() => setSheet('themes')} /></SettingRow>
        <SettingRow icon="language" title={t('settings.language')}><LanguageSwitch /></SettingRow>
        <SettingRow icon="lastfm" title={t('settings.lastfm')} hint={t('settings.lastfm_hint')}><LastfmSettings /></SettingRow>
        {!inBar && <SettingRow icon="sound" title={t('settings.bg')} hint={t('settings.bg_hint')}><BgSoundsList /></SettingRow>}
        {install !== 'none' && <SettingRow icon="install" title={t('settings.install')}><InstallHint /></SettingRow>}
      </Sheet>
      <Sheet open={sheet === 'themes'} onClose={() => setSheet('')} label={t('settings.theme')} header={<h2>{t('settings.theme')}</h2>} cancelLabel={t('ui.close')} className="theme-sheet"><Suspense fallback={<SkeletonRows count={6} />}><ThemeGallery /></Suspense></Sheet>
    </div>
  )
}
