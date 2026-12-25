import { useEffect, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { useDialogs } from '../DialogContext'
import { FormsError } from '../forms/api'
import { useOwnerGate } from '../music/ownerGate'
import { getOwnerPw } from '../ownerAuth'
import type { Place } from '../shell/rooms'
import { Button, IconButton, Sheet } from '../ui'
import { LinkFace } from './LinkTile'
import { dropLink, linksQuery, lookAt, picUrl, saveLink, webAddress, type LinkCard } from './links'
import { cardPicture, fromBase64, type CardPicture } from './picture'
import './LinkEditor.css'

type Pic = 'keep' | 'none' | CardPicture

/** Adds a card to a corner of Trang chủ, or changes one: address, name, picture. The name and the picture come from the page itself unless the owner gives others. */
export default function LinkEditor({ place, placeName, link, wears, onClose }: { place: Place['key']; placeName: string; link?: LinkCard; wears: string; onClose: () => void }) {
  const { t } = useTranslation(), { toast, confirm } = useDialogs(), qc = useQueryClient(), { withOwner, sheet } = useOwnerGate()
  const [open, setOpen] = useState(!!getOwnerPw())
  const [url, setUrl] = useState(link?.url ?? ''), [name, setName] = useState(link?.name ?? ''), [named, setNamed] = useState(!!link)
  const [pic, setPic] = useState<Pic>(link?.pic ? 'keep' : 'none'), [own, setOwn] = useState(!!link)
  const [state, setState] = useState<'' | 'looking' | 'none' | 'off' | 'bad'>(''), [wrong, setWrong] = useState(false), [busy, setBusy] = useState(false)
  const file = useRef<HTMLInputElement>(null), field = useRef<HTMLInputElement>(null), seen = useRef(link?.url ?? ''), turn = useRef(0), asked = useRef(false)

  // the owner first: a visitor who presses "Thêm mới" is not shown a form that cannot be sent
  useEffect(() => {
    if (open || asked.current) return
    asked.current = true
    withOwner(async () => true).then(ok => ok ? setOpen(true) : onClose())
  }, [open, withOwner, onClose])

  const look = async (address: string, picture: boolean) => {
    const mine = ++turn.current
    seen.current = address
    setState('looking')
    try {
      const page = await withOwner(pw => lookAt(pw, address))
      if (mine !== turn.current) return
      if (!page) { setState(''); return }
      if (!named) setName(page.name)
      const got = picture && page.data ? await cardPicture(fromBase64(page.data, page.kind ?? ''), false).catch(() => null) : null
      if (mine !== turn.current) return
      if (picture) setPic(got ?? 'none')
      setState(picture && !got ? 'none' : '')
    } catch (e) { if (mine === turn.current) { setState(e instanceof FormsError && e.why === 'page' ? 'none' : 'off'); if (picture) setPic('none') } }
  }
  // the page is asked once the address stands still
  useEffect(() => {
    const address = webAddress(url)
    if (!open || !address || address === seen.current) return
    const id = setTimeout(() => look(address, !own), 700)
    return () => clearTimeout(id)
  }, [url, open, own])   // eslint-disable-line react-hooks/exhaustive-deps

  const choose = async (f?: File) => {
    if (!f) return
    turn.current++
    try { setPic(await cardPicture(f, true)); setOwn(true); setState('') } catch { setState('bad') }
  }
  const ofPage = () => { const address = webAddress(url); setOwn(false); if (address) look(address, true); else { setWrong(true); field.current?.focus() } }

  const save = async () => {
    const address = webAddress(url)
    if (!address) { setWrong(true); field.current?.focus(); return }
    if (!name.trim() || busy) return
    setBusy(true)
    const p = pic === 'keep' ? { fit: link?.fit, tone: link?.tone } : pic === 'none' ? { image: '' } : { image: pic.data, fit: pic.fit, tone: pic.tone }
    try {
      const kept = await withOwner(pw => saveLink(pw, { place, name: name.trim(), url: address, ...p }, link?.id))
      if (kept) {
        qc.setQueryData<LinkCard[]>(linksQuery.queryKey, l => link ? l?.map(x => x.id === kept.id ? kept : x) : [...(l ?? []), kept])
        qc.invalidateQueries({ queryKey: linksQuery.queryKey })
        onClose()
      } else setBusy(false)
    } catch (e) { setBusy(false); toast(t(e instanceof FormsError && e.why === 'full' ? 'links.full' : 'links.not_saved')) }
  }
  const drop = async () => {
    if (!link || !await confirm({ title: t('links.drop', { name: link.name }), message: t('links.drop_line'), confirmLabel: t('links.remove'), danger: true })) return
    try {
      if (await withOwner(pw => dropLink(pw, link.id).then(() => true, (e: FormsError) => { if (e.why === 'gone') return true; throw e }))) { qc.setQueryData<LinkCard[]>(linksQuery.queryKey, l => l?.filter(x => x.id !== link.id)); onClose() }
    } catch { toast(t('links.not_saved')) }
  }

  const src = pic === 'keep' ? link?.pic && picUrl(link.pic) : pic === 'none' ? undefined : pic.url
  const hung = pic === 'keep' ? link : pic === 'none' ? undefined : pic, title = link ? t('links.edit') : t('links.add_to', { place: placeName })
  return (
    <>
      <Sheet open={open} onClose={onClose} label={title} className="link-sheet" header={<><h2>{title}</h2><IconButton icon="close" label={t('ui.close')} onClick={onClose} /></>}>
        <form className="link-form" noValidate onSubmit={e => { e.preventDefault(); save() }}>
          <label className="link-field"><span>{t('links.address')}</span>
            <input ref={field} className="mu-field" type="url" inputMode="url" autoComplete="off" autoCapitalize="none" autoFocus={!link} spellCheck={false} placeholder={t('links.address_eg')} value={url} aria-invalid={wrong || undefined} aria-describedby={wrong ? 'link-wrong' : undefined} onChange={e => { setUrl(e.target.value); setWrong(false) }} />
          </label>
          {wrong && <p id="link-wrong" className="mu-pw-err" role="alert">{t('links.address_wrong')}</p>}
          <label className="link-field"><span>{t('links.name')}</span>
            <input className="mu-field" autoComplete="off" maxLength={40} value={name} onChange={e => { setName(e.target.value); setNamed(!!e.target.value) }} />
          </label>
          <div className="link-look hub">
            <div className={`home-tile ${wears} link-tile`}><LinkFace link={{ name: name || t('links.name'), url: webAddress(url) ?? '', fit: hung?.fit, tone: hung?.tone }} src={src} /></div>
            <div className="link-pick">
              <Button onClick={() => file.current?.click()}>{t('links.own_picture')}</Button>
              <Button disabled={state === 'looking'} onClick={ofPage}>{t('links.page_picture')}</Button>
              <p role="status">{state === 'looking' ? t('links.looking') : state ? t(`links.look_${state}`) : ''}</p>
            </div>
            <input ref={file} type="file" accept="image/*" hidden onChange={e => { choose(e.target.files?.[0]); e.target.value = '' }} />
          </div>
          <div className="link-act">
            {link && <Button variant="ghost" icon="trash" className="link-drop" onClick={drop}>{t('links.remove')}</Button>}
            <Button variant="solid" type="submit" disabled={busy || !url.trim() || !name.trim() || state === 'looking'}>{t(link ? 'links.save' : 'links.add')}</Button>
          </div>
        </form>
      </Sheet>
      {sheet}
    </>
  )
}
