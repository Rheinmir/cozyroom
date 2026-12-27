import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { Button, Chip } from '../ui'
import type { Ask } from './api'

export type Reply = { decision: 'allow' | 'deny'; input?: unknown; message?: string }

/** The agent stands still until this is answered: leave for one step, a question with choices, or a plan. */
export function Asking({ p, reply }: { p: Ask; reply: (r: Reply) => Promise<void> }) {
  const { t } = useTranslation(), [busy, setBusy] = useState(false), [said, setSaid] = useState<Record<number, string[]>>({})
  const answer = async (r: Reply) => { setBusy(true); await reply(r).finally(() => setBusy(false)) }
  const qs = p.input.questions ?? [], what = p.input.description, how = p.input.command ?? p.input.file_path ?? (p.kind === 'perm' ? JSON.stringify(p.input) : '')
  const press = (i: number, label: string, many?: boolean) => setSaid(o => { const l = o[i] ?? []; return { ...o, [i]: many ? l.includes(label) ? l.filter(x => x !== label) : [...l, label] : [label] } })
  return (
    <section className="ag-ask" aria-label={t(`agents.ask_${p.kind}`)} aria-live="polite">
      <h2>{t(`agents.ask_${p.kind}`)}</h2>
      {p.kind === 'question' ? <>
        {qs.map((q, i) => (
          <div key={i} className="ag-q" role="group" aria-label={q.question}><p>{q.question}</p>
            <div className="ag-chips">{(q.options ?? []).map(o => <Chip key={o.label} pressed={said[i]?.includes(o.label) ?? false} onClick={() => press(i, o.label, q.multiSelect)}>{o.label}</Chip>)}</div>
            {q.options?.filter(o => o.description && said[i]?.includes(o.label)).map(o => <p key={o.label} className="as-hint">{o.description}</p>)}
          </div>
        ))}
        <div className="ag-acts">
          <Button variant="ghost" disabled={busy} onClick={() => answer({ decision: 'deny', message: 'Người dùng bỏ qua câu hỏi, không chọn đáp án.' })}>{t('agents.skip')}</Button>
          <Button variant="solid" disabled={busy || qs.some((_, i) => !said[i]?.length)} onClick={() => answer({ decision: 'allow', input: { ...p.input, answers: Object.fromEntries(qs.map((q, i) => [q.question, said[i].join(', ')])) } })}>{t('agents.send')}</Button>
        </div>
      </> : <>
        {p.kind === 'plan' ? <div className="as-md ag-plan"><ReactMarkdown remarkPlugins={[remarkGfm]}>{String(p.input.plan ?? '')}</ReactMarkdown></div> : <>{what && <p>{what}</p>}<pre><code>{how}</code></pre></>}
        <div className="ag-acts">
          <Button variant="soft" disabled={busy} onClick={() => answer(p.kind === 'plan' ? { decision: 'deny', message: 'Người dùng muốn sửa lại kế hoạch. Hỏi họ muốn đổi gì.' } : { decision: 'deny' })}>{t(p.kind === 'plan' ? 'agents.revise' : 'agents.deny')}</Button>
          <Button variant="solid" disabled={busy} onClick={() => answer({ decision: 'allow' })}>{t(p.kind === 'plan' ? 'agents.go' : 'agents.allow')}</Button>
        </div>
      </>}
    </section>
  )
}
