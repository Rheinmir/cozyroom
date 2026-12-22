import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { MCP_TOOLS } from '../data/mcpTools'
import type { McpTool } from '../data/mcpTools'
import { ROUTES } from '../routes'
import { Button, Chip, EmptyState, Icon, PageHeader, Sheet, type IconName } from '../ui'
import './ToolsPage.css'

// Công cụ (/system/tools): the MCP tools the AI assistant can call. Tap a tool to see what it does and
// how the AI chains it; "Dùng với Trợ lý AI" opens /ai with "/tool_name " already typed (router state).
// The cards used to embed a live copy of the whole app per tool (iframes): heavy on a phone and they
// showed nothing a family member could act on, so each category has an icon instead.

const CATEGORIES = [...new Set(MCP_TOOLS.map(t => t.category))]
// "🎵 Music" → "Music": the icon replaces the emoji
const catName = (c: string) => c.replace(/^[^\p{L}\p{N}]+/u, '').trim() || c
const CAT_ICON: Record<string, IconName> = {
  Music: 'music', Player: 'play', Playlist: 'playlist', YouTube: 'video', Trending: 'trending',
  Analytics: 'stats', Memory: 'sparkle', Web: 'language', System: 'settings', Ambient: 'sound',
}
const catIcon = (c: string): IconName => CAT_ICON[catName(c)] ?? 'tools'

function ToolDetail({ tool, onClose, onUse }: { tool: McpTool; onClose: () => void; onUse: () => void }) {
  const { t } = useTranslation()
  const header = (
    <>
      <span className="mcp-ic mcp-ic--lg"><Icon name={catIcon(tool.category)} /></span>
      <span className="mcp-detail-head">
        <span className="mcp-detail-name">{tool.name}</span>
        <span className="mcp-detail-cat">{catName(tool.category)}</span>
      </span>
    </>
  )
  return (
    <Sheet open onClose={onClose} label={tool.name} header={header} cancelLabel={t('ui.close')} className="mcp-sheet">
      <div className="mcp-detail">
        <p className="mcp-detail-desc">{tool.description}</p>
        <section className="mcp-sec">
          <h3 className="ui-eyebrow">{t('tools.in_ai')}</h3>
          <p>{t('tools.in_ai_how')} <code>/{tool.name}</code></p>
        </section>
        <section className="mcp-sec">
          <h3 className="ui-eyebrow">{t('tools.ui_page')}</h3>
          <p><Link to={tool.uiRoute} className="mcp-link" onClick={onClose}><code>{tool.uiRoute}</code><Icon name="chevron-right" /></Link></p>
        </section>
        <section className="mcp-sec">
          <h3 className="ui-eyebrow">{t('tools.flow')}</h3>
          <ol className="mcp-flow">
            {tool.flow.map((step, i) => <li key={i}>{step}</li>)}
          </ol>
        </section>
        <section className="mcp-sec">
          <h3 className="ui-eyebrow">{t('tools.sample')}</h3>
          <p className="mcp-prompt">“{tool.prompt.trim()}…”</p>
        </section>
        <Button variant="solid" icon="ai" block onClick={onUse}>{t('tools.use')}</Button>
      </div>
    </Sheet>
  )
}

export default function ToolsPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [activeCategory, setActiveCategory] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [detail, setDetail] = useState<McpTool | null>(null)

  const filtered = MCP_TOOLS.filter(tool => {
    const matchCat = !activeCategory || tool.category === activeCategory
    const q = search.toLowerCase()
    const matchSearch = !q || tool.name.includes(q) || tool.description.toLowerCase().includes(q) || tool.category.toLowerCase().includes(q)
    return matchCat && matchSearch
  })

  const handleUse = (tool: McpTool) => {
    navigate(ROUTES.ai, { state: { prompt: `/${tool.name} ` } })
  }

  return (
    <div className="mcp-page">
      <PageHeader title={t('shell.tools')} count={t('tools.count', { count: MCP_TOOLS.length })} sub={t('tools.sub')} />
      <input
        className="mcp-search" type="search" placeholder={t('tools.search_ph')} aria-label={t('tools.search_ph')}
        value={search} onChange={e => setSearch(e.target.value)}
      />
      <div className="mcp-cats" role="group" aria-label={t('tools.categories')}>
        <Chip pressed={!activeCategory} onClick={() => setActiveCategory(null)}>{t('tools.all')}</Chip>
        {CATEGORIES.map(c => (
          <Chip key={c} icon={catIcon(c)} pressed={activeCategory === c} onClick={() => setActiveCategory(c === activeCategory ? null : c)}>{catName(c)}</Chip>
        ))}
      </div>

      {filtered.length === 0 ? (
        <EmptyState icon="tools" title={t('tools.none')}>{t('tools.none_hint')}</EmptyState>
      ) : (
        <ul className="mcp-grid">
          {filtered.map(tool => (
            <li key={tool.name}>
              <button type="button" className="mcp-card" onClick={() => setDetail(tool)}>
                <span className="mcp-ic"><Icon name={catIcon(tool.category)} /></span>
                <span className="mcp-card-txt">
                  <span className="mcp-card-name">{tool.name}</span>
                  <span className="mcp-card-desc">{tool.description}</span>
                </span>
                <Icon name="chevron-right" className="mcp-card-go" />
              </button>
            </li>
          ))}
        </ul>
      )}

      {detail && (
        <ToolDetail
          tool={detail}
          onClose={() => setDetail(null)}
          onUse={() => { setDetail(null); handleUse(detail) }}
        />
      )}
    </div>
  )
}
