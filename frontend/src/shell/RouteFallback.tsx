import { Component, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Button, EmptyState, Skeleton, SkeletonRows } from '../ui'
import { crashed } from '../trace/send'
import './RouteFallback.css'

/** While a lazy page's code downloads: the page's own shape (title + rows) inside the shell, so nothing flashes white
 *  and the tab bar, mini player and player bar stay where they are. The skeleton sweeps twice, then stands still. */
export function RouteFallback() {
  const { t } = useTranslation()
  return (
    <div className="route-wait" role="status" aria-busy="true">
      <span className="u-sr">{t('shell.route_loading')}</span>
      <Skeleton className="route-wait-title" height={30} />
      <SkeletonRows count={7} />
    </div>
  )
}

function RouteFailed() {
  const { t } = useTranslation()
  return (
    <div className="route-failed" role="alert">
      <EmptyState icon="refresh" title={t('shell.route_failed')}
        action={<Button variant="solid" icon="refresh" onClick={() => window.location.reload()}>{t('shell.reload')}</Button>}>
        {t('shell.route_failed_body')}
      </EmptyState>
    </div>
  )
}

/** A page that cannot load (its chunk is gone even after the one automatic reload, staleChunk.ts) shows a readable
 *  message with a reload button, never an empty #root. The shell stays usable: a new `resetKey` (the pathname) clears
 *  the message, so another tab or link still opens its page. */
export class RouteBoundary extends Component<{ resetKey: string; children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch(error: unknown) { console.error('route failed to load', error); crashed(error) }
  componentDidUpdate(prev: { resetKey: string }) { if (prev.resetKey !== this.props.resetKey && this.state.failed) this.setState({ failed: false }) }
  render() { return this.state.failed ? <RouteFailed /> : this.props.children }
}
