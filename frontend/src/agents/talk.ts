import type { Item } from './api'

/** What is shown of a talk: words of the two, and what the agent did in between folded into one line. */
export type Bit = { k: string; as: 'me' | 'agent' | 'note' | 'error'; text: string } | { k: string; as: 'work'; steps: Item[] }

/** Agents get notes nobody typed; those stay out of the bubble. */
const bare = (s = '') => s.replace(/⟦([^⟧\n]+)⟧[\s\S]*?⟦\/\1⟧/g, '').replace(/<(system-reminder|command-[a-z]+|local-command-[a-z]+)>[\s\S]*?<\/\1>/g, '').trim()

export function bitsOf(items: Item[]): Bit[] {
  const out: Bit[] = []
  items.forEach((x, i) => {
    const k = x.id ?? `${x.t}${i}`, last = out[out.length - 1]
    const say = (as: 'me' | 'agent' | 'note' | 'error', text: string) => { if (text) out.push({ k, as, text }) }
    if (x.t === 'user') say('me', bare(x.text))
    else if (x.t === 'assistant') say('agent', (x.text ?? '').trim())
    else if (x.t === 'error') say('error', (x.text ?? '').trim())
    else if (x.t === 'tool') { if (last?.as === 'work') last.steps.push(x); else out.push({ k, as: 'work', steps: [x] }) }
    else if (x.t === 'command') say('note', bare(x.text))
    // what it thought, what a tool gave back and how it was told to sum up: there in AGs for who wants it
  })
  return out
}

/** One line about a step: what it says of itself, else the command or the file. */
export function stepLine(x: Item): string {
  if (x.brief) return x.brief
  let v: Record<string, unknown> = {}
  try { v = JSON.parse(x.input ?? '{}') } catch { /* not for reading */ }
  const s = [v.description, v.command, v.file_path, v.pattern, v.query, v.url].find(y => typeof y === 'string') as string | undefined
  return (s ?? x.name ?? '').split('\n')[0].slice(0, 160)
}

const flat = (s = '') => s.replace(/\s+/g, ' ').trim()
/** Words sent but not yet in the talk itself; the real ones take their place as they come. */
export const waiting = (sent: { text: string; at: number }[], items: Item[]) =>
  sent.filter(s => !items.some(x => x.t === 'user' && flat(bare(x.text)) === flat(s.text) && (!x.ts || Date.parse(x.ts) > s.at - 5000)))
/** While an answer is being written its first part may be in the talk already: then it is not shown twice. */
export const already = (live: string, items: Item[]) => {
  const n = flat(live)
  for (let i = items.length - 1; n && i >= 0 && items[i].t !== 'user'; i--) if (items[i].t === 'assistant') { const t = flat(items[i].text); if (t === n || n.length >= 40 && t.includes(n)) return true }
  return false
}
