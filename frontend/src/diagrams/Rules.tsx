import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import ReactMarkdown from 'react-markdown'
import { useDialogs } from '../DialogContext'
import { FormsError, ask, json, send } from '../forms/api'
import { useOwnerGate } from '../music/ownerGate'
import { Button } from '../ui'
import { MODEL } from './model'
import { judge, type Sheet } from './rules'

type Kept = { text: string; at: string }
const PATH = '/texts/diagram-rules', query = { queryKey: ['text', 'diagram-rules'], queryFn: () => ask(PATH).then(json<Kept>), staleTime: 60_000, retry: false }
/** What is being written: it is still there when the owner looks at a picture in between. */
let draft: string | null = null

/** What each picture must keep, as one markdown text. The words of rules.ts, until the owner writes them anew here: one text for both languages, kept by the forms service (forms/texts.go).
 *  The machine goes on checking what rules.ts says (diagrams.check.ts); other words here change no check. */
export function Rules({ sheets }: { sheets: Sheet[] }) {
  const { t, i18n } = useTranslation(), d = (k: string) => t(`dia.${k}`), qc = useQueryClient(), { toast, confirm } = useDialogs(), { withOwner, sheet } = useOwnerGate()
  const { data, isPending, isError } = useQuery(query), [words, setWords] = useState(draft), [busy, setBusy] = useState(false)
  const rules = judge(MODEL, k => i18n.exists(`dia.${k}`)), list = (s: Sheet, from: boolean) => rules.filter(r => r.sheet === s && !!r.from === from).map(r => `- ${d(`r_${s}_${r.id}`)}`)
  const first = sheets.map(s => { const own = list(s, false), tied = list(s, true); return [`## ${d(s)}`, own.join('\n'), ...(tied.length ? [`### ${d('from_block')}`, tied.join('\n')] : [])].join('\n\n') }).join('\n\n')
  const text = data?.text || first, write = (w: string | null) => { draft = w; setWords(w) }

  const keep = async (next: string) => {
    if (busy) return
    setBusy(true)
    try {
      const kept = await withOwner(pw => ask(PATH, send('PUT', { text: next.trim() === first.trim() ? '' : next, at: data?.at ?? '' }), pw).then(json<Kept>))
      if (kept) { qc.setQueryData(query.queryKey, kept); write(null) }
    } catch (e) {
      const newer = e instanceof FormsError && e.why === 'rev'
      if (newer) qc.invalidateQueries({ queryKey: query.queryKey })
      toast(d(newer ? 'edit_newer' : 'edit_failed'))
    }
    setBusy(false)
  }
  // the owner first: whoever cannot keep a change is not shown a field for it
  const edit = async () => { if (await withOwner(async () => true)) write(text) }
  const back = async () => { if (await confirm({ title: d('edit_back'), message: d('edit_back_line'), confirmLabel: d('edit_back') })) keep('') }
  const leave = async () => { if (words === text || await confirm({ title: d('edit_drop'), message: d('edit_drop_line'), confirmLabel: d('edit_drop'), danger: true })) write(null) }

  if (isPending) return null
  const page = (md: string) => <div className="dg-rules"><ReactMarkdown components={{ h1: 'h3', h2: 'h3', h3: 'h4' }}>{md}</ReactMarkdown></div>
  return (
    <>
      {words === null
        ? <>{page(text)}{!isError && <div className="dg-act"><Button icon="edit" onClick={edit}>{d('edit')}</Button>{data?.text && <Button variant="ghost" onClick={back}>{d('edit_back')}</Button>}</div>}</>
        : <form className="dg-edit" onSubmit={e => { e.preventDefault(); keep(words) }}>
            <div className="dg-act"><Button variant="solid" type="submit" disabled={busy || !words.trim()}>{d('edit_keep')}</Button><Button variant="ghost" onClick={leave}>{t('dialog.cancel')}</Button></div>
            <textarea aria-label={d('rules')} aria-describedby="dg-how" value={words} spellCheck={false} autoFocus onChange={e => write(e.target.value)} />
            {page(words)}
            <p id="dg-how">{d('edit_how')}</p>
          </form>}
      {sheet}
    </>
  )
}
