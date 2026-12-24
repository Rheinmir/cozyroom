import { useState, type ReactNode } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { useDialogs } from '../DialogContext'
import { Button, EmptyState, IconButton, Segmented, SkeletonRows } from '../ui'
import { dropAnswer, loadAnswers, ownFile, saveAs } from './api'
import { size } from './Field'
import { darkLook } from './look'
import { asks, type Answer, type FileRef, type Form, type Item } from './model'
import { answered, bars, cell, cells, numbers, words } from './sum'
import './answers.css'

const REST = 5
const useWhen = () => { const { i18n } = useTranslation(); return (at: string) => new Date(at).toLocaleString(i18n.language === 'en' ? 'en-GB' : 'vi', { day: 'numeric', month: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' }) }

/** Câu trả lời: every question summed up, or one person after another; a spreadsheet of all of it. */
export function Answers({ pw, form, onLink }: { pw: string; form: Form; onLink: () => void }) {
  const { t } = useTranslation(), qc = useQueryClient(), { confirm, toast } = useDialogs(), key = ['forms', form.id, 'answers']
  const { data: all, error, refetch } = useQuery({ queryKey: key, queryFn: () => loadAnswers(pw, form.id), retry: false, refetchOnMount: 'always', refetchInterval: 30_000 })
  const [by, setBy] = useState<'sum' | 'one'>('sum'), [at, setAt] = useState(0), [busy, setBusy] = useState('')
  if (error) return <EmptyState icon="offline" title={t('forms.shut_off')} action={<Button onClick={() => refetch()}>{t('forms.retry')}</Button>}>{t('forms.shut_off_line')}</EmptyState>
  if (!all) return <SkeletonRows count={5} />
  if (!all.length) return <EmptyState icon="stats" title={t('forms.no_answers')} action={<Button variant="solid" icon="link" onClick={onLink}>{t('forms.link')}</Button>}>{t('forms.no_answers_line')}</EmptyState>
  const get = async (path: string, name: string) => { setBusy(path); try { saveAs(await ownFile(pw, form.id, path), name) } catch { toast(t(path.startsWith('pdf') ? 'forms.pdf_fail' : 'forms.file_get_fail')) } finally { setBusy('') } }
  const i = Math.min(at, all.length - 1), a = all[i]
  const drop = async () => {
    if (!await confirm({ title: t('forms.drop_answer'), message: t('forms.drop_answer_line'), confirmLabel: t('forms.del'), danger: true })) return
    try { await dropAnswer(pw, form.id, a.id); qc.setQueryData<Answer[]>(key, l => l?.filter(x => x.id !== a.id)); qc.invalidateQueries({ queryKey: ['forms'], exact: true }) } catch { toast(t('forms.shut_off')) }
  }
  return (
    <div className="r-page">
      <div className="b-row"><Segmented<'sum' | 'one'> className="b-sub" label={t('forms.m_answers')} value={by} onChange={setBy} options={[{ value: 'sum', label: t('forms.by_question') }, { value: 'one', label: t('forms.by_person') }]} /><Button variant="solid" icon="download" disabled={busy === 'csv'} onClick={() => get('csv', `${form.title || 'form'}.csv`)}>{t('forms.csv')}</Button></div>
      {by === 'sum' ? <>
        <p className="r-all">{t('forms.answers_n', { count: all.length })}</p>
        <div className="r-list">{asks(form.items).map(x => <Summed key={x.id} x={x} all={all} get={get} lang={form.lang} />)}</div>
      </> : (
        <article className="r-card r-one">
          <header><IconButton icon="chevron-left" label={t('forms.newer')} disabled={!i} onClick={() => setAt(i - 1)} /><p><b>{t('forms.answer_of', { n: all.length - i, all: all.length })}</b><small><When at={a.at} /></small></p><IconButton icon="chevron-right" label={t('forms.older')} disabled={i === all.length - 1} onClick={() => setAt(i + 1)} /></header>
          <dl>{asks(form.items).map(x => <div key={x.id}><dt>{x.title || t('forms.no_title')}</dt><dd><Said x={x} a={a} lang={form.lang} get={get} /></dd></div>)}</dl>
          <footer><Button icon="print" disabled={busy.startsWith('pdf')} onClick={() => get(`pdf?mode=${darkLook() ? 'ink' : 'color'}&answer=${a.id}`, `${form.title || 'form'}.pdf`)}>{t(busy.startsWith('pdf') ? 'forms.pdf_busy' : 'forms.pdf')}</Button><Button variant="ghost" icon="trash" onClick={drop}>{t('forms.del')}</Button></footer>
        </article>
      )}
    </div>
  )
}
const When = ({ at }: { at: string }) => <time dateTime={at}>{useWhen()(at)}</time>
type Get = (path: string, name: string) => void

function Said({ x, a, lang, get }: { x: Item; a: Answer; lang: string; get: Get }) {
  const { t } = useTranslation(), v = a.vals[x.id]
  if (x.type === 'file' || x.type === 'sign') {
    const l = (v as FileRef[]) ?? []
    return l.length ? <>{l.map(f => <Button key={f.id} variant="ghost" icon="download" className="r-file" onClick={() => get(`files/${f.id}`, f.name)}>{f.name} · {size(f.size)}</Button>)}</> : <span className="r-no">{t('forms.no_answer')}</span>
  }
  if (x.type === 'table' && v) return <div className="r-scroll"><table className="r-table"><thead><tr>{x.cols!.map((c, i) => <th key={i}>{c}</th>)}</tr></thead><tbody>{(v as string[][]).map((r, i) => <tr key={i}>{x.cols!.map((_, j) => <td key={j} data-num={x.kinds?.[j] === 'number' ? '' : undefined}>{cell(x, j, r[j], lang)}</td>)}</tr>)}</tbody></table></div>
  const w = words(x, a.vals, t, lang)
  return w.length ? <>{w.map((s, i) => x.type === 'link' ? <a key={i} href={s} target="_blank" rel="noopener noreferrer nofollow">{s}</a> : <p key={i}>{s}</p>)}</> : <span className="r-no">{t('forms.no_answer')}</span>
}

function Summed({ x, all, get, lang }: { x: Item; all: Answer[]; get: Get; lang: string }) {
  const { t, i18n } = useTranslation(), [more, setMore] = useState(false), got = answered(x, all)
  const num = new Intl.NumberFormat(i18n.language === 'en' ? 'en' : 'vi', { maximumFractionDigits: 1 })
  let body: ReactNode
  if (['one', 'many', 'drop', 'yesno', 'scale', 'stars'].includes(x.type)) {
    const l = bars(x, got), top = Math.max(1, ...l.map(b => b.n)), said = numbers(x, got)
    const label = (k: string) => k === '' ? t('forms.other') : x.type === 'yesno' ? t(`forms.${k}`) : x.type === 'stars' ? t('forms.star_n', { n: k }) : x.type === 'scale' ? [k, k === '1' && x.lo, k === String(x.max || 5) && x.hi].filter(Boolean).join(' · ') : k
    const others = got.map(a => a.vals[`${x.id}.other`]).filter(Boolean) as string[]
    body = <>
      {said && <p className="r-stat"><b>{num.format(said.mean)}</b> {t('forms.mean_of', { all: x.type === 'stars' ? 5 : x.max || 5 })}</p>}
      <ul className="r-bars">{l.map(b => <li key={b.key || '-'} title={t('forms.bar', { name: label(b.key), n: b.n, all: got.length })}><span>{label(b.key)}</span><i style={{ ['--w' as string]: `${b.n / top * 100}%` }} /><b>{b.n}<small>{got.length ? ` ${Math.round(b.n / got.length * 100)}%` : ''}</small></b></li>)}</ul>
      {others.length > 0 && <p className="r-others">{t('forms.other')}: {others.join('; ')}</p>}
    </>
  } else if (x.type === 'grid1' || x.type === 'gridn') {
    const c = cells(x, got), top = Math.max(1, ...c.flat())
    body = <div className="r-scroll"><table className="r-heat"><thead><tr><td />{x.cols!.map((s, i) => <th key={i}>{s}</th>)}</tr></thead><tbody>{x.rows!.map((r, i) => <tr key={i}><th>{r}</th>{c[i].map((n, j) => <td key={j} style={{ ['--v' as string]: `${Math.round(n / top * 24)}%` }} title={t('forms.bar', { name: `${r}: ${x.cols![j]}`, n, all: got.length })}>{n}</td>)}</tr>)}</tbody></table></div>
  } else {
    const s = x.type === 'number' ? numbers(x, got) : null, l = more ? got : got.slice(0, REST)
    body = <>
      {s && <p className="r-stat"><b>{num.format(s.sum)}</b> {t('forms.sum_line', { mean: num.format(s.mean), min: num.format(s.min), max: num.format(s.max) })}</p>}
      <ul className="r-said">{l.map(a => <li key={a.id}><Said x={x} a={a} lang={lang} get={get} /></li>)}</ul>
      {got.length > REST && <Button variant="ghost" onClick={() => setMore(!more)}>{more ? t('forms.less_of') : t('forms.more_of', { n: got.length - REST })}</Button>}
    </>
  }
  return <section className="r-card"><h3>{x.title || t('forms.no_title')}</h3><p className="r-n">{t('forms.of_people', { n: got.length, all: all.length })}</p>{got.length ? body : null}</section>
}
