import { useCallback, useMemo, useSyncExternalStore } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { addTrackToPlaylist, createPlaylist, deletePlaylist, fetchPlaylists, removeTrackFromPlaylist, renamePlaylist, type Playlist } from '../api'
import { useDialogs } from '../DialogContext'
import { useOwnerGate } from './ownerGate'

// Playlists, one source for the whole app (FE-D01 / FE-D07, plan T4):
//  - shared ("Perm") lists: ONE react-query, key ['playlists'], GET /api/v1/playlists. Rows never fetch.
//  - this-device ("Local") lists: localStorage, same key and JSON shape as before, as a small store so every
//    screen updates together.
// Changes to shared lists need the owner password (useOwnerGate).

export type AnyPlaylist = Playlist & { is_local: boolean }
export const FAVORITES = 'Favorites'
export const PLAYLISTS_KEY = ['playlists'] as const

const LOCAL_KEY = 'cozyroom_local_playlists'
const listeners = new Set<() => void>()
let localCache: Playlist[] | null = null
export const getLocalPlaylists = (): Playlist[] => {
  if (!localCache) { try { localCache = JSON.parse(localStorage.getItem(LOCAL_KEY) || '[]') } catch { localCache = [] } }
  return localCache!
}
export const saveLocalPlaylists = (lists: Playlist[]) => {
  localCache = lists
  try { localStorage.setItem(LOCAL_KEY, JSON.stringify(lists)) } catch (e) { console.error('Failed to save local playlists', e) }
  listeners.forEach(f => f())
}
const subscribe = (f: () => void) => {
  listeners.add(f)
  const onStorage = (e: StorageEvent) => { if (e.key === LOCAL_KEY) { localCache = null; f() } }
  addEventListener('storage', onStorage)
  return () => { listeners.delete(f); removeEventListener('storage', onStorage) }
}

/** The shared playlists query. `enabled: false` reads the cache only (e.g. a menu that is not open). */
export function usePlaylistsQuery(enabled = true) {
  return useQuery({ queryKey: PLAYLISTS_KEY, queryFn: fetchPlaylists, staleTime: 30_000, enabled })
}

/** This device's lists first, then the shared ones. */
export function usePlaylists(enabled = true) {
  const q = usePlaylistsQuery(enabled)
  const local = useSyncExternalStore(subscribe, getLocalPlaylists)
  const all = useMemo<AnyPlaylist[]>(() => [
    ...local.map(l => ({ ...l, is_local: true })),
    ...(q.data ?? []).map(l => ({ ...l, is_local: false })),
  ], [local, q.data])
  return { all, isLoading: q.isLoading, isError: q.isError }
}

/** Every change to a playlist. Render `sheet` (owner password) once where this is used. */
export function usePlaylistActions() {
  const { t } = useTranslation()
  const qc = useQueryClient()
  const { toast } = useDialogs()
  const { withOwner, sheet } = useOwnerGate()
  const refresh = useCallback((id?: string) => {
    qc.invalidateQueries({ queryKey: PLAYLISTS_KEY })
    if (id) qc.invalidateQueries({ queryKey: ['playlist-tracks', id] })
  }, [qc])
  const fail = useCallback((e: unknown) => { console.error(e); toast((e as Error)?.message || t('music.failed'), 'error') }, [toast, t])

  const toggleTrack = useCallback(async (list: AnyPlaylist, trackId: string, add: boolean) => {
    if (list.is_local) {
      saveLocalPlaylists(getLocalPlaylists().map(l => l.id !== list.id ? l : {
        ...l, track_ids: add ? [...l.track_ids.filter(id => id !== trackId), trackId] : l.track_ids.filter(id => id !== trackId),
      }))
      return
    }
    try {
      await withOwner(pw => add ? addTrackToPlaylist(list.id, trackId, pw) : removeTrackFromPlaylist(list.id, trackId, pw))
      refresh(list.id)
    } catch (e) { fail(e) }
  }, [withOwner, refresh, fail])

  /** Star = the "Favorites" list (shared one if it exists, else a list on this device is created). */
  const toggleFavorite = useCallback(async (all: AnyPlaylist[], trackId: string) => {
    const fav = all.find(l => l.name === FAVORITES)
    if (fav) return toggleTrack(fav, trackId, !fav.track_ids.includes(trackId))
    saveLocalPlaylists([...getLocalPlaylists(), { id: 'local_favs_' + Date.now(), name: FAVORITES, track_ids: [trackId] }])
  }, [toggleTrack])

  /** A new list; `trackId` is put into it at once. */
  const create = useCallback(async (name: string, shared: boolean, trackId?: string): Promise<boolean> => {
    const v = name.trim()
    if (!v) return false
    if (!shared) {
      saveLocalPlaylists([...getLocalPlaylists(), { id: 'local_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7), name: v, track_ids: trackId ? [trackId] : [] }])
      return true
    }
    try { const r = await withOwner(async pw => { const l = await createPlaylist(v, pw); if (trackId) await addTrackToPlaylist(l.id, trackId, pw); return l }); refresh(); return !!r } catch (e) { fail(e); return false }
  }, [withOwner, refresh, fail])

  const remove = useCallback(async (list: AnyPlaylist): Promise<boolean> => {
    if (list.is_local) { saveLocalPlaylists(getLocalPlaylists().filter(l => l.id !== list.id)); return true }
    try { const r = await withOwner(pw => deletePlaylist(list.id, pw).then(() => true)); refresh(); return !!r } catch (e) { fail(e); return false }
  }, [withOwner, refresh, fail])

  const rename = useCallback(async (list: AnyPlaylist, name: string) => {
    const v = name.trim()
    if (!v || v === list.name) return
    if (list.is_local) { saveLocalPlaylists(getLocalPlaylists().map(l => l.id === list.id ? { ...l, name: v } : l)); return }
    try { await withOwner(pw => renamePlaylist(list.id, v, pw)); refresh() } catch (e) { fail(e) }
  }, [withOwner, refresh, fail])

  return { toggleTrack, toggleFavorite, create, remove, rename, refresh, sheet }
}
