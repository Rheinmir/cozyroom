import { Suspense, useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useDialogs } from '../DialogContext'
import i18n from '../i18n/i18n'
import { ROUTES } from '../routes'
import { lazyPage } from '../staleChunk'
import { lookShot, takeBack, themeName, wearLook, type Theme } from '../theme'
import { Button, EmptyState, Icon, IconButton, Segmented, Sheet, SkeletonRows } from '../ui'
import { useDesktop } from '../shell/useDesktop'
import { AnswerForm, Thanks } from './AnswerForm'
import { Answers } from './Answers'
import { addImage, linkOf, ownFile, saveAs } from './api'
import { EditDesk, EditPaper, EditSteps, Settings } from './Editors'
import { FormLang } from './lang'
import { darkLook } from './look'
import { make, move, newId, retype, type Form, type Item, type Kind, type Vals, type Way } from './model'
import { Locked, usePw } from './owner'
import { Paper } from './Paper'
import { DeskContext, Kinds, Labelled, Switch, useName, type Desk } from './Pieces'
import { useForm } from './useForm'
import './forms.css'
import './editors.css'

const ThemeGallery = lazyPage(() => import('../shell/ThemeGallery'))
const STYLE = 'cozyroom-form-style'
type Style = 'paper' | 'desk' | 'steps'
type Mode = 'edit' | 'view' | 'print' | 'answers'
const style0 = (): Style => { try { const s = localStorage.getItem(STYLE); return s === 'desk' || s === 'steps' ? s : 'paper' } catch { return 'paper' } }

/** /notes/forms/<id>: one form: edited in three ways, tried out, printed, and its answers. */
export default function FormPage() {
  const { id = '' } = useParams(), [pw] = usePw()
  return pw ? <Bench key={id} pw={pw} id={id} /> : <Locked />
}

function Bench({ pw, id }: { pw: string; id: string }) {
  const { t } = useTranslation(), go = useNavigate(), { form, saved, err, change, settle, load } = useForm(pw, id)
  const { confirm } = useDialogs()
  useEffect(() => { if (form?.look) wearLook(form.look) }, [form?.look])
  useEffect(() => takeBack, [])
  useEffect(() => {
    if (saved !== 'clash') return
    confirm({ title: t('forms.clash'), message: t('forms.clash_line'), confirmLabel: t('forms.clash_mine'), cancelLabel: t('forms.clash_other') }).then(settle)
  }, [saved])   // eslint-disable-line react-hooks/exhaustive-deps
  if (err?.why === 'owner') return <Locked wrong />
  if (err && !form) return <EmptyState icon="offline" title={t(err.why === 'gone' ? 'forms.no_form' : 'forms.shut_off')} action={<Button onClick={err.why === 'gone' ? () => go(ROUTES.forms) : load}>{t(err.why === 'gone' ? 'forms.all' : 'forms.retry')}</Button>}>{t(err.why === 'gone' ? 'forms.no_form_line' : 'forms.shut_off_line')}</EmptyState>
  if (!form) return <div className="fb"><SkeletonRows count={6} /></div>
  return <FormLang.Provider value={form.lang}><Open pw={pw} form={form} saved={saved} change={change} /></FormLang.Provider>
}

