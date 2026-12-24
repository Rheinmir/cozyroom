import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Icon } from '../ui'
import { imageUrl } from './api'
import { useFT } from './lang'
import { GRID, pieces, type Answer, type FileRef, type Item, type OpenForm } from './model'
import { cell, words } from './sum'
import './forms.css'
import './paper-sheet.css'

type Part = { key: string; node: ReactNode; /** stays with what follows it */ holds?: boolean; /** what follows starts a new sheet */ cut?: boolean }
export type PaperProps = {
  form: OpenForm; mode: 'ink' | 'color'; answer?: Answer
  /** Where the picture of a signature is fetched. */
  file?: (id: string) => string
  /** Called with the number of sheets when every font and picture is in and the sheets are laid out. */
  onReady?: (sheets: number) => void
}

/** What stands on the paper for one question: room to write by hand, or the answer when there is one. */
function print(x: Item, a: Answer | undefined, t: ReturnType<typeof useFT>, lang: string, code: string, file?: PaperProps['file']): Part[] {
  const lines = (n: number, cls = '') => <div className={`p-lines ${cls}`}>{Array.from({ length: n }, (_, i) => <i key={i} />)}</div>
  const v = a?.vals[x.id], other = a?.vals[`${x.id}.other`] as string | undefined
  const mark = (o: string, on: boolean, sq?: boolean, tail?: ReactNode) => <span key={o} className="p-opt"><i className={sq ? 'sq' : undefined} data-on={on ? '' : undefined} />{o}{tail}</span>
  if (x.type === 'break') return [{ key: x.id, node: null, cut: true }]
  if (x.type === 'section') return [{ key: x.id, holds: true, node: <div className="p-sec"><h2 className="ui-h2">{x.title || t('forms.k_section')}</h2>{x.help && <p>{x.help}</p>}</div> }]
  if (x.type === 'text') return pieces(x.title).map((s, i) => ({ key: `${x.id}${i}`, node: <p className="p-text">{s}</p> }))
  if (x.type === 'image') return x.image ? [{ key: x.id, node: <figure className="p-pic"><img src={imageUrl(code, x.image)} alt={x.alt ?? ''} />{x.title && <figcaption>{x.title}</figcaption>}</figure> }] : []
  const head = <><h3>{x.title || t('forms.no_title')}{x.need && !a ? ' *' : ''}</h3>{x.help && !a && <p className="p-help">{x.help}</p>}</>
  const none = a && !words(x, a.vals, t, lang).length
  const body = (): ReactNode => {
    switch (x.type) {
      case 'one': case 'many': { const l = (v as string[]) ?? [], sq = x.type === 'many'; return <div className="p-opts">{[...new Set(x.opts)].map(o => mark(o, l.includes(o), sq))}{x.other && mark(t('forms.other'), !!other, sq, other ? <b className="p-in">{other}</b> : <u />)}</div> }
      case 'drop': return <div className="p-opts">{[...new Set(x.opts)].map(o => mark(o, v === o))}</div>
      case 'yesno': return <div className="p-opts">{(['yes', 'no'] as const).map(o => mark(t(`forms.${o}`), v === o))}</div>
      case 'scale': return <div className="p-opts p-scale">{x.lo && <span>{x.lo}</span>}{Array.from({ length: x.max || 5 }, (_, i) => <b key={i} data-on={v === i + 1 ? '' : undefined}>{i + 1}</b>)}{x.hi && <span>{x.hi}</span>}</div>
      case 'stars': return <div className="p-opts p-stars">{[1, 2, 3, 4, 5].map(i => <span key={i} data-on={(v as number) >= i ? '' : undefined}><Icon name="t-stars" /></span>)}</div>
      case 'table': {
        const rows = a ? (v as string[][]) ?? [] : Array.from({ length: Math.max(3, x.max || 3) }, () => [] as string[])
        return <table className="p-grid p-grid--in"><thead><tr>{x.cols!.map((c, j) => <th key={j}>{c}</th>)}</tr></thead><tbody>{rows.map((r, i) => <tr key={i}>{x.cols!.map((_, j) => <td key={j} data-num={x.kinds?.[j] === 'number' ? '' : undefined}>{cell(x, j, r[j], lang)}</td>)}</tr>)}</tbody></table>
      }
    }
    if (GRID.has(x.type)) return <table className="p-grid"><thead><tr><td />{x.cols!.map((c, j) => <th key={j}>{c}</th>)}</tr></thead><tbody>{x.rows!.map((r, i) => <tr key={i}><th>{r}</th>{x.cols!.map((c, j) => { const g = (v as (string | string[])[])?.[i]; return <td key={j}><i className={x.type === 'gridn' ? 'sq' : undefined} data-on={(Array.isArray(g) ? g.includes(c) : g === c) ? '' : undefined} /></td> })}</tr>)}</tbody></table>
    if (a) {
      const refs = (Array.isArray(v) ? v : []) as FileRef[]
      if (x.type === 'sign' && refs[0]) return <div className="p-sign">{file && <img src={file(refs[0].id)} alt="" />}</div>
      if (x.type === 'file' && refs.length) return refs.map(f => <p key={f.id} className="p-in">{f.name}</p>)
      return none ? <p className="p-help">{t('forms.no_answer')}</p> : words(x, a.vals, t, lang).map((s, i) => <p key={i} className="p-in">{s}</p>)
    }
    switch (x.type) {
      case 'number': return lines(1, 'p-half')
      case 'long': return lines(4)
      case 'date': return <p className="p-date">{t('forms.p_day')} <u /> {t('forms.p_month')} <u /> {t('forms.p_year')} <u className="w" /></p>
      case 'time': return <p className="p-date"><u /> {t('forms.p_hour')} <u /> {t('forms.p_minute')}</p>
      case 'datetime': return <p className="p-date"><u /> {t('forms.p_hour')} <u /> {t('forms.p_minute')}, {t('forms.p_day').toLowerCase()} <u /> {t('forms.p_month')} <u /> {t('forms.p_year')} <u className="w" /></p>
      case 'file': return <p className="p-help">{t('forms.p_file')}</p>
      case 'sign': return <div className="p-sign" />
    }
    return lines(1)
  }
  if (a && x.type === 'long' && !none) {   // a long answer may run over the edge of a sheet, between two sentences
    const [first, ...rest] = pieces(String(v))
    return [{ key: x.id, node: <div className="p-q" data-more={rest.length ? '' : undefined}>{head}<p className="p-in">{first}</p></div> }, ...rest.map((s, i) => ({ key: `${x.id}${i}`, node: <p className="p-in p-more" data-more={i < rest.length - 1 ? '' : undefined}>{s}</p> }))]
  }
  return [{ key: x.id, node: <div className="p-q">{head}{body()}</div> }]
}

