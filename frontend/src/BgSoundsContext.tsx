import { createContext, useContext, useState, useEffect, useRef, useCallback, ReactNode } from 'react'
import { API } from './endpoints'
import { stopDaySound } from './theme'

export type BgSoundName = string

interface AvailableSound {
  name: BgSoundName
  label: string
}

interface BgState {
  active: BgSoundName | null
  volume: number
}

interface BgSoundsCtx extends BgState {
  sounds: AvailableSound[]
  isPlaying: boolean
  /** the sound of the day (shell/DayLook.tsx): it is on by itself, below any sound chosen by hand */
  day: BgSoundName | null
  setDay: (name: BgSoundName | null) => void
  /** a song or a film is on: the sound of the day waits. One chosen by hand goes on. */
  hush: (quiet: boolean) => void
  panelOpen: boolean
  setPanelOpen: (open: boolean) => void
  setActive: (name: BgSoundName | null) => void
  setVolume: (v: number) => void
}

const STORAGE_KEY = 'bg-sounds'
const GESTURES = ['pointerup', 'touchend', 'keydown'] as const

// Noise sounds shown first in the list — served as files from Apple's originals
const NOISE_SOUNDS: AvailableSound[] = [
  { name: 'balanced-noise', label: 'Balanced Noise' },
  { name: 'bright-noise',   label: 'Bright Noise' },
  { name: 'dark-noise',     label: 'Dark Noise' },
]

const NOISE_NAMES = new Set(NOISE_SOUNDS.map(s => s.name))

function loadState(): BgState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const p = JSON.parse(raw)
      return {
        active: p.active ?? null,
        volume: typeof p.volume === 'number' ? Math.max(0, Math.min(1, p.volume)) : 0.3,
      }
    }
  } catch {}
  return { active: null, volume: 0.3 }
}


const Ctx = createContext<BgSoundsCtx | null>(null)

export function BgSoundsProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<BgState>(loadState)
  const [ambientSounds, setAmbientSounds] = useState<AvailableSound[]>([])
  const [panelOpen, setPanelOpen] = useState(false)
  const [day, setDay] = useState<BgSoundName | null>(null)
  const [quiet, hush] = useState(false)
  const sounding = state.active ?? (quiet ? null : day)

  const audioRef   = useRef<HTMLAudioElement | null>(null)
  const playingRef = useRef<BgSoundName | null>(null)

  useEffect(() => {
    fetch(`${API}/ambient-sounds`)
      .then(r => r.ok ? r.json() : [])
      .then((list: AvailableSound[]) => setAmbientSounds(list))
      .catch(() => {})
  }, [])

  function stopAll() {
    if (audioRef.current) {
      audioRef.current.pause()
      audioRef.current.src = ''
    }
    playingRef.current = null
  }

  function startSound(name: BgSoundName, volume: number) {
    if (!audioRef.current) audioRef.current = new Audio()
    const audio = audioRef.current
    audio.volume = volume
    audio.loop = true
    audio.src = `${API}/ambient-sounds/${encodeURIComponent(name)}`
    // Randomize start position for fresh feel each play — noise files are short so skip
    if (!NOISE_NAMES.has(name)) {
      audio.addEventListener('loadedmetadata', function onMeta() {
        audio.removeEventListener('loadedmetadata', onMeta)
        if (audio.duration > 10) audio.currentTime = Math.random() * audio.duration
      })
    }
    playingRef.current = name
    // a browser lets nothing sound before the first touch: the sound starts with it, if it is still wanted then
    audio.play().catch(e => { if (e?.name === 'NotAllowedError') GESTURES.forEach(g => document.addEventListener(g, onTouch, true)) })
  }
  const onTouch = useRef(() => {
    if (!playingRef.current || !audioRef.current) return done()
    audioRef.current.play().then(done, () => {})
  }).current
  function done() { GESTURES.forEach(g => document.removeEventListener(g, onTouch, true)) }

  // Handle active sound switch — stop old, start new
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!sounding) { stopAll(); return }
    if (playingRef.current === sounding) return
    stopAll()
    startSound(sounding, state.volume)
  }, [sounding]) // intentionally omit state.volume to avoid restart on volume change

  // Handle volume changes — update in-place, never restart
  useEffect(() => {
    if (audioRef.current) audioRef.current.volume = state.volume
  }, [state.volume])

  // Persist
  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ active: state.active, volume: state.volume }))
  }, [state.active, state.volume])

  const setActive = useCallback((name: BgSoundName | null) => {
    setDay(null); stopDaySound()   // a choice by hand, silence too, ends the sound of the day
    setState(s => ({ ...s, active: name }))
  }, [])

  const setVolume = useCallback((v: number) => {
    setState(s => ({ ...s, volume: Math.max(0, Math.min(1, v)) }))
  }, [])

  const allSounds: AvailableSound[] = [...NOISE_SOUNDS, ...ambientSounds.filter(s => !NOISE_NAMES.has(s.name))]

  return (
    <Ctx.Provider value={{
      active: state.active ?? day,
      volume: state.volume,
      day, setDay, hush,
      sounds: allSounds,
      isPlaying: (state.active ?? day) !== null,
      panelOpen,
      setPanelOpen,
      setActive,
      setVolume,
    }}>
      {children}
    </Ctx.Provider>
  )
}

export function useBgSounds(): BgSoundsCtx {
  const ctx = useContext(Ctx)
  if (!ctx) throw new Error('useBgSounds must be used inside BgSoundsProvider')
  return ctx
}