function Open({ pw, form, saved, change }: { pw: string; form: Form; saved: string; change: (fn: (f: Form) => Form) => void }) {
  const { t } = useTranslation(), name = useName(), desktop = useDesktop(), go = useNavigate(), { toast } = useDialogs()
  const [mode, setMode] = useState<Mode>('edit'), [style, setStyle] = useState<Style>(style0), [sel, setSel] = useState<string | undefined>(() => !form.title && form.items.length === 1 ? form.items[0].id : undefined)
  const [asking, setAsking] = useState<{ at?: number; of?: string }>(), [sheet, setSheet] = useState<'' | 'link' | 'look' | 'item'>('')
  const [gone, setGone] = useState<{ x: Item; at: number }>()
  const ft = useMemo(() => i18n.getFixedT(form.lang), [form.lang])
  const items = form.items, chosen = items.find(x => x.id === sel)
  const turn = (m: Mode) => { setMode(m); document.querySelector('.app-main')?.scrollTo(0, 0) }
  const list = useCallback((fn: (l: Item[]) => Item[]) => change(f => ({ ...f, items: fn(f.items) })), [change])
  const pick = (x?: string) => { setSel(x); if (x && style === 'desk' && !desktop) setSheet('item') }
  const show = (x: string) => requestAnimationFrame(() => requestAnimationFrame(() => document.querySelector(`[data-item="${x}"]`)?.scrollIntoView({ block: 'nearest', inline: 'nearest' })))
  useEffect(() => { if (!gone) return; const h = setTimeout(() => setGone(undefined), 8000); return () => clearTimeout(h) }, [gone])

  const desk: Desk = {
    form, sel, pick, ask: setAsking,
    set: (x, c) => list(l => l.map(i => i.id === x ? { ...i, ...c } : i)),
    setForm: c => change(f => ({ ...f, ...c })),
    add: (k, at) => { const x = make(k, ft), i = at ?? (chosen ? items.indexOf(chosen) + 1 : items.length); list(l => [...l.slice(0, i), x, ...l.slice(i)]); setAsking(undefined); pick(x.id); show(x.id) },
    moveTo: (x, to) => { list(l => move(l, x, to)); show(x) },
    dup: x => { const y = { ...structuredClone(items.find(i => i.id === x)!), id: newId() }; list(l => l.flatMap(i => i.id === x ? [i, y] : [i])); setSel(y.id); show(y.id) },
    drop: x => { const at = items.findIndex(i => i.id === x); setGone({ x: items[at], at }); list(l => l.filter(i => i.id !== x)); setSel(style === 'steps' ? items[at + 1]?.id ?? items[at - 1]?.id : undefined); setSheet('') },
    image: async (x, f) => { try { const { id } = await addImage(pw, form.id, f); list(l => l.map(i => i.id === x ? { ...i, image: id } : i)) } catch (e) { toast(t((e as { why?: string }).why === 'kind' ? 'forms.image_kind' : (e as { why?: string }).why === 'big' ? 'forms.file_big' : 'forms.file_fail')) } },
  }
  const onKind = (k: Kind) => { if (asking?.of) { const of = asking.of; list(l => l.map(i => i.id === of ? retype(i, k, ft) : i)); setAsking(undefined) } else desk.add(k, asking?.at) }
  const bar = (
    <div className="b-top">
      <div className="b-name">
        <IconButton icon="chevron-left" label={t('forms.all')} onClick={() => go(ROUTES.forms)} />
        <input className="b-title ui-h2" value={form.title} maxLength={200} aria-label={t('forms.f_name')} placeholder={t('forms.untitled')} onChange={e => desk.setForm({ title: e.target.value })} />
        <span className="b-saved" role="status" data-s={saved}><Icon name={saved === 'saved' ? 'check' : saved === 'saving' ? 'history' : 'offline'} /><span>{t(`forms.s_${saved}`)}</span></span>
      </div>
      <Segmented<Mode> className="b-seg" label={t('forms.mode')} value={mode} onChange={turn} options={[{ value: 'edit', label: t('forms.m_edit'), icon: 'edit' }, { value: 'view', label: t('forms.m_view'), icon: 'eye' }, { value: 'print', label: t('forms.m_print'), icon: 'print' }, { value: 'answers', label: t('forms.m_answers'), icon: 'stats' }]} />
      <div className="b-act">
        <button type="button" className="b-look" aria-haspopup="dialog" aria-label={t('forms.look_now', { look: themeName(form.look as Theme) })} onClick={() => setSheet('look')}><img src={lookShot(form.look)} alt="" /><span>{themeName(form.look as Theme)}</span></button>
        <Button variant="solid" icon="link" onClick={() => setSheet('link')}>{t('forms.link')}</Button>
      </div>
    </div>
  )
  return (
    <DeskContext.Provider value={desk}>
      <div className="fb" data-mode={mode} data-style={style}>
        {bar}
        {mode === 'edit' && <>
          <Segmented<Style> className="b-sub" label={t('forms.style')} value={style} onChange={s => { setStyle(s); try { localStorage.setItem(STYLE, s) } catch { /* private mode */ } if (sel) show(sel) }} options={[{ value: 'paper', label: t('forms.e_paper') }, { value: 'desk', label: t('forms.e_desk') }, { value: 'steps', label: t('forms.e_steps') }]} />
          {style === 'paper' ? <EditPaper /> : style === 'desk' ? <EditDesk /> : <EditSteps />}
        </>}
        {mode === 'view' && <Try form={form} onWay={way => desk.setForm({ way })} />}
        {mode === 'print' && <Print pw={pw} form={form} />}
        {mode === 'answers' && <Answers pw={pw} form={form} onLink={() => setSheet('link')} />}
      </div>
      {gone && <div className="b-undo" role="status"><span>{t('forms.deleted', { name: name(gone.x) })}</span><Button variant="ghost" onClick={() => { const { x, at } = gone; list(l => [...l.slice(0, at), x, ...l.slice(at)]); setGone(undefined); setSel(x.id); show(x.id) }}>{t('forms.undo')}</Button></div>}
      <Sheet open={!!asking} onClose={() => setAsking(undefined)} label={t(asking?.of ? 'forms.change' : 'forms.add_to')} header={<h2>{t(asking?.of ? 'forms.change' : 'forms.add_to')}</h2>} cancelLabel={t('ui.close')} className="k-sheet"><Kinds onPick={onKind} /></Sheet>
      <Sheet open={sheet === 'item' && !!chosen && !asking} onClose={() => setSheet('')} label={t('forms.settings')} cancelLabel={t('forms.done')} className="e-sheet">{chosen && <Settings key={chosen.id} x={chosen} />}</Sheet>
      <Sheet open={sheet === 'look'} onClose={() => setSheet('')} label={t('forms.look')} header={<h2>{t('forms.look')}</h2>} cancelLabel={t('ui.close')} className="theme-sheet"><Suspense fallback={<SkeletonRows count={6} />}><ThemeGallery choose={async look => { const ok = await wearLook(look); if (ok) desk.setForm({ look }); return ok }} /></Suspense></Sheet>
      <Sheet open={sheet === 'link'} onClose={() => setSheet('')} label={t('forms.link_title')} header={<h2>{t('forms.link_title')}</h2>} cancelLabel={t('ui.close')} className="l-sheet"><LinkBox form={form} set={desk.setForm} /></Sheet>
    </DeskContext.Provider>
  )
}

