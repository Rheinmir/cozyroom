import { useEffect, useRef, useState, useCallback } from 'react'
import { useTranslation } from 'react-i18next'
import {
  fetchRequestLog, type RequestEntry,
  fetchDebugInstance, fetchDebugServices, fetchDebugTraceroute,
  type DebugInstance, type DebugServiceCheck, type DebugTraceroute,
} from '../api'
import { Button, Chip, Icon, IconButton, PageHeader, Skeleton } from '../ui'
import './RequestLogPage.css'

// Request log (/system/debug). The whole page is gated by the owner password — it shows real infra info
// (pod/node names, internal IPs, service reachability). The password typed here lives in sessionStorage
// (this tab only) under the same key as every other owner prompt, exactly as before.
const OWNER_PW_KEY = 'cozyroom_owner_password'
const PAGE = 100   // rows drawn at a time (the buffer holds 500)

const fmtMs = (ms: number) => ms >= 1000 ? `${(ms / 1000).toFixed(2)}s` : `${Math.round(ms)}ms`
const fmtTime = (ms: number) => new Date(ms).toLocaleTimeString('vi-VN', { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' })

// Traffic-light severity — semantic (5xx error → 2xx ok), not decoration; colours per theme in the CSS.
const statusTone = (s: number) => s >= 500 ? 'fail' : s >= 400 ? 'warn' : s >= 300 ? 'caution' : 'ok'
const msTone = (ms: number) => ms > 1000 ? 'fail' : ms > 300 ? 'warn' : ms > 100 ? 'caution' : 'ok'

// Header / field names are technical identifiers: shown as they are in every language
const INSTANCE_FIELDS: [label: string, key: keyof DebugInstance][] = [
  ['Pod', 'pod_name'], ['Node', 'node_name'], ['Pod IP', 'pod_ip'], ['CF-Ray', 'cf_ray'],
  ['CF-Connecting-IP', 'cf_connecting_ip'], ['CF-IPCountry', 'cf_ip_country'], ['RemoteAddr', 'remote_addr'],
]
const CLOUDFLARE = 'Cloudflare'
const BACKEND_POD = 'Backend pod'

type EndpointStat = { endpoint: string; avg: number; p95: number; max: number; count: number; errors: number }

function computeStats(entries: RequestEntry[]) {
  const byEndpoint: Record<string, number[]> = {}
  const byEndpointErrors: Record<string, number> = {}
  let totalMs = 0
  let errors = 0

  for (const e of entries) {
    totalMs += e.duration_ms
    if (e.status >= 400) errors++
    const key = `${e.method} ${e.path}`
    if (!byEndpoint[key]) { byEndpoint[key] = []; byEndpointErrors[key] = 0 }
    byEndpoint[key].push(e.duration_ms)
    if (e.status >= 400) byEndpointErrors[key]++
  }

  const endpointStats: EndpointStat[] = Object.entries(byEndpoint).map(([endpoint, durations]) => {
    const sorted = [...durations].sort((a, b) => a - b)
    const avg = sorted.reduce((s, v) => s + v, 0) / sorted.length
    const p95 = sorted[Math.floor(sorted.length * 0.95)] ?? sorted[sorted.length - 1]
    const max = sorted[sorted.length - 1]
    return { endpoint, avg, p95, max, count: sorted.length, errors: byEndpointErrors[endpoint] }
  })
  endpointStats.sort((a, b) => b.avg - a.avg)

  const allMs = entries.map(e => e.duration_ms).sort((a, b) => a - b)
  const p95 = allMs[Math.floor(allMs.length * 0.95)] ?? 0
  const maxMs = allMs[allMs.length - 1] ?? 0

  return {
    total: entries.length,
    errors,
    avgMs: entries.length ? totalMs / entries.length : 0,
    p95Ms: p95,
    maxMs,
    endpointStats,
  }
}

type StatusFilter = 'all' | '2xx' | '3xx' | '4xx' | '5xx'

function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rl-stat">
      <span className="rl-stat-v u-num">{value}</span>
      <span className="rl-stat-l">{label}{sub && <span className="rl-stat-s"> · {sub}</span>}</span>
    </div>
  )
}