/** Real A4 sheets in the frame of the form's look; a question is never cut in two (FR-012). Used on the screen and by the service that makes the PDF. */
export function Paper({ form, mode, answer, file, onReady }: PaperProps) {
  const t = useFT(), box = useRef<HTMLDivElement>(null)
  const list = useMemo(() => form.items.flatMap(x => print(x, answer, t, form.lang, form.code, file)), [form, answer, t, file])
  const [sheets, setSheets] = useState<{ of: Part[]; at: number[][]; fit: Record<number, number> }>()
  const [z, setZ] = useState(1), ready = useRef(onReady); ready.current = onReady

  useEffect(() => {
    let here = true
    const run = async () => {
      const wait = () => new Promise(r => requestAnimationFrame(r))
      await wait(); await document.fonts.ready
      await Promise.all([...box.current!.querySelectorAll('img')].map(i => i.decode().catch(() => {})))
      if (!here || !box.current) return
      const bodies = [...box.current.querySelectorAll<HTMLElement>('.p-measure .p-body')], room = bodies.map(b => b.clientHeight), tall = [...bodies[0].children].map(e => e.getBoundingClientRect().height / (e.closest<HTMLElement>('.p-measure')!.getBoundingClientRect().width / 794))
      const at: number[][] = [[]], fit: Record<number, number> = {}
      let left = room[0]
      const turn = () => { at.push([]); left = room[1] }
      list.forEach((p, i) => {
        if (p.cut) { if (at[at.length - 1].length) turn(); return }
        let h = tall[i]
        if (h > room[1]) { fit[i] = Math.max(.4, room[1] / h * .985); h *= fit[i] }   // one question taller than a sheet is made smaller rather than cut
        if (h > left + .5 && at[at.length - 1].length) {
          const now = at[at.length - 1], prev = now[now.length - 1], carry = list[prev]?.holds && now.length > 1 ? now.pop() : undefined
          turn(); if (carry != null) { at[at.length - 1].push(carry); left -= tall[carry] }
        }
        at[at.length - 1].push(i); left -= h
      })
      if (at.length > 1 && !at[at.length - 1].length) at.pop()
      setSheets({ of: list, at, fit })
      await wait(); await wait()
      await Promise.all([...(box.current?.querySelectorAll('img') ?? [])].map(i => i.decode().catch(() => {})))
      if (here) ready.current?.(at.length)
    }
    run()
    return () => { here = false }
  }, [list, mode])
  useLayoutEffect(() => { const e = box.current!, o = new ResizeObserver(() => setZ(Math.min(1, e.clientWidth / 794))); o.observe(e); return () => o.disconnect() }, [])

  const sheet = (body: ReactNode, first: boolean, foot: string) => (
    <div className="dlg p-sheet"><b className="crest hub-crest" aria-hidden="true" />
      {first && <header><h1 className="ui-h1">{form.title || t('forms.untitled')}</h1>{form.desc && <p>{form.desc}</p>}{answer && <p className="p-help">{t('forms.sent_at', { at: new Date(answer.at).toLocaleString(form.lang === 'en' ? 'en-GB' : 'vi', { dateStyle: 'full', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' }) })}</p>}</header>}
      <div className="p-body">{body}</div><footer>{foot}</footer>
    </div>
  )
  const shown = sheets?.of === list ? sheets : undefined
  return (
    <div className="p-pages" ref={box} data-ink={mode === 'ink' ? '' : undefined} style={{ ['--z' as string]: z }}>
      <div className="p-measures" aria-hidden="true">
        <div className="p-measure">{sheet(list.map(p => <div key={p.key} className="p-part">{p.node}</div>), true, '1')}</div>
        <div className="p-measure">{sheet(null, false, '1')}</div>
      </div>
      {shown?.at.map((l, i) => <section key={i} className="p-page" aria-label={t('forms.sheet_of', { n: i + 1, all: shown.at.length })}>{sheet(l.map(k => <div key={list[k].key} className="p-part" style={shown.fit[k] ? { zoom: shown.fit[k] } : undefined}>{list[k].node}</div>), i === 0, t('forms.sheet_of', { n: i + 1, all: shown.at.length }))}</section>)}
    </div>
  )
}
