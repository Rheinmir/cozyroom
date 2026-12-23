// The two tabs of Nhật Báo that fill themselves: new papers on arXiv and DAIR.AI's ten of the week. The web server
// (nginx.conf, /feeds/) reads both sources, because arXiv does not let a browser read it, and keeps an answer for
// one hour. Everything here comes from outside: it is only ever shown as text, and a link is built from a checked id
// or must be https.

/** What the arXiv tab can show. The searches behind these names are in nginx.conf; fe-static.mjs keeps the two lists equal. */
export const TOPICS = ['code', 'all', 'ai', 'language', 'vision', 'software', 'robots', 'security', 'systems', 'hardware'] as const
export type Topic = (typeof TOPICS)[number]
/** arXiv pages of 100; nginx answers 0 to 9 only. */
export const LAST_PAGE = 9

const TOPIC_OF: Record<string, Topic> = {
  AI: 'ai', LG: 'ai', MA: 'ai', NE: 'ai', CL: 'language', CV: 'vision', GR: 'vision', SE: 'software', PL: 'software',
  RO: 'robots', SY: 'robots', CR: 'security', DC: 'systems', OS: 'systems', NI: 'systems', DB: 'systems', PF: 'systems', AR: 'hardware', ET: 'hardware',
}
export const topicOf = (cat: string): Topic | undefined => cat.startsWith('cs.') ? TOPIC_OF[cat.slice(3)] : undefined

/** The owner wants technology: a paper whose home is mathematics, physics, biology or pure theory is left out. */
export const isTech = (cat: string) => /^(cs|eess)\./.test(cat) && !/^cs\.(IT|LO|GT|CC|DM|DS|FL|CG|SC)$/.test(cat)