function Gate({ onOpen }: { onOpen: (pw: string) => Promise<string> }) {
  const { t } = useTranslation()
  const [value, setValue] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async () => {
    if (!value.trim() || busy) return
    setBusy(true)
    setError(await onOpen(value.trim()))
    setBusy(false)
  }
  return (
    <div className="rl-page rl-page--gate">
      <PageHeader title={t('shell.request_log')} />
      <form className="rl-gate" onSubmit={e => { e.preventDefault(); submit() }}>
        <span className="rl-gate-ill" aria-hidden="true"><Icon name="lock" size={32} /></span>
        <h2 className="rl-gate-t">{t('reqlog.gate_title')}</h2>
        <p className="rl-gate-d">{t('reqlog.gate_desc')}</p>
        <input
          className="rl-field" type="password" autoComplete="current-password" autoFocus value={value}
          aria-label={t('reqlog.password')} placeholder={t('reqlog.password')} aria-invalid={!!error || undefined}
          onChange={e => { setValue(e.target.value); setError('') }}
        />
        {error && <p className="rl-gate-err" role="alert">{error}</p>}
        <Button variant="solid" type="submit" block disabled={!value.trim() || busy}>{t('reqlog.unlock')}</Button>
      </form>
    </div>
  )
}

export default function RequestLogPage() {
  const { t } = useTranslation()
  const [entries, setEntries] = useState<RequestEntry[]>([])
  const [loading, setLoading] = useState(true)
  const [autoRefresh, setAutoRefresh] = useState(true)
  const [filter, setFilter] = useState<StatusFilter>('all')
  const [search, setSearch] = useState('')
  const [shown, setShown] = useState(PAGE)
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null)

  const [ownerPassword, setOwnerPassword] = useState(() => sessionStorage.getItem(OWNER_PW_KEY) || '')
  const [authorized, setAuthorized] = useState(false)
  const [authChecking, setAuthChecking] = useState(true)

  const [instance, setInstance] = useState<DebugInstance | null>(null)
  const [services, setServices] = useState<DebugServiceCheck[]>([])
  const [traceroute, setTraceroute] = useState<DebugTraceroute | null>(null)
  const [tracerouteLoading, setTracerouteLoading] = useState(false)

  const loadDebugPanels = useCallback(async (pw: string): Promise<{ ok: boolean; wrongPassword: boolean }> => {
    try {
      const [inst, svc] = await Promise.all([fetchDebugInstance(pw), fetchDebugServices(pw)])
      setInstance(inst)
      setServices(svc)
      return { ok: true, wrongPassword: false }
    } catch (e) {
      const wrongPassword = e instanceof Error && e.message.startsWith('401')
      return { ok: false, wrongPassword }
    }
  }, [])

  useEffect(() => {
    (async () => {
      if (!ownerPassword) { setAuthChecking(false); return }
      const { ok } = await loadDebugPanels(ownerPassword)
      if (ok) { setAuthorized(true) } else { sessionStorage.removeItem(OWNER_PW_KEY); setOwnerPassword('') }
      setAuthChecking(false)
    })()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // returns the error to show ('' = opened)
  const handlePasswordSubmit = async (pw: string): Promise<string> => {
    const { ok, wrongPassword } = await loadDebugPanels(pw)
    if (!ok) return wrongPassword ? t('reqlog.wrong_password') : t('reqlog.no_server')
    sessionStorage.setItem(OWNER_PW_KEY, pw)
    setOwnerPassword(pw)
    setAuthorized(true)
    return ''
  }

  const handleRunTraceroute = async () => {
    setTracerouteLoading(true)
    try {
      setTraceroute(await fetchDebugTraceroute(ownerPassword))
    } catch {
      setTraceroute({ error: t('reqlog.traceroute_failed') })
    }
    setTracerouteLoading(false)
  }

  const load = useCallback(async () => {
    try {
      const data = await fetchRequestLog(ownerPassword)
      setEntries(data)
    } catch {}
    setLoading(false)
  }, [ownerPassword])

  useEffect(() => { if (authorized) load() }, [authorized, load])

  useEffect(() => {
    if (!authorized || !autoRefresh) { if (intervalRef.current) clearInterval(intervalRef.current); return }
    intervalRef.current = setInterval(load, 5000)
    return () => { if (intervalRef.current) clearInterval(intervalRef.current) }
  }, [authorized, autoRefresh, load])

  if (authChecking) {
    return (
      <div className="rl-page">
        <PageHeader title={t('shell.request_log')} sub={t('reqlog.checking')} />
        <Skeleton shape="block" height={180} />
      </div>
    )
  }

  if (!authorized) return <Gate onOpen={handlePasswordSubmit} />

  const filtered = entries.filter(e => {
    if (filter === '2xx' && (e.status < 200 || e.status >= 300)) return false
    if (filter === '3xx' && (e.status < 300 || e.status >= 400)) return false
    if (filter === '4xx' && (e.status < 400 || e.status >= 500)) return false
    if (filter === '5xx' && e.status < 500) return false
    if (search && !e.path.includes(search) && !e.method.includes(search.toUpperCase())) return false
    return true
  })

  const stats = computeStats(entries)
  const topSlow = stats.endpointStats.slice(0, 12)
  const slowMax = Math.max(1, ...topSlow.map(s => Math.max(s.avg, s.p95)))
  const errorRate = stats.total > 0 ? ((stats.errors / stats.total) * 100).toFixed(1) : '0'
  const newestFirst = [...filtered].reverse()

  return (
    <div className="rl-page">
      <PageHeader title={t('shell.request_log')} sub={t('reqlog.sub')} />
      <div className="rl-bar">
        <Chip pressed={autoRefresh} onClick={() => setAutoRefresh(a => !a)} className="rl-live">
          <span className={autoRefresh ? 'rl-live-dot is-on' : 'rl-live-dot'} aria-hidden="true" />{autoRefresh ? t('reqlog.live') : t('reqlog.paused')}
        </Chip>
        <IconButton icon="refresh" label={t('reqlog.refresh')} variant="soft" onClick={load} />
      </div>

      {loading ? <Skeleton shape="block" height={220} /> : (
        <>
          <div className="rl-stats">
            <Stat label={t('reqlog.total')} value={String(stats.total)} sub={t('reqlog.buffer')} />
            <Stat label={t('reqlog.errors')} value={String(stats.errors)} sub={`${errorRate}%`} />
            <Stat label={t('reqlog.avg')} value={fmtMs(stats.avgMs)} />
            <Stat label={t('reqlog.p95')} value={fmtMs(stats.p95Ms)} />
            <Stat label={t('reqlog.max')} value={fmtMs(stats.maxMs)} />
          </div>

          {topSlow.length > 0 && (
            <section className="rl-card">
              <h2 className="rl-h">{t('reqlog.slowest')}</h2>
              <p className="rl-legend"><i className="rl-key rl-key--avg" />{t('reqlog.avg')} <i className="rl-key rl-key--p95" />{t('reqlog.p95')}</p>
              <ol className="rl-slow">
                {topSlow.map(s => (
                  <li key={s.endpoint} className="rl-slow-row">
                    <span className="rl-slow-ep" title={s.endpoint}>{s.endpoint}</span>
                    <span className="rl-slow-bar" aria-hidden="true">
                      <i className={`rl-fill rl-t--${msTone(s.avg)}`} style={{ width: `${(s.avg / slowMax) * 100}%` }} />
                      <i className="rl-fill rl-fill--p95" style={{ width: `${(s.p95 / slowMax) * 100}%` }} />
                    </span>
                    <span className="rl-slow-v u-num"><span className={`rl-tx--${msTone(s.avg)}`}>{fmtMs(s.avg)}</span> · {fmtMs(s.p95)} · {t('reqlog.calls', { count: s.count })}</span>
                  </li>
                ))}
              </ol>
            </section>
          )}

          <section className="rl-card rl-card--flush">
            <div className="rl-filters">
              <div className="rl-chips" role="group" aria-label={t('reqlog.filter_status')}>
                {(['all', '2xx', '3xx', '4xx', '5xx'] as StatusFilter[]).map(f => (
                  <Chip key={f} pressed={filter === f} onClick={() => { setFilter(f); setShown(PAGE) }}>{f === 'all' ? t('reqlog.all') : f}</Chip>
                ))}
              </div>
              <input
                className="rl-field rl-search" type="search" value={search} placeholder={t('reqlog.search_ph')} aria-label={t('reqlog.search_ph')}
                onChange={e => { setSearch(e.target.value); setShown(PAGE) }}
              />
              <span className="rl-count u-num">{t('reqlog.entries', { count: filtered.length })}</span>
            </div>
            <div className="rl-table" role="table" aria-label={t('reqlog.requests')}>
              <div className="rl-tr rl-thead" role="row">
                <span role="columnheader">{t('reqlog.col_time')}</span>
                <span role="columnheader">{t('reqlog.col_method')}</span>
                <span role="columnheader">{t('reqlog.col_path')}</span>
                <span role="columnheader" className="rl-r">{t('reqlog.col_status')}</span>
                <span role="columnheader" className="rl-r">{t('reqlog.col_duration')}</span>
              </div>
              {newestFirst.length === 0 ? (
                <p className="rl-empty">{t('reqlog.none')}</p>
              ) : newestFirst.slice(0, shown).map((e, i) => (
                <div key={i} className={`rl-tr rl-row rl-b--${statusTone(e.status)}`} role="row">
                  <span role="cell" className="rl-c-time u-num">{fmtTime(e.time)}</span>
                  <span role="cell" className="rl-c-method">{e.method}</span>
                  <span role="cell" className="rl-c-path" title={e.path}>{e.path}</span>
                  <span role="cell" className={`rl-c-status rl-r rl-tx--${statusTone(e.status)}`}>{e.status}</span>
                  <span role="cell" className={`rl-c-dur rl-r u-num${e.duration_ms > 300 ? ` rl-tx--${msTone(e.duration_ms)}` : ''}`}>{fmtMs(e.duration_ms)}</span>
                </div>
              ))}
            </div>
            {newestFirst.length > shown && (
              <div className="rl-more"><Button variant="soft" onClick={() => setShown(n => n + PAGE)}>{t('reqlog.show_more', { n: Math.min(PAGE, newestFirst.length - shown) })}</Button></div>
            )}
          </section>
        </>
      )}

      {/* Topology — every label pulled from the live instance/services/traceroute state above; nothing here is a placeholder. */}
      {instance && (
        <section className="rl-card">
          <h2 className="rl-h">{t('reqlog.topology')}</h2>
          <div className="rl-topo">
            <svg viewBox="0 0 920 260" role="img" aria-label={t('reqlog.topology')}>
              <rect className="rl-node" x="10" y="80" width="160" height="100" rx="10" />
              <text className="rl-t1" x="90" y="106" textAnchor="middle">{t('reqlog.client_you')}</text>
              <text className="rl-t2 rl-mono" x="90" y="126" textAnchor="middle">{instance.cf_connecting_ip}</text>
              <text className="rl-t2" x="90" y="144" textAnchor="middle">{instance.cf_ip_country}</text>
              <text className="rl-t3 rl-mono" x="90" y="162" textAnchor="middle">{instance.cf_ray}</text>

              <line className="rl-edge" x1="170" y1="130" x2="270" y2="130" />
              <polygon className="rl-arrow" points="270,125 280,130 270,135" />
              <text className="rl-t2" x="225" y="120" textAnchor="middle">{CLOUDFLARE}</text>

              <rect className="rl-node" x="280" y="70" width="200" height="120" rx="10" />
              <text className="rl-t1" x="380" y="96" textAnchor="middle">{BACKEND_POD}</text>
              <text className="rl-t2 rl-mono" x="380" y="116" textAnchor="middle">{instance.pod_name}</text>
              <text className="rl-t2 rl-mono" x="380" y="134" textAnchor="middle">{instance.node_name}</text>
              <text className="rl-t2 rl-mono" x="380" y="152" textAnchor="middle">{instance.pod_ip}</text>
              <text className="rl-t3 rl-mono" x="380" y="172" textAnchor="middle">{instance.remote_addr}</text>

              {services.map((s, i) => {
                const y = 20 + i * 62
                const tone = s.reachable ? 'ok' : 'fail'
                return (
                  <g key={s.name} className={`rl-svc rl-svc--${tone}`}>
                    <line x1="480" y1="130" x2="600" y2={y + 24} />
                    <polygon points={`596,${y + 20} 606,${y + 24} 596,${y + 28}`} />
                    <rect x="610" y={y} width="300" height="48" rx="8" />
                    <text className="rl-t1" x="622" y={y + 20}>{s.name}</text>
                    <text className="rl-t3 rl-mono" x="622" y={y + 38}>{s.addr}</text>
                    <text className="rl-t2 rl-mono rl-svc-v" x="898" y={y + 38} textAnchor="end">{s.reachable ? `${s.latency_ms}ms` : t('reqlog.timeout')}</text>
                  </g>
                )
              })}
            </svg>
          </div>
          {traceroute && !traceroute.error && (traceroute.hops?.length ?? 0) > 0 && (
            <div className="rl-hops">
              <p className="rl-note">{t('reqlog.hops_caption', { target: traceroute.target, n: traceroute.hops!.length })}</p>
              <ol className="rl-hop-list">
                {traceroute.hops!.map((h, i) => <li key={i} className="rl-hop rl-mono" title={h}>{h.trim()}</li>)}
              </ol>
            </div>
          )}
        </section>
      )}

      <section className="rl-card">
        <h2 className="rl-h">{t('reqlog.instance')}</h2>
        {instance ? (
          <dl className="rl-dl">
            {INSTANCE_FIELDS.map(([label, key]) => (
              <div key={key}><dt>{label}</dt><dd className="rl-mono">{String(instance[key] ?? '')}</dd></div>
            ))}
          </dl>
        ) : <p className="rl-note">{t('reqlog.no_instance')}</p>}
      </section>

      <section className="rl-card">
        <h2 className="rl-h">{t('reqlog.services')}</h2>
        {services.length === 0 ? <p className="rl-note">{t('reqlog.no_services')}</p> : (
          <ul className="rl-svcs">
            {services.map(s => (
              <li key={s.name} className={`rl-svc-tile rl-b--${s.reachable ? 'ok' : 'fail'}`}>
                <span className="rl-svc-n">{s.name}</span>
                <span className="rl-svc-a rl-mono">{s.addr}</span>
                <span className={`rl-svc-s rl-tx--${s.reachable ? 'ok' : 'fail'}`}>
                  {s.reachable ? t('reqlog.reachable', { ms: s.latency_ms }) : t('reqlog.unreachable') + (s.error ? ` · ${s.error}` : '')}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="rl-card">
        <div className="rl-h-row">
          <h2 className="rl-h">{t('reqlog.traceroute')}</h2>
          <Button variant="soft" icon="trending" onClick={handleRunTraceroute} disabled={tracerouteLoading}>
            {tracerouteLoading ? t('reqlog.running') : t('reqlog.run_traceroute')}
          </Button>
        </div>
        <p className="rl-note">{t('reqlog.traceroute_note')}</p>
        {traceroute && (
          traceroute.error ? (
            <p className="rl-err">{traceroute.error}</p>
          ) : (
            <pre className="rl-pre">{t('reqlog.target', { target: traceroute.target })}{'\n'}{(traceroute.hops ?? []).join('\n')}</pre>
          )
        )}
      </section>

    </div>
  )
}
