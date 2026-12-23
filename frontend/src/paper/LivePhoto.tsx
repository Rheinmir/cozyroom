import { useEffect, useRef, useState } from 'react'
import { photoUrl, type Photo } from './paper'
import './LivePhoto.css'

/**
 * A photo of Nhật Báo, printed in dots and moving a little (alive.ts). It is a normal <img> until the moving
 * version has drawn its first frame, and stays one when that is not possible.
 */
export function LivePhoto({ photo, className, decorative }: { photo: Photo; className?: string; decorative?: boolean }) {
  const box = useRef<HTMLSpanElement>(null), img = useRef<HTMLImageElement>(null), canvas = useRef<HTMLCanvasElement>(null)
  const [ready, setReady] = useState(false)
  useEffect(() => { if (img.current?.complete && img.current.naturalWidth) setReady(true) }, [])
  useEffect(() => {
    if (!ready) return
    let stop: (() => void) | undefined, gone = false
    import('./alive').then(({ wake }) => { if (!gone && box.current && img.current && canvas.current) stop = wake(box.current, img.current, canvas.current, photo.live) }).catch(() => { /* the still photo is fine */ })
    return () => { gone = true; stop?.() }
  }, [ready, photo])
  return (
    <span className={['photo', className].filter(Boolean).join(' ')} ref={box}>
      <img ref={img} src={photoUrl(photo)} width={photo.w} height={photo.h} alt={decorative ? '' : photo.alt} decoding="async" onLoad={() => setReady(true)} />
      <canvas ref={canvas} aria-hidden="true" />
    </span>
  )
}
