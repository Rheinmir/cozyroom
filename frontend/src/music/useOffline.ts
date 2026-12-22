import { useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useDialogs } from '../DialogContext'
import { MEDIA } from '../endpoints'
import { deleteOfflineTrack, listOfflineTrackIds, saveOfflineTrack } from '../offlineStore'

/** Tracks kept on this device for listening offline (IndexedDB, offlineStore.ts); same 320 kbps download as before. */
export function useOffline() {
  const { t } = useTranslation()
  const { toast } = useDialogs()
  const [ids, setIds] = useState<Set<string>>(new Set())
  const [busy, setBusy] = useState<Set<string>>(new Set())
  useEffect(() => { listOfflineTrackIds().then(l => setIds(new Set(l))) }, [])

  const toggle = useCallback(async (trackId: string) => {
    if (ids.has(trackId)) {
      await deleteOfflineTrack(trackId)
      setIds(p => { const n = new Set(p); n.delete(trackId); return n })
      return
    }
    setBusy(p => new Set(p).add(trackId))
    try {
      const res = await fetch(`${MEDIA}/audio/${trackId}?q=320`)
      if (!res.ok) throw new Error('download failed')
      const r = await saveOfflineTrack(trackId, await res.blob(), '320')
      if (r.ok) setIds(p => new Set(p).add(trackId))
      else toast(t('playlist.offline_quota', { defaultValue: 'Không đủ dung lượng lưu trữ để tải bài này' }), 'error')
    } catch (e) {
      console.error('offline download failed', e)
      toast(t('playlist.offline_failed', { defaultValue: 'Tải bài hát để nghe offline thất bại' }), 'error')
    } finally {
      setBusy(p => { const n = new Set(p); n.delete(trackId); return n })
    }
  }, [ids, toast, t])

  return { ids, busy, toggle }
}
export type OfflineCtl = ReturnType<typeof useOffline>