/** Titles and abstracts are written for LaTeX: "$2\times$ faster, \textbf{SWE-Bench}" → "2× faster, SWE-Bench". */
export const plain = (s: string) => s.replace(/\s+/g, ' ')
  .replace(/\\(?:textbf|textit|textsc|texttt|text|emph|mathrm|mathbf|mathcal|underline|url)\s*\{([^{}]*)\}/g, '$1')
  .replace(/\\times/g, '×').replace(/\\(?:right|long)arrow|\\to\b/gi, '→').replace(/\\sim|\\approx/g, '~').replace(/\\leq?\b/g, '≤').replace(/\\geq?\b/g, '≥').replace(/\\([%&#_$])/g, '$1\u0000')
  .replace(/(^|[^\u0000$])\$(?!\u0000)([^$\u0000]{1,80})\$/g, '$1$2').replace(/\u0000/g, '').replace(/\\([a-zA-Z]{2,})/g, '$1').replace(/\*\*/g, '').trim()

/** The first place in the text where the code or the model can be fetched. */
export const codeIn = (s: string) => {
  const m = s.match(/\b(github\.com|gitlab\.com|huggingface\.co)\/[\w.-]+(?:\/[\w.-]+){0,2}/i)
  return m ? `https://${m[0].replace(/[.-]+$/, '')}` : undefined
}

export type Paper = { id: string; title: string; authors: string[]; cat: string; at: string; sum: string; url: string; code?: string }

const readFeed = async (path: string) => {
  const r = await fetch(path)
  if (!r.ok || r.headers.get('content-type')?.includes('html')) throw new Error(`${path}: ${r.status}`)
  return r.text()
}

export async function loadPapers(topic: Topic, page: number): Promise<Paper[]> {
  const doc = new DOMParser().parseFromString(await readFeed(`/feeds/arxiv/${topic}/${page}`), 'text/xml')
  if (!doc.querySelector('feed')) throw new Error('arXiv: not a feed')
  const papers = [...doc.querySelectorAll('entry')].flatMap((e): Paper[] => {
    const text = (tag: string) => e.getElementsByTagName(tag)[0]?.textContent ?? ''
    const id = text('id').match(/\/abs\/([\w.-]+(?:\/\d+)?)$/)?.[1].replace(/v\d+$/, ''), cat = e.getElementsByTagName('arxiv:primary_category')[0]?.getAttribute('term') ?? ''
    if (!id || !isTech(cat)) return []
    const sum = plain(text('summary'))
    return [{ id, title: plain(text('title')), authors: [...e.querySelectorAll('author > name')].map(n => n.textContent ?? ''), cat, at: text('published'), sum, url: `https://arxiv.org/abs/${id}`, code: codeIn(`${text('summary')} ${text('arxiv:comment')}`) }]
  })
  // arXiv sometimes answers "nothing" for a search that has thousands of papers
  if (!page && !papers.length) throw new Error('arXiv: empty answer')
  return papers
}

export type TopPaper = { rank: number; name: string; sum: string; points: { head?: string; text: string }[]; url?: string; arxiv?: string }
/** `id` is the last day of the week, "2026-12-20". */
export type TopWeek = { id: string; from: string; body: string }

const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december']
const iso = (y: number, m: number, d: number) => `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`

/** One file holds a year of weeks, newest first, each under "## … (December 14 - December 20) - 2026". */
export const weeksOf = (md: string): TopWeek[] => md.split(/^## /m).slice(1).flatMap(part => {
  const h = part.match(/^.*\((\w+) (\d+)\s*[-–]\s*(\w+) (\d+)\).*?(\d{4})/)
  const a = h ? MONTHS.indexOf(h[1].toLowerCase()) : -1, b = h ? MONTHS.indexOf(h[3].toLowerCase()) : -1
  if (!h || a < 0 || b < 0) return []
  const y = +h[5]   // the year in the title is the year the week ends in
  return [{ id: iso(y, b, +h[4]), from: iso(a > b ? y - 1 : y, a, +h[2]), body: part }]
}).sort((a, b) => b.id.localeCompare(a.id))

const link = (cell: string, name: string) => cell.match(new RegExp(`\\[${name}\\]\\((https://[^\\s)]+)\\)`))?.[1]

/** A row: "| 1) **Name** - summary <br>● Point: text <br>● … | [Paper](…), [Tweet](…) |". Early weeks have no points. */
export const papersOf = (week: TopWeek): TopPaper[] => week.body.split('\n').flatMap(row => {
  const m = row.match(/^\|\s*(\d+)\)\s*\*\*(.+?)\*\*\s*[-–—:]*\s*(.*?)\s*\|\s*(\[.*)$/)
  if (!m) return []
  const [sum, ...points] = m[3].split(/(?:<br\s*\/?>\s*)*●\s*/i).map(s => plain(s.replace(/<br\s*\/?>/gi, ' ')))
  const url = link(m[4], 'Paper'), id = url?.match(/(\d{4}\.\d{5})(?:v\d+)?(?:\.pdf)?$/)?.[1]
  return [{ rank: +m[1], name: plain(m[2]), sum, url, arxiv: id && `https://arxiv.org/abs/${id}`,
    points: points.filter(Boolean).map(p => { const h = p.match(/^([^:]{2,70}): (.+)$/); return h ? { head: h[1], text: h[2] } : { text: p } }) }]
}).sort((a, b) => a.rank - b.rank)

/** In the first days of January DAIR.AI has no file for the new year yet: last year's is the newest one. */
export async function loadWeeks(year = new Date().getFullYear()): Promise<TopWeek[]> {
  const weeks = weeksOf(await readFeed(`/feeds/dair/${year}`).catch(() => ''))
  if (weeks.length) return weeks
  const last = weeksOf(await readFeed(`/feeds/dair/${year - 1}`))
  if (!last.length) throw new Error('DAIR.AI: no week found')
  return last
}

const HOUR = 60 * 60_000
/** `s` what is new, `u` what it is good for, `by` which agent. Written by scripts/papers-digest.py; key = arXiv id, or "top:<week>:<rank>". */
export type Digest = { s: string; u: string; by: string }
/** A paper no agent has read yet simply keeps its own abstract, and so does every paper when this file is missing. */
export const digestsQuery = { queryKey: ['paper-digests'], queryFn: async (): Promise<Record<string, Digest>> => JSON.parse(await readFeed('/bao/papers.json')), staleTime: HOUR / 2, retry: 1 }
export const papersQuery = (topic: Topic) => ({
  queryKey: ['arxiv', topic], queryFn: ({ pageParam }: { pageParam: number }) => loadPapers(topic, pageParam), initialPageParam: 0, staleTime: HOUR / 2, retry: 1,
  getNextPageParam: (last: Paper[], all: Paper[][]) => last.length && all.length <= LAST_PAGE ? all.length : undefined,
})
export const weeksQuery = { queryKey: ['dair'], queryFn: () => loadWeeks(), staleTime: HOUR, retry: 1 }
