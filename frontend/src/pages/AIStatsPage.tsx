import { useEffect, useState, useCallback, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { useDialogs } from '../DialogContext'
import {
  AreaChart, Area, BarChart, Bar, LineChart, Line, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from 'recharts'
import { API } from '../endpoints'
import { Button, Chip, EmptyState, Icon, IconButton, PageHeader, Segmented, Skeleton } from '../ui'
import { AXIS, BAR, ChartCard, Figure, GRID, GRID_V, LINE, Shade, shade, TICK, TIP, TIP_LINE, VizLegend, vizAt } from '../ui/chart'
import { useDesktop } from '../shell/useDesktop'
import './AIStatsPage.css'

interface DayStat { date: string; count: number; failed: number; tokens_in: number; tokens_out: number; avg_ms: number }
interface KV      { name: string; count: number }
interface HourStat{ hour: number; count: number }
interface Summary { total: number; failed: number; tokens_in: number; tokens_out: number; avg_ms: number }
interface ExtremeLog { id: string; created_at: string; model: string; tokens_in: number; tokens_out: number; response_ms: number; user_msg: string; ai_msg: string }
interface Extremes { most_expensive: ExtremeLog; cheapest: ExtremeLog }
interface Stats {
  daily: DayStat[]
  models: KV[]
  all_models: KV[]
  providers: KV[]
  failures: KV[]
  hourly: HourStat[]
  actions: KV[]
  summary: Summary
}
interface DailyModelStat { date: string; model: string; tokens_in: number; tokens_out: number }

interface LogEntry {
  id: string
  created_at: string
  model: string
  provider: string
  user_msg: string
  ai_msg: string
  failed: number
  fail_reason: string
  tool_errors: string
  tokens_in: number
  tokens_out: number
  tokens_cached_in: number
}

const fmtMs = (ms: number) => ms >= 1000 ? `${(ms/1000).toFixed(1)}s` : `${Math.round(ms)}ms`
const fmtNum = (n: number) => n >= 1000 ? `${(n/1000).toFixed(1)}k` : String(n)
const clip = (s: string, n: number) => { const v = s || ''; return v.length > n ? v.slice(0, n) + '…' : v }
const when = (s: string) => (s || '').slice(0, 16).replace('T', ' ')

function StatTile({ label, value }: { label: string; value: string }) {
  return (
    <div className="aist-tile">
      <span className="aist-tile-v"><Figure>{value}</Figure></span>
      <span className="aist-tile-l">{label}</span>
    </div>
  )
}

// Thống kê AI (/ai/stats): the owner checks how the assistant is used and what it costs. Charts tab
// (figures, the most / least expensive request, per-model prices with OCR import, charts) and a Logs tab.
// Same requests as before; prices are written back only after the owner edits them (no write on open).
export default function AIStatsPage() {
  const { t } = useTranslation()
  const desktop = useDesktop()
  const { toast } = useDialogs()
  const [stats, setStats] = useState<Stats | null>(null)
  const [loading, setLoading] = useState(true)
  const [tab, setTab] = useState<'charts' | 'logs'>('charts')
  const [logs, setLogs] = useState<LogEntry[]>([])
  const [logsLoading, setLogsLoading] = useState(false)
  const [logsFailedOnly, setLogsFailedOnly] = useState(false)
  const [logsPage, setLogsPage] = useState(0)
  const [extremes, setExtremes] = useState<Extremes | null>(null)
  const [extremeModel, setExtremeModel] = useState('')
  const today = new Date().toISOString().slice(0, 10)
  const [dateFrom, setDateFrom] = useState(() => { const d = new Date(); d.setDate(d.getDate() - 30); return d.toISOString().slice(0, 10) })
  const [dateTo, setDateTo] = useState(today)
  const [modelPrices, setModelPrices] = useState<Record<string, { i: number; o: number; ci?: number; co?: number }>>(() => {
    try { return JSON.parse(localStorage.getItem('ai-model-prices') || '{}') } catch { return {} }
  })
  const [showPricing, setShowPricing] = useState(false)
  const [showOcrPanel, setShowOcrPanel] = useState(false)
  const [ocrLoading, setOcrLoading] = useState(false)
  const [ocrText, setOcrText] = useState('')
  const [ocrBusy, setOcrBusy] = useState(false)
  const [ocrPending, setOcrPending] = useState<{ b64: string; mime: string; dataUrl: string; prompt: string } | null>(null)
  const ocrInputRef = useRef<HTMLInputElement>(null)
  const priceSyncRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  // Prices go back to the server only after the owner changed them here (FE-D04: opening the page writes nothing).
  const pricesEdited = useRef(false)
  const [dailyModelData, setDailyModelData] = useState<DailyModelStat[]>([])
  const PAGE = 50

  useEffect(() => {
    fetch(`${API}/ai/stats`)
      .then(r => r.json())
      .then(d => { setStats(d); setLoading(false) })
      .catch(() => setLoading(false))
  }, [])

  useEffect(() => {
    const p = new URLSearchParams()
    if (extremeModel) p.set('model', extremeModel)
    if (dateFrom) p.set('from', dateFrom)
    if (dateTo) p.set('to', dateTo)
    fetch(`${API}/ai/extremes?${p}`).then(r => r.json()).then(d => setExtremes(d)).catch(() => {})
  }, [extremeModel, dateFrom, dateTo])

  useEffect(() => { localStorage.setItem('ai-model-prices', JSON.stringify(modelPrices)) }, [modelPrices])

  // Load prices from DB on mount (DB wins over localStorage)
  useEffect(() => {
    fetch(`${API}/ai/model-prices`).then(r => r.json()).then((list: Array<{model: string; price_in: number; price_out: number; cached_in?: number; cached_out?: number}>) => {
      if (list.length > 0) {
        setModelPrices(prev => {
          const next = { ...prev }
          for (const p of list) next[p.model] = { i: p.price_in, o: p.price_out, ci: p.cached_in, co: p.cached_out }
          return next
        })
      }
    }).catch(() => {})
  }, [])

  // Sync prices to DB after an edit (debounced 1s)
  useEffect(() => {
    if (!pricesEdited.current) return
    if (priceSyncRef.current) clearTimeout(priceSyncRef.current)
    priceSyncRef.current = setTimeout(() => {
      const payload = Object.entries(modelPrices).map(([model, p]) => ({ model, price_in: p.i, price_out: p.o, cached_in: p.ci, cached_out: p.co }))
      if (payload.length > 0) {
        fetch(`${API}/ai/model-prices`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) }).catch(() => {})
      }
    }, 1000)
  }, [modelPrices])

  // Fetch daily per-model token data
  useEffect(() => {
    const p = new URLSearchParams()
    if (dateFrom) p.set('from', dateFrom)
    if (dateTo) p.set('to', dateTo)
    fetch(`${API}/ai/stats/daily?${p}`).then(r => r.json()).then(d => setDailyModelData(d)).catch(() => {})
  }, [dateFrom, dateTo])

  const updatePrice = (model: string, field: 'i' | 'o' | 'ci' | 'co', val: string) => {
    const num = parseFloat(val)
    pricesEdited.current = true
    setModelPrices(prev => ({ ...prev, [model]: { ...prev[model], [field]: isNaN(num) ? 0 : num } }))
  }

  const calcCost = (log: ExtremeLog | undefined, cachedIn?: number): string | null => {
    if (!log?.id) return null
    const p = modelPrices[log.model]
    if (!p) return null
    const cached = cachedIn || 0
    const regularIn = Math.max(0, log.tokens_in - cached)
    const cost = (cached * (p.ci || p.i || 0) / 1_000_000)
              + (regularIn * (p.i || 0) / 1_000_000)
              + (log.tokens_out * (p.o || 0) / 1_000_000)
    if (!cost) return null
    return cost < 0.0001 ? '<$0.0001' : `≈$${cost.toFixed(4)}`
  }

  const loadOcrFromBlob = (blob: Blob) => {
    const r = new FileReader()
    r.onload = async () => {
      const dataUrl = r.result as string
      const b64 = dataUrl.split(',')[1]
      const mime = blob.type || 'image/png'
      setOcrPending({ b64, mime, dataUrl, prompt: '' })
      setOcrBusy(true)
      setOcrText('')
      try {
        const resp = await fetch(`${API}/ai/ocr-text`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ image_b64: b64, mime }),
        })
        if (resp.ok) {
          const data = await resp.json()
          setOcrText(data.text || '')
          setOcrPending(p => p ? { ...p, prompt: data.text || '' } : p)
        } else {
          setOcrText(t('aistats.ocr_error'))
        }
      } catch {
        setOcrText(t('aistats.conn_error'))
      } finally {
        setOcrBusy(false)
      }
    }
    r.readAsDataURL(blob)
  }

  const handleOcrUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    loadOcrFromBlob(file)
    if (ocrInputRef.current) ocrInputRef.current.value = ''
  }

  const handleOcrPaste = async () => {
    try {
      const items = await navigator.clipboard.read()
      for (const item of items) {
        const imageType = item.types.find(ty => ty.startsWith('image/'))
        if (imageType) {
          const blob = await item.getType(imageType)
          loadOcrFromBlob(blob)
          setShowOcrPanel(false)
          return
        }
      }
    } catch {}
    toast(t('aistats.no_clip'), 'info')
  }

  useEffect(() => {
    if (!showOcrPanel) return
    const onPaste = (e: ClipboardEvent) => {
      const item = Array.from(e.clipboardData?.items || []).find(i => i.type.startsWith('image/'))
      if (item) {
        const blob = item.getAsFile()
        if (blob) { loadOcrFromBlob(blob); setShowOcrPanel(false) }
      }
    }
    window.addEventListener('paste', onPaste)
    return () => window.removeEventListener('paste', onPaste)
  }, [showOcrPanel])

  const submitOcr = async () => {
    if (!ocrPending) return
    setOcrLoading(true)
    try {
      const resp = await fetch(`${API}/ai/ocr-pricing`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: ocrPending.prompt }),
      })
      if (resp.ok) {
        const data = await resp.json()
        if (data.ocr_text) setOcrText(data.ocr_text)
        const prices: Array<{ model: string; input_per_1m: number; output_per_1m: number }> = data.prices || []
        if (prices.length > 0) {
          const knownNames = all_models.map(m => m.name)
          const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '')
          const fuzzyMatch = (ocrName: string): string => {
            if (knownNames.includes(ocrName)) return ocrName
            const n = norm(ocrName)
            return knownNames.find(k => norm(k).includes(n) || n.includes(norm(k))) ?? ocrName
          }
          pricesEdited.current = true
          setModelPrices(prev => {
            const next = { ...prev }
            for (const p of prices) {
              if (p.model) next[fuzzyMatch(p.model)] = { i: p.input_per_1m || 0, o: p.output_per_1m || 0, ci: (p as any).cached_input_per_1m || undefined, co: (p as any).cached_output_per_1m || undefined }
            }
            return next
          })
          setOcrPending(null)
          setOcrText('')
        }
      }
    } finally {
      setOcrLoading(false)
    }
  }

  const handleDislike = async (id: string) => {
    await fetch(`${API}/ai/logs/${id}/dislike`, { method: 'POST' })
    setLogs(prev => prev.map(l => l.id === id ? { ...l, failed: 1, fail_reason: 'user_dislike' } : l))
  }

  const loadLogs = useCallback(async (failedOnly: boolean, page: number) => {
    setLogsLoading(true)
    try {
      const url = `${API}/ai/logs?limit=${PAGE}&offset=${page * PAGE}${failedOnly ? '&failed=1' : ''}`
      const res = await fetch(url)
      if (res.ok) {
        const data = await res.json()
        setLogs(data.logs || [])
      }
    } finally {
      setLogsLoading(false)
    }
  }, [])

  useEffect(() => {
    if (tab === 'logs') loadLogs(logsFailedOnly, logsPage)
  }, [tab, logsFailedOnly, logsPage, loadLogs])

  const tabs = (
    <Segmented label={t('aistats.view')} value={tab} onChange={setTab} className="aist-tabs"
      options={[{ value: 'charts', label: t('aistats.tab_charts') }, { value: 'logs', label: t('aistats.tab_logs') }]} />
  )
  const header = <>
    <PageHeader title={t('shell.ai_stats')} actions={desktop ? tabs : undefined} />
    {!desktop && tabs}
  </>

  if (loading) {
    return (
      <div className="aist-page" aria-busy="true">
        {header}
        <div className="aist-tiles">{Array.from({ length: 8 }, (_, i) => <Skeleton key={i} shape="block" className="aist-tile-sk" />)}</div>
      </div>
    )
  }
  if (!stats) return <div className="aist-page">{header}<EmptyState icon="stats" title={t('aistats.load_failed')} /></div>

  const { summary, daily, models, all_models, failures, hourly, actions } = stats
  const successRate = summary.total > 0 ? Math.round((1 - summary.failed / summary.total) * 100) : 100

  // Show full name when short name collides across models
  const shortNames = all_models.map(m => m.name.split('/').pop() ?? m.name)
  const shortNameCount: Record<string, number> = {}
  shortNames.forEach(s => { shortNameCount[s] = (shortNameCount[s] || 0) + 1 })
  const modelLabel = (fullName: string) => {
    const short = fullName.split('/').pop() ?? fullName
    return shortNameCount[short] > 1 ? fullName : short
  }
  // One colour per model for the whole page (its place in all_models), so a model looks the same in every chart.
  const modelColor = (name: string) => { const i = all_models.findIndex(m => m.name === name); return i >= 0 ? vizAt(i) : 'var(--c-ink-3)' }

  // daily tokens merged
  const dailyTokens = daily.map(d => ({ date: d.date.slice(5), tokens_in: d.tokens_in, tokens_out: d.tokens_out }))

  // daily messages + failed
  const dailyMsg = daily.map(d => ({ date: d.date.slice(5), total: d.count, failed: d.failed, success: d.count - d.failed }))

  // avg ms per day
  const dailyMs = daily.filter(d => d.avg_ms > 0).map(d => ({ date: d.date.slice(5), ms: Math.round(d.avg_ms) }))

  // token chart: pivot dailyModelData into [{date, model1: tokens, model2: tokens, ..., cost}]
  const dailyModelModels = [...new Set(dailyModelData.map(d => d.model))]
  const tokenCostChartData = (() => {
    const byDate: Record<string, Record<string, { in: number; out: number }>> = {}
    for (const d of dailyModelData) {
      if (!byDate[d.date]) byDate[d.date] = {}
      if (!byDate[d.date][d.model]) byDate[d.date][d.model] = { in: 0, out: 0 }
      byDate[d.date][d.model].in  += d.tokens_in
      byDate[d.date][d.model].out += d.tokens_out
    }
    return Object.entries(byDate).sort(([a], [b]) => a.localeCompare(b)).map(([date, md]) => {
      let cost = 0
      const row: Record<string, number | string> = { date: date.slice(5) }
      for (const [model, { in: ti, out: to }] of Object.entries(md)) {
        row[model] = ti + to
        const p = modelPrices[model]
        if (p) cost += (ti * (p.i || 0) / 1_000_000) + (to * (p.o || 0) / 1_000_000)
      }
      row.cost = cost
      return row
    })
  })()
  const hasCost = tokenCostChartData.some(r => Number(r.cost) > 0)

  // price rate comparison: $/1M tokens — only models that have been used, sorted by output price desc
  const usedModels = new Set(logs.map(l => l.model))
  const modelRateData = Object.entries(modelPrices)
    .filter(([model, p]) => usedModels.has(model) && (p.i || p.o))
    .map(([model, p]) => ({ model: modelLabel(model), input: p.i || 0, output: p.o || 0 }))
    .sort((a, b) => (b.output + b.input) - (a.output + a.input))

  const failList = failures.filter(f => f.name !== 'success')

  return (
    <div className="aist-page">
      {header}

      {tab === 'logs' && (
        <section aria-label={t('aistats.tab_logs')}>
          <div className="aist-toolbar">
            <Chip pressed={logsFailedOnly} onClick={() => { setLogsFailedOnly(f => !f); setLogsPage(0) }}>{t('aistats.failed_only')}</Chip>
            <IconButton icon="repeat" label={t('aistats.reload')} variant="soft" onClick={() => loadLogs(logsFailedOnly, logsPage)} />
            <span className="aist-page-n">{t('aistats.page_n', { n: logsPage + 1 })}</span>
            <IconButton icon="chevron-left" label={t('aistats.prev')} variant="soft" disabled={logsPage === 0} onClick={() => setLogsPage(p => p - 1)} />
            <IconButton icon="chevron-right" label={t('aistats.next')} variant="soft" disabled={logs.length < PAGE} onClick={() => setLogsPage(p => p + 1)} />
          </div>
          {logsLoading ? (
            <div className="aist-logs" aria-busy="true">{Array.from({ length: 4 }, (_, i) => <Skeleton key={i} shape="block" className="aist-log-sk" />)}</div>
          ) : logs.length === 0 ? (
            <EmptyState icon="log" title={logsFailedOnly ? t('aistats.no_errors') : t('aistats.no_logs')} />
          ) : (
            <ul className="aist-logs">
              {logs.map(log => {
                const toolErrs: string[] = (() => { try { const r = JSON.parse(log.tool_errors); return Array.isArray(r) ? r : [] } catch { return [] } })()
                const disliked = log.fail_reason === 'user_dislike'
                return (
                  <li key={log.id} className={log.failed ? 'aist-log is-failed' : 'aist-log'}>
                    <div className="aist-log-head">
                      {log.failed
                        ? <span className="aist-log-bad"><Icon name="x-circle" />{log.fail_reason}</span>
                        : <span className="aist-log-ok"><Icon name="check" />{t('aistats.ok')}</span>}
                      <span className="aist-log-meta u-num">{when(log.created_at)} · {modelLabel(log.model || '')} · ↑{log.tokens_in} ↓{log.tokens_out}</span>
                    </div>
                    <p className="aist-log-msg"><Icon name="artist" label={t('aistats.user')} />{clip(log.user_msg, 120)}</p>
                    <p className="aist-log-msg aist-log-ai"><Icon name="ai" label={t('aistats.assistant')} />{clip(log.ai_msg, 160)}</p>
                    {toolErrs.length > 0 && (
                      <ul className="aist-log-tools">{toolErrs.map((e, i) => <li key={i}><Icon name="tools" />{e}</li>)}</ul>
                    )}
                    <Chip pressed={disliked} onClick={() => handleDislike(log.id)} className="aist-dislike">{t('aistats.dislike')}</Chip>
                  </li>
                )
              })}
            </ul>
          )}
        </section>
      )}

      {tab === 'charts' && <>
      {/* Summary figures */}
      <div className="aist-tiles">
        <StatTile label={t('aistats.s_total')} value={fmtNum(summary.total)} />
        <StatTile label={t('aistats.s_success')} value={`${successRate}%`} />
        <StatTile label={t('aistats.s_tok_in')} value={fmtNum(summary.tokens_in)} />
        <StatTile label={t('aistats.s_tok_out')} value={fmtNum(summary.tokens_out)} />
        <StatTile label={t('aistats.s_avg_time')} value={summary.avg_ms > 0 ? fmtMs(summary.avg_ms) : '—'} />
        <StatTile label={t('aistats.s_failed')} value={String(summary.failed)} />
        {summary.total > 0 && <StatTile label={t('aistats.s_avg_in')} value={fmtNum(Math.round(summary.tokens_in / summary.total))} />}
        {summary.total > 0 && <StatTile label={t('aistats.s_avg_out')} value={fmtNum(Math.round(summary.tokens_out / summary.total))} />}
      </div>

      {/* Most / least expensive request */}
      <section className="viz-card aist-ext" aria-labelledby="aist-ext-t">
        <div className="aist-ext-head">
          <h2 className="viz-card-t" id="aist-ext-t">{t('aistats.extremes')}</h2>
          <Button variant="soft" icon={showPricing ? 'chevron-up' : 'chevron-down'} onClick={() => setShowPricing(o => !o)} aria-expanded={showPricing}>{t('aistats.prices')}</Button>
        </div>
        <div className="aist-dates">
          <label className="aist-field"><span>{t('aistats.from')}</span><input type="date" value={dateFrom} max={dateTo} onChange={e => setDateFrom(e.target.value)} /></label>
          <label className="aist-field"><span>{t('aistats.to')}</span><input type="date" value={dateTo} min={dateFrom} max={today} onChange={e => setDateTo(e.target.value)} /></label>
        </div>

        {/* Model filter */}
        <div className="aist-models" role="group" aria-label={t('aistats.model_filter')}>
          <Chip pressed={extremeModel === ''} onClick={() => setExtremeModel('')}>{t('aistats.all')}</Chip>
          {all_models.map(m => (
            <Chip key={m.name} pressed={extremeModel === m.name} onClick={() => setExtremeModel(m.name === extremeModel ? '' : m.name)}>
              <i className="viz-dot" style={{ background: modelColor(m.name) }} aria-hidden="true" />{modelLabel(m.name)}
            </Chip>
          ))}
        </div>

        {/* Pricing table */}
        {showPricing && (
          <div className="aist-prices">
            <div className="aist-prices-head">
              <span className="aist-sub-t">{t('aistats.price_unit')}</span>
              <input ref={ocrInputRef} type="file" accept="image/*" hidden onChange={handleOcrUpload} />
              <Button variant="soft" icon="cover" onClick={() => setShowOcrPanel(p => !p)} disabled={ocrLoading} aria-expanded={showOcrPanel}>{t('aistats.ocr')}</Button>
            </div>
            {showOcrPanel && !ocrPending && (
              <div className="aist-ocr">
                <Button variant="soft" onClick={() => { ocrInputRef.current?.click() }}>{t('aistats.pick_file')}</Button>
                <Button variant="soft" onClick={handleOcrPaste}>{t('aistats.paste')}</Button>
                <span className="aist-hint">{t('aistats.or_ctrlv')}</span>
                <IconButton icon="close" label={t('ui.close')} onClick={() => setShowOcrPanel(false)} className="aist-ocr-x" />
              </div>
            )}
            {ocrPending && (
              <div className="aist-ocr aist-ocr--pending">
                <img src={ocrPending.dataUrl} alt={t('aistats.preview')} className="aist-ocr-img" />
                <label className="aist-field aist-ocr-txt">
                  <span>{t('aistats.ocr_edit')}</span>
                  <textarea
                    value={ocrPending.prompt}
                    onChange={e => setOcrPending(p => p ? { ...p, prompt: e.target.value } : p)}
                    placeholder={ocrBusy ? t('aistats.recognizing') : (ocrText || t('aistats.recognizing'))}
                    rows={5}
                  />
                </label>
                <div className="aist-ocr-actions">
                  <Button variant="ghost" onClick={() => setOcrPending(null)}>{t('aistats.cancel')}</Button>
                  <Button variant="solid" onClick={submitOcr} disabled={ocrLoading}>{ocrLoading ? t('aistats.sending') : t('aistats.send')}</Button>
                </div>
              </div>
            )}
            {ocrText && !ocrPending && <p className="aist-ocr-out"><b>{t('aistats.ocr_text')}</b> {ocrText}</p>}
            <div className="aist-price-grid">
              {all_models.map(m => {
                const p = modelPrices[m.name] || { i: 0, o: 0 }
                const ml = modelLabel(m.name)
                return (
                  <fieldset key={m.name} className="aist-price">
                    <legend><i className="viz-dot" style={{ background: modelColor(m.name) }} aria-hidden="true" />{ml}</legend>
                    <label><span>{t('aistats.p_in')}</span><input type="text" inputMode="decimal" value={p.i || ''} onChange={e => updatePrice(m.name, 'i', e.target.value)} /></label>
                    <label><span>{t('aistats.p_out')}</span><input type="text" inputMode="decimal" value={p.o || ''} onChange={e => updatePrice(m.name, 'o', e.target.value)} /></label>
                    <label><span>{t('aistats.p_cin')}</span><input type="text" inputMode="decimal" value={p.ci || ''} onChange={e => updatePrice(m.name, 'ci', e.target.value)} /></label>
                    <label><span>{t('aistats.p_cout')}</span><input type="text" inputMode="decimal" value={p.co || ''} onChange={e => updatePrice(m.name, 'co', e.target.value)} /></label>
                  </fieldset>
                )
              })}
            </div>
          </div>
        )}

        {/* Extreme cards */}
        <div className="aist-ext-grid">
          {([
            { key: 'max', label: t('aistats.most_expensive'), log: extremes?.most_expensive },
            { key: 'min', label: t('aistats.cheapest'), log: extremes?.cheapest },
          ] as const).map(({ key, label, log }) => {
            const cost = calcCost(log)
            return (
              <div key={key} className="aist-ext-card">
                <div className="aist-ext-row">
                  <span className="aist-ext-l">{label}</span>
                  {log?.model && <span className="aist-model"><i className="viz-dot" style={{ background: modelColor(log.model) }} aria-hidden="true" />{modelLabel(log.model)}</span>}
                  <span className="aist-ext-when u-num">{when(log?.created_at || '')}</span>
                </div>
                {log?.id ? <>
                  <div className="aist-ext-row aist-ext-nums u-num">
                    <b>{t('aistats.tok_n', { n: fmtNum((log.tokens_in || 0) + (log.tokens_out || 0)) })}</b>
                    <span>↑{fmtNum(log.tokens_in)} ↓{fmtNum(log.tokens_out)}</span>
                    {log.response_ms > 0 && <span>{fmtMs(log.response_ms)}</span>}
                    {cost && <b className="aist-ext-cost">{cost}</b>}
                  </div>
                  <p className="aist-log-msg"><Icon name="artist" label={t('aistats.user')} />{clip(log.user_msg, 120)}</p>
                  <p className="aist-log-msg aist-log-ai"><Icon name="ai" label={t('aistats.assistant')} />{clip(log.ai_msg, 160)}</p>
                </> : <p className="aist-hint">{t('aistats.no_data')}</p>}
              </div>
            )
          })}
        </div>
      </section>

      {summary.total === 0 ? (
        <EmptyState icon="stats" title={t('aistats.empty')} />
      ) : (
      <div className="viz-grid aist-charts">

        {/* Messages per day */}
        <ChartCard lazy={260} id="aist-c-msg" title={t('aistats.c_msg')} span={6}>
          {dailyMsg.length === 0 ? <div className="viz-empty">{t('aistats.no_30d')}</div> : <><ResponsiveContainer width="100%" height={220}>
            <BarChart data={dailyMsg} margin={{ top: 4, right: 8, left: -12, bottom: 0 }}>
              <CartesianGrid {...GRID} />
              <XAxis dataKey="date" {...AXIS} interval="preserveStartEnd" minTickGap={16} />
              <YAxis {...AXIS} allowDecimals={false} width={40} />
              <Tooltip {...TIP} />
              <Bar {...BAR} dataKey="success" stackId="a" fill="var(--viz-ok)" name={t('aistats.ok_s')} />
              <Bar {...BAR} dataKey="failed"  stackId="a" fill="var(--viz-bad)" name={t('aistats.failed_s')} radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
          <VizLegend items={[{ name: t('aistats.ok_s'), color: 'var(--viz-ok)' }, { name: t('aistats.failed_s'), color: 'var(--viz-bad)' }]} /></>}
        </ChartCard>

        {/* Token usage per day */}
        <ChartCard lazy={260} id="aist-c-tok" title={t('aistats.c_tokens')} span={6}>
          {dailyTokens.length === 0 ? <div className="viz-empty">{t('aistats.no_30d')}</div> : <><ResponsiveContainer width="100%" height={220}>
            <LineChart data={dailyTokens} margin={{ top: 4, right: 8, left: -8, bottom: 0 }}>
              <CartesianGrid {...GRID} />
              <XAxis dataKey="date" {...AXIS} interval="preserveStartEnd" minTickGap={16} />
              <YAxis {...AXIS} tickFormatter={fmtNum} width={56} />
              <Tooltip {...TIP_LINE} formatter={(v) => fmtNum(v as number)} />
              <Line {...LINE} type="monotone" dataKey="tokens_in"  stroke="var(--viz-1)" dot={false} name={t('aistats.tok_in')} strokeWidth={2} />
              <Line {...LINE} type="monotone" dataKey="tokens_out" stroke="var(--viz-2)" dot={false} name={t('aistats.tok_out')} strokeWidth={2} />
            </LineChart>
          </ResponsiveContainer>
          <VizLegend items={[{ name: t('aistats.tok_in'), color: 'var(--viz-1)' }, { name: t('aistats.tok_out'), color: 'var(--viz-2)' }]} /></>}
        </ChartCard>

        {/* Token spend per day per model (the cost is its own chart: one scale per chart) */}
        {tokenCostChartData.length > 0 && (
          <ChartCard lazy={260} id="aist-c-model" title={t('aistats.c_by_model')} span={hasCost ? 8 : 12}>
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={tokenCostChartData} margin={{ top: 4, right: 8, left: -8, bottom: 0 }}>
                <CartesianGrid {...GRID} />
                <XAxis dataKey="date" {...AXIS} interval="preserveStartEnd" minTickGap={16} />
                <YAxis {...AXIS} tickFormatter={fmtNum} width={56} />
                <Tooltip {...TIP} formatter={(val, name) => [fmtNum(Number(val)), modelLabel(String(name))]} />
                {dailyModelModels.map(m => (
                  <Bar {...BAR} key={m} dataKey={m} stackId="tok" fill={modelColor(m)} name={m} stroke="var(--c-surface-1)" strokeWidth={1} />
                ))}
              </BarChart>
            </ResponsiveContainer>
            <VizLegend items={dailyModelModels.map(m => ({ key: m, name: modelLabel(m), color: modelColor(m) }))} />
          </ChartCard>
        )}

        {hasCost && (
          <ChartCard lazy={260} id="aist-c-cost" title={t('aistats.c_cost')} sub={t('aistats.c_cost_sub')} span={4}>
            <ResponsiveContainer width="100%" height={240}>
              <LineChart data={tokenCostChartData} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid {...GRID} />
                <XAxis dataKey="date" {...AXIS} interval="preserveStartEnd" minTickGap={16} />
                <YAxis {...AXIS} tickFormatter={v => `$${(v as number).toFixed(3)}`} width={56} />
                <Tooltip {...TIP_LINE} formatter={(val) => [`$${Number(val).toFixed(4)}`, t('aistats.cost')]} />
                <Line {...LINE} type="monotone" dataKey="cost" stroke="var(--c-ink)" strokeWidth={2} dot={false} name="cost" />
              </LineChart>
            </ResponsiveContainer>
          </ChartCard>
        )}

        {/* Price rate comparison $/1M tokens */}
        {modelRateData.length > 0 && (
          <ChartCard lazy={260} id="aist-c-rate" title={t('aistats.c_rate')} span={4}>
            <ResponsiveContainer width="100%" height={Math.max(140, modelRateData.length * 44)}>
              <BarChart data={modelRateData} layout="vertical" margin={{ top: 0, right: 16, left: 4, bottom: 0 }}>
                <CartesianGrid {...GRID_V} />
                <XAxis type="number" {...AXIS} tickFormatter={v => `$${v}`} />
                <YAxis type="category" dataKey="model" {...AXIS} tick={{ ...TICK, fill: 'var(--c-ink)' }} width={110} />
                <Tooltip {...TIP} formatter={(val, name) => [`$${Number(val).toFixed(4)}/1M`, name === 'input' ? t('aistats.input') : t('aistats.output')]} />
                <Bar {...BAR} dataKey="input"  name="input"  fill="var(--viz-1)" radius={[0, 4, 4, 0]} barSize={10} />
                <Bar {...BAR} dataKey="output" name="output" fill="var(--viz-2)" radius={[0, 4, 4, 0]} barSize={10} />
              </BarChart>
            </ResponsiveContainer>
            <VizLegend items={[{ name: t('aistats.input'), color: 'var(--viz-1)' }, { name: t('aistats.output'), color: 'var(--viz-2)' }]} />
          </ChartCard>
        )}

        {/* Response time */}
        {dailyMs.length > 0 && (
          <ChartCard lazy={260} id="aist-c-ms" title={t('aistats.c_resp')} span={6}>
            <ResponsiveContainer width="100%" height={220}>
              <AreaChart data={dailyMs} margin={{ top: 4, right: 8, left: -4, bottom: 0 }}>
              <defs><Shade id="ms" /></defs>
                <CartesianGrid {...GRID} />
                <XAxis dataKey="date" {...AXIS} interval="preserveStartEnd" minTickGap={16} />
                <YAxis {...AXIS} tickFormatter={v => fmtMs(v)} width={48} />
                <Tooltip {...TIP_LINE} formatter={(v) => [fmtMs(v as number), '']} separator="" />
                <Area {...LINE} type="monotone" dataKey="ms" stroke="var(--viz-1)" fill={shade('ms')} dot={false} strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </ChartCard>
        )}

        {/* Hourly activity */}
        <ChartCard lazy={260} id="aist-c-hour" title={t('aistats.c_hourly')} span={6}>
          <ResponsiveContainer width="100%" height={220}>
            <BarChart data={hourly} margin={{ top: 4, right: 8, left: -12, bottom: 0 }}>
              <CartesianGrid {...GRID} />
              <XAxis dataKey="hour" {...AXIS} tickFormatter={h => `${h}h`} minTickGap={8} />
              <YAxis {...AXIS} allowDecimals={false} width={40} />
              <Tooltip {...TIP} labelFormatter={h => `${h}:00`} formatter={v => [v, t('aistats.messages')]} />
              <Bar {...BAR} dataKey="count" fill="var(--viz-1)" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        {/* Action types: one measure → one colour (the names are on the axis) */}
        {actions.length > 0 && (
          <ChartCard lazy={260} id="aist-c-act" title={t('aistats.c_actions')} span={6}>
            <ResponsiveContainer width="100%" height={Math.max(160, Math.min(10, actions.length) * 34)}>
              <BarChart data={actions.slice(0, 10)} layout="vertical" margin={{ top: 0, right: 16, left: 4, bottom: 0 }} barCategoryGap={4}>
                <CartesianGrid {...GRID_V} />
                <XAxis type="number" {...AXIS} allowDecimals={false} />
                <YAxis type="category" dataKey="name" {...AXIS} tick={{ ...TICK, fill: 'var(--c-ink)' }} width={120} interval={0} />
                <Tooltip {...TIP} formatter={v => [v, t('aistats.times')]} />
                <Bar {...BAR} dataKey="count" fill="var(--viz-1)" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>
        )}

        {/* Model distribution */}
        {models.length > 0 && (
          <ChartCard lazy={260} id="aist-c-models" title={t('aistats.c_models')} span={6}>
            <div className="aist-donut">
              <ResponsiveContainer width={170} height={170}>
                <PieChart>
                  <Pie isAnimationActive={false} data={models} dataKey="count" nameKey="name" cx="50%" cy="50%" innerRadius={48} outerRadius={80} stroke="var(--c-surface-1)" strokeWidth={2}>
                    {models.map(m => <Cell key={m.name} fill={modelColor(m.name)} />)}
                  </Pie>
                  <Tooltip {...TIP} formatter={(v, n) => [v, modelLabel(String(n))]} />
                </PieChart>
              </ResponsiveContainer>
              <ul className="aist-donut-list">
                {models.map(m => (
                  <li key={m.name}>
                    <i className="viz-dot" style={{ background: modelColor(m.name) }} aria-hidden="true" />
                    <span className="aist-donut-n">{modelLabel(m.name)}</span>
                    <b className="u-num">{m.count}</b>
                  </li>
                ))}
              </ul>
            </div>
          </ChartCard>
        )}

        {/* Failure reasons */}
        {failList.length > 0 && (
          <ChartCard lazy={260} id="aist-c-fail" title={t('aistats.c_failures')} span={6}>
            <ResponsiveContainer width="100%" height={Math.max(140, failList.length * 34)}>
              <BarChart data={failList} layout="vertical" margin={{ top: 0, right: 16, left: 4, bottom: 0 }} barCategoryGap={4}>
                <CartesianGrid {...GRID_V} />
                <XAxis type="number" {...AXIS} allowDecimals={false} />
                <YAxis type="category" dataKey="name" {...AXIS} tick={{ ...TICK, fill: 'var(--c-ink)' }} width={110} interval={0} />
                <Tooltip {...TIP} formatter={v => [v, t('aistats.times')]} />
                <Bar {...BAR} dataKey="count" fill="var(--viz-bad)" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>
        )}

      </div>
      )}
      </>}
    </div>
  )
}