function LinkBox({ form, set }: { form: Form; set: Desk['setForm'] }) {
  const { t } = useTranslation(), url = linkOf(form.code), [did, setDid] = useState(false)
  const copy = async () => { try { await navigator.clipboard.writeText(url) } catch { const e = document.querySelector<HTMLInputElement>('.l-url'); e?.select(); document.execCommand('copy') } setDid(true); setTimeout(() => setDid(false), 2500) }
  const today = new Date().toLocaleDateString('sv')
  return (
    <div className="l-box">
      <div className="l-line"><input className="f-in l-url" readOnly value={url} aria-label={t('forms.link_title')} onFocus={e => e.target.select()} /><Button variant="solid" icon={did ? 'check' : 'copy'} onClick={copy}>{t(did ? 'forms.copied' : 'forms.copy')}</Button></div>
      <Switch on={form.open} onChange={open => set({ open })}>{t(form.open ? 'forms.is_open' : 'forms.is_closed')}</Switch>
      <Labelled label={t('forms.until')}><input className="f-in" type="date" min={today} value={form.until ?? ''} onChange={e => set({ until: e.target.value || undefined })} /></Labelled>
      <div className="e-l"><span>{t('forms.lang')}</span><Segmented<'vi' | 'en'> label={t('forms.lang')} value={form.lang} onChange={lang => set({ lang })} options={[{ value: 'vi', label: t('settings.lang_vi') }, { value: 'en', label: t('settings.lang_en') }]} /></div>
      <p className="e-note">{t('forms.link_note')}</p>
    </div>
  )
}

/** Xem thử: the very page visitors get, only nothing is sent. */
function Try({ form, onWay }: { form: Form; onWay: (w: Way) => void }) {
  const { t } = useTranslation(), [vals, setVals] = useState<Vals>({}), [done, setDone] = useState(false)
  return <>
    <div className="b-row"><span>{t('forms.way')}</span><Segmented<Way> className="b-sub" label={t('forms.way')} value={form.way} onChange={w => { setDone(false); onWay(w) }} options={[{ value: 'paper', label: t('forms.w_paper') }, { value: 'parts', label: t('forms.w_parts') }, { value: 'steps', label: t('forms.w_steps') }]} /></div>
    {done ? <Thanks><Button onClick={() => { setDone(false); setVals({}) }}>{t('forms.try_again')}</Button></Thanks>
      : <AnswerForm key={form.way} form={form} way={form.way} vals={vals} onVals={setVals} upload={async f => ({ id: newId(), name: f.name, size: f.size })} send={async () => { setDone(true); return null }} foot={<p className="e-note v-foot">{t('forms.try_note')}</p>} />}
  </>
}

function Print({ pw, form }: { pw: string; form: Form }) {
  const { t } = useTranslation(), [mode, setMode] = useState<'ink' | 'color'>(), [busy, setBusy] = useState(false), { toast } = useDialogs()
  // a dark look starts saving ink, a light one in colour (FR-013); measured once the look is on
  useEffect(() => { const h = setTimeout(() => setMode(darkLook() ? 'ink' : 'color'), 60); return () => clearTimeout(h) }, [form.look])
  const get = async () => { setBusy(true); try { saveAs(await ownFile(pw, form.id, `pdf?mode=${mode}`), `${form.title || 'form'}.pdf`) } catch (e) { toast(t((e as { why?: string }).why === 'busy' ? 'forms.pdf_wait' : 'forms.pdf_fail')) } finally { setBusy(false) } }
  return <>
    <div className="b-row"><Segmented<'ink' | 'color'> className="b-sub" label={t('forms.print_way')} value={mode ?? 'ink'} onChange={setMode} options={[{ value: 'ink', label: t('forms.p_ink') }, { value: 'color', label: t('forms.p_color') }]} /><Button variant="solid" icon="download" disabled={busy || !form.items.length} onClick={get}>{t(busy ? 'forms.pdf_busy' : 'forms.pdf')}</Button></div>
    {mode && <Paper form={form} mode={mode} />}
  </>
}
