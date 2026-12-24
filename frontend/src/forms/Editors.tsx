import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { Button, Icon } from '../ui'
import { useDesktop } from '../shell/useDesktop'
import { PaperSheet } from './AnswerForm'
import { Block, Grow } from './Field'
import { Acts, Extras, Help, KindButton, Kinds, Need, Title, dragItem, kindIcon, useDesk, useName, useSpot } from './Pieces'
import type { Item } from './model'

const STILL = { inert: '' }   // React 18 does not know the attribute yet
const NOTHING = { vals: {}, put: () => {}, upload: () => Promise.reject(new Error('preview')) }
/** A question as visitors see it, not to be filled in here: the button on top of it opens it for editing. */
function Shown({ x }: { x: Item }) {
  const { t } = useTranslation(), d = useDesk(), name = useName()
  return <>
    <div className="s-shown" {...STILL}>{x.type === 'break' ? <p className="f-break"><span>{t('forms.break_here')}</span></p> : <Block item={x.type === 'text' && !x.title ? { ...x, title: t('forms.k_text') } : x} code={d.form.code} {...NOTHING} />}</div>
    <button type="button" className="s-open" aria-label={t('forms.edit_it', { name: name(x) })} onClick={() => d.pick(x.id)} />
  </>
}
function Head({ level = 'ui-h1' }: { level?: string }) {
  const { t } = useTranslation(), d = useDesk()
  return (
    <header className="f-head">
      <h1 className={level}>{d.form.title || t('forms.untitled')}</h1>
      <Grow className="f-in s-desc" rows={1} value={d.form.desc} aria-label={t('forms.f_desc')} placeholder={t('forms.ph_desc')} onChange={e => d.setForm({ desc: e.target.value })} />
    </header>
  )
}
const Grip = ({ x }: { x: Item }) => { const { t } = useTranslation(); return <span className="e-grip" title={t('forms.drag')} {...dragItem(x.id)}><Icon name="grip" /></span> }

/** Tờ giấy: the sheet itself is the editor. Press a question and it opens in its place. */
export function EditPaper() {
  const { t } = useTranslation(), d = useDesk(), spot = useSpot(), items = d.form.items
  const plus = (i: number) => <button key={`+${i}`} type="button" className="s-plus" aria-label={t('forms.add_here')} title={t('forms.add_here')} onClick={() => d.ask({ at: i })}><span><Icon name="plus" /></span></button>
  return (
    <PaperSheet>
      <Head />
      {items.flatMap((x, i) => [plus(i), x.id === d.sel ? (
        <div key={x.id} className="s-item on" data-item={x.id} {...spot(i)}>
          <div className="s-head"><div><Grip x={x} /><KindButton x={x} /></div><Acts x={x} /></div>
          <Title x={x} focus /><Help x={x} /><Extras x={x} />
          <div className="s-foot"><Need x={x} /><Button variant="ghost" onClick={() => d.pick(undefined)}>{t('forms.done')}</Button></div>
        </div>
      ) : <div key={x.id} className="s-item" data-item={x.id} {...spot(i)}><Shown x={x} /></div>])}
      <div className="s-last"><Button icon="plus" onClick={() => d.ask({ at: items.length })}>{t('forms.add')}</Button></div>
    </PaperSheet>
  )
}

/** The settings of one question, all in one column: beside the list on a computer, in a sheet on a phone. */
export const Settings = ({ x }: { x: Item }) => <div className="w-set"><KindButton x={x} /><Title x={x} focus /><Help x={x} /><Extras x={x} /><Need x={x} /><Acts x={x} /></div>

/** Bàn làm việc: kinds to drag in on the left, the form in the middle, the chosen question on the right. */
export function EditDesk() {
  const { t } = useTranslation(), d = useDesk(), spot = useSpot(), desktop = useDesktop(), x = d.form.items.find(y => y.id === d.sel)
  return (
    <div className="w-desk">
      {desktop && <aside className="w-pane" aria-label={t('forms.kinds')}><h2>{t('forms.kinds_how')}</h2><Kinds drag onPick={k => d.add(k)} /></aside>}
      <div className="w-list">
        <div className="w-head"><Head level="ui-h2" /></div>
        {d.form.items.map((y, i) => <div key={y.id} className={y.id === d.sel ? 'w-row on' : 'w-row'} data-item={y.id} {...spot(i)}><Grip x={y} /><div className="w-body"><Shown x={y} /></div></div>)}
        {!desktop && <Button variant="solid" icon="plus" className="w-add" onClick={() => d.ask({})}>{t('forms.add')}</Button>}
        {desktop && !d.form.items.length && <p className="e-note w-none">{t('forms.empty_desk')}</p>}
      </div>
      {desktop && <aside className="w-pane" aria-label={t('forms.settings')}>{x ? <Settings key={x.id} x={x} /> : <p className="e-note">{t('forms.pick_one')}</p>}</aside>}
    </div>
  )
}

/** Từng câu: a strip of small pages and one question on the stage, as when making slides. */
export function EditSteps() {
  const { t } = useTranslation(), d = useDesk(), spot = useSpot(true), name = useName(), items = d.form.items
  const x = items.find(y => y.id === d.sel) ?? items[0], strip = useRef<HTMLDivElement>(null)
  useEffect(() => { strip.current?.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' }) }, [x?.id])
  return (
    <div className="c-room">
      <div className="c-strip" ref={strip}>
        {items.map((y, i) => (
          <button key={y.id} type="button" className="c-th" data-item={y.id} aria-current={y === x ? 'true' : undefined} onClick={() => d.pick(y.id)} {...dragItem(y.id)} {...spot(i)}>
            <b>{i + 1}</b><span><strong>{name(y)}</strong><small><Icon name={kindIcon(y.type)} />{t(`forms.k_${y.type}`)}</small></span>
          </button>
        ))}
        <Button icon="plus" onClick={() => d.ask({ at: items.length })}>{t('forms.add_short')}</Button>
      </div>
      {x ? (
        <div className="c-side">
          <PaperSheet className="c-stage"><p className="c-n">{t('forms.step_of', { n: items.indexOf(x) + 1, all: items.length })}</p><div className="s-shown" {...STILL}>{x.type === 'break' ? <p className="f-break"><span>{t('forms.break_here')}</span></p> : <Block item={x} code={d.form.code} {...NOTHING} />}</div></PaperSheet>
          <div className="c-set" key={x.id}><div className="c-line"><div><KindButton x={x} /><Need x={x} /></div><Acts x={x} /></div><div className="e-two"><Title x={x} focus /><Help x={x} /></div><Extras x={x} /></div>
        </div>
      ) : <PaperSheet className="f-done"><p>{t('forms.empty_steps')}</p><Button variant="solid" icon="plus" onClick={() => d.ask({ at: 0 })}>{t('forms.add')}</Button></PaperSheet>}
    </div>
  )
}
