import { useState, useEffect, useCallback, type ReactNode, type SelectHTMLAttributes } from 'react'
import { useTranslation } from 'react-i18next'
import {
  KanbanCreds, KanbanBoard, KanbanColumn, KanbanLabel, KanbanUser, KanbanPendingUser,
  KanbanBoardRole, KanbanBoardMember,
  KanbanNote, KanbanSubtask, KanbanComment,
  registerKanbanUser, loginKanbanUser, logoutKanbanUser,
  listApprovedKanbanUsers, listPendingKanbanUsers, approveKanbanUser, rejectKanbanUser,
  listBoardRoles, listBoardMembers, upsertBoardMember,
  listBoards, createBoard, deleteBoard,
  listColumns, createColumn, updateColumn, deleteColumn,
  listLabels,
  listNotes, createNote, updateNote, deleteNote,
  listSubtasks, createSubtask, updateSubtask, deleteSubtask,
  listComments, createComment, deleteComment,
} from '../api'
import { useDialogs } from '../DialogContext'
import { checkOwner, OWNER_PW_KEY } from '../ownerAuth'
import { Button, Chip, EmptyState, Icon, IconButton, Menu, MenuItem, PageHeader, Segmented, Sheet } from '../ui'
import './NotesPage.css'

// Ghi chú (/notes): the family's kanban. Two ways in, both kept in sessionStorage for this tab only
// (exactly as before): the owner password (admin: approve users, roles) or a kanban account
// (register → owner approves → log in). No board/note request is sent before one of them is present.
const TOKEN_KEY = 'cozyroom_kanban_token'
const USERNAME_KEY = 'cozyroom_kanban_username'
const COLOR_KEY = 'cozyroom_kanban_color'

const PRIORITY_KEYS = ['', 'low', 'medium', 'high'] as const

const toDateInput = (epoch: number | null) => epoch ? new Date(epoch * 1000).toISOString().slice(0, 10) : ''
const fromDateInput = (s: string): number | null => s ? Math.floor(new Date(`${s}T00:00:00`).getTime() / 1000) : null
const isOverdue = (epoch: number | null) => !!epoch && epoch * 1000 < Date.now()
// "17/12" this year, "15/1/2027" otherwise (the date input itself keeps YYYY-MM-DD)
const fmtDue = (epoch: number, lang: string) => {
  const d = new Date(epoch * 1000)
  return d.toLocaleDateString(lang === 'en' ? 'en-GB' : 'vi-VN', { day: 'numeric', month: 'numeric', year: d.getFullYear() === new Date().getFullYear() ? undefined : 'numeric' })
}

// Readable letter on a user's own colour (any colour the server stored)
const inkOn = (hex: string) => {
  const m = /^#?([\da-f]{2})([\da-f]{2})([\da-f]{2})/i.exec(hex)
  if (!m) return '#000'
  const [r, g, b] = m.slice(1).map(x => parseInt(x, 16) / 255).map(c => c <= .03928 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4)
  return .2126 * r + .7152 * g + .0722 * b > .18 ? '#000' : '#fff'
}

type Session = { creds: KanbanCreds; isOwner: boolean; username: string; color: string }

function usePriorityLabel() {
  const { t } = useTranslation()
  return (p: string) => p ? t(`notes.priority_${p}`, { defaultValue: p }) : t('notes.priority_none')
}

/** A native <select> in the kit's field style (filled box, one focus ring), chevron drawn on top. */
function Select({ className, children, ...rest }: SelectHTMLAttributes<HTMLSelectElement> & { children: ReactNode }) {
  return (
    <span className={className ? `nt-select ${className}` : 'nt-select'}>
      <select className="nt-field" {...rest}>{children}</select>
      <Icon name="chevron-down" />
    </span>
  )
}

function GateScreen({ onEnter }: { onEnter: (s: Session) => void }) {
  const { t } = useTranslation()
  const [tab, setTab] = useState<'login' | 'register' | 'owner'>('login')
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [ownerInput, setOwnerInput] = useState('')
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')
  const [busy, setBusy] = useState(false)

  const doLogin = () => {
    setError(''); setInfo(''); setBusy(true)
    loginKanbanUser(username.trim(), password)
      .then(res => {
        sessionStorage.setItem(TOKEN_KEY, res.token)
        sessionStorage.setItem(USERNAME_KEY, res.username)
        sessionStorage.setItem(COLOR_KEY, res.color)
        onEnter({ creds: { token: res.token }, isOwner: false, username: res.username, color: res.color })
      })
      .catch(err => setError(err.message))
      .finally(() => setBusy(false))
  }

  const doRegister = () => {
    setError(''); setInfo(''); setBusy(true)
    registerKanbanUser(username.trim(), password)
      .then(() => setInfo(t('notes.registered')))
      .catch(err => setError(err.message))
      .finally(() => setBusy(false))
  }

  const doOwnerEnter = async () => {
    const pw = ownerInput.trim()
    setBusy(true)
    const ok = await checkOwner(pw)
    setBusy(false)
    if (!ok) { setError(t('notes.owner_wrong')); return }
    sessionStorage.setItem(OWNER_PW_KEY, pw)
    onEnter({ creds: { password: pw }, isOwner: true, username: 'owner', color: '#ffffff' })
  }

  const submit = () => { if (busy) return; if (tab === 'owner') doOwnerEnter(); else if (tab === 'login') doLogin(); else doRegister() }
  const sub = tab === 'owner' ? t('notes.gate_owner_sub') : tab === 'login' ? t('notes.gate_login_sub') : t('notes.gate_register_sub')
  const action = tab === 'owner' ? t('notes.enter') : tab === 'login' ? t('notes.login') : t('notes.register')

  return (
    <div className="nt-page nt-page--gate">
      <PageHeader title={t('notes.title')} />
      <form className="nt-gate" onSubmit={e => { e.preventDefault(); submit() }}>
        <span className="nt-gate-ill" aria-hidden="true"><Icon name="notes" size={34} /></span>
        <Segmented
          label={t('notes.gate_mode')} value={tab}
          onChange={v => { setTab(v); setError(''); setInfo('') }}
          options={[{ value: 'login', label: t('notes.login') }, { value: 'register', label: t('notes.register') }, { value: 'owner', label: t('notes.owner') }]}
        />
        <p className="nt-gate-sub">{sub}</p>
        {tab === 'owner' ? (
          <input
            key="owner" className="nt-field" type="password" autoComplete="current-password" value={ownerInput}
            aria-label={t('notes.owner_password')} placeholder={t('notes.owner_password')} onChange={e => setOwnerInput(e.target.value)}
          />
        ) : (
          <>
            <input
              key="user" className="nt-field" autoComplete="username" autoCapitalize="none" value={username}
              aria-label={t('notes.username')} placeholder={t('notes.username')} onChange={e => setUsername(e.target.value)}
            />
            <input
              className="nt-field" type="password" autoComplete={tab === 'login' ? 'current-password' : 'new-password'} value={password}
              aria-label={t('notes.password')} placeholder={t('notes.password')} onChange={e => setPassword(e.target.value)}
            />
          </>
        )}
        {error && <p className="nt-msg nt-msg--err" role="alert">{error}</p>}
        {info && <p className="nt-msg" role="status">{info}</p>}
        <Button variant="solid" type="submit" block disabled={busy}>{action}</Button>
      </form>
    </div>
  )
}

// Role is per-board membership (module 1/17) — this panel covers both
// approving pending users onto the currently active board, and changing an
// already-approved user's role on that same board (needed e.g. after a
// board created later than their original approval).
function AdminPanel({ password, boardId }: { password: string; boardId: string }) {
  const { t } = useTranslation()
  const { toast } = useDialogs()
  const [pending, setPending] = useState<KanbanPendingUser[]>([])
  const [members, setMembers] = useState<KanbanBoardMember[]>([])
  const [roles, setRoles] = useState<KanbanBoardRole[]>([])
  const [open, setOpen] = useState(false)
  const [pendingRole, setPendingRole] = useState<Record<string, string>>({})

  const assignableRoles = roles.filter(r => r.name !== 'owner')
  const defaultRoleId = assignableRoles.find(r => r.name === 'member')?.id || ''

  const load = useCallback(() => {
    listPendingKanbanUsers(password).then(setPending).catch(console.error)
    listBoardMembers(boardId, { password }).then(setMembers).catch(console.error)
    listBoardRoles(boardId, { password }).then(setRoles).catch(console.error)
  }, [password, boardId])

  useEffect(() => { if (open) load() }, [open, load])

  const approve = (id: string) =>
    approveKanbanUser(id, password, boardId, pendingRole[id] || defaultRoleId).then(load).catch(err => toast(err.message, 'error'))
  const reject = (id: string) =>
    rejectKanbanUser(id, password).then(load).catch(err => toast(err.message, 'error'))
  const changeRole = (userId: string, roleId: string) =>
    upsertBoardMember(boardId, userId, roleId, { password }).then(load).catch(err => toast(err.message, 'error'))

  return (
    <section className="nt-admin">
      <button type="button" className="nt-admin-toggle" aria-expanded={open} onClick={() => setOpen(o => !o)}>
        <Icon name="artists" />
        <span className="u-grow">{t('notes.manage_users')}{pending.length > 0 && !open ? ` · ${t('notes.pending_n', { n: pending.length })}` : ''}</span>
        <Icon name={open ? 'chevron-up' : 'chevron-down'} />
      </button>
      {open && (
        <div className="nt-admin-body">
          {pending.length === 0 && <p className="nt-hint">{t('notes.no_pending')}</p>}
          {pending.map(u => (
            <div key={u.id} className="nt-admin-row">
              <span className="nt-admin-name">{u.username}</span>
              <Select aria-label={t('notes.role_for', { name: u.username })} value={pendingRole[u.id] || defaultRoleId}
                onChange={e => setPendingRole(prev => ({ ...prev, [u.id]: e.target.value }))}>
                {assignableRoles.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
              </Select>
              <span className="nt-admin-act">
                <Button variant="solid" onClick={() => approve(u.id)}>{t('notes.approve')}</Button>
                <Button variant="ghost" onClick={() => reject(u.id)}>{t('notes.reject')}</Button>
              </span>
            </div>
          ))}
          {members.length > 0 && (
            <>
              <h3 className="nt-sec-title">{t('notes.board_members')}</h3>
              {members.map(m => (
                <div key={m.user_id} className="nt-admin-row">
                  <span className="nt-admin-name">{m.username}</span>
                  <Select aria-label={t('notes.role_for', { name: m.username })} value={m.role_id} onChange={e => changeRole(m.user_id, e.target.value)}>
                    {assignableRoles.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
                  </Select>
                </div>
              ))}
            </>
          )}
        </div>
      )}
    </section>
  )
}

function NoteDetail({
  note, columns, labels, users, creds, onClose, onChanged,
}: {
  note: KanbanNote
  columns: KanbanColumn[]
  labels: KanbanLabel[]
  users: KanbanUser[]
  creds: KanbanCreds
  onClose: () => void
  onChanged: () => void
}) {
  const { t } = useTranslation()
  const { toast } = useDialogs()
  const priorityLabel = usePriorityLabel()
  const [title, setTitle] = useState(note.title)
  const [content, setContent] = useState(note.content)
  const [priority, setPriority] = useState(note.priority)
  const [dueDate, setDueDate] = useState(toDateInput(note.due_date))
  const [assignee, setAssignee] = useState(note.assigned_user_id)
  const [labelIds, setLabelIds] = useState<string[]>(note.label_ids)
  const [subtasks, setSubtasks] = useState<KanbanSubtask[]>([])
  const [newSubtask, setNewSubtask] = useState('')
  const [comments, setComments] = useState<KanbanComment[]>([])
  const [newComment, setNewComment] = useState('')

  useEffect(() => {
    listSubtasks(note.id, creds).then(setSubtasks).catch(console.error)
    listComments(note.id, creds).then(setComments).catch(console.error)
  }, [note.id, creds])

  const save = () => {
    updateNote(note.id, {
      board_id: note.board_id, column_id: note.column_id, position: note.position,
      title: title.trim(), content, priority, due_date: fromDateInput(dueDate),
      assigned_user_id: assignee, label_ids: labelIds,
    }, creds).then(() => { onChanged(); onClose() }).catch(err => toast(err.message, 'error'))
  }

  const toggleLabel = (id: string) =>
    setLabelIds(ids => ids.includes(id) ? ids.filter(x => x !== id) : [...ids, id])

  const addSubtask = () => {
    const title = newSubtask.trim()
    if (!title) return
    setNewSubtask('')
    createSubtask(note.id, title, creds)
      .then(s => setSubtasks(prev => [...prev, s]))
      .catch(err => toast(err.message, 'error'))
  }
  const toggleSubtask = (s: KanbanSubtask) =>
    updateSubtask(note.id, s.id, { title: s.title, done: !s.done, position: s.position }, creds)
      .then(() => setSubtasks(prev => prev.map(x => x.id === s.id ? { ...x, done: !x.done } : x)))
      .catch(err => toast(err.message, 'error'))
  const removeSubtask = (id: string) =>
    deleteSubtask(note.id, id, creds).then(() => setSubtasks(prev => prev.filter(x => x.id !== id))).catch(err => toast(err.message, 'error'))

  const addComment = () => {
    const content = newComment.trim()
    if (!content) return
    setNewComment('')
    createComment(note.id, content, creds)
      .then(c => setComments(prev => [...prev, c]))
      .catch(err => toast(err.message, 'error'))
  }
  const removeComment = (id: string) =>
    deleteComment(note.id, id, creds).then(() => setComments(prev => prev.filter(x => x.id !== id))).catch(err => toast(err.message, 'error'))

  const done = subtasks.filter(s => s.done).length
  const header = (
    <>
      <h2 className="nt-detail-h u-grow">{t('notes.detail')}</h2>
      <IconButton icon="close" label={t('ui.close')} onClick={onClose} />
    </>
  )

  return (
    <Sheet open onClose={onClose} label={t('notes.detail')} header={header} className="nt-detail">
      <div className="nt-detail-body">
        <input className="nt-field nt-detail-title" value={title} aria-label={t('notes.note_title')} onChange={e => setTitle(e.target.value)} />
        <textarea className="nt-field nt-area" value={content} rows={4} aria-label={t('notes.note_content')} placeholder={t('notes.content_ph')} onChange={e => setContent(e.target.value)} />

        <div className="nt-grid">
          <label className="nt-lab">
            <span>{t('notes.column')}</span>
            <Select value={note.column_id} disabled>
              {columns.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Select>
          </label>
          <label className="nt-lab">
            <span>{t('notes.priority')}</span>
            <Select value={priority} onChange={e => setPriority(e.target.value)}>
              {PRIORITY_KEYS.map(p => <option key={p} value={p}>{priorityLabel(p)}</option>)}
            </Select>
          </label>
          <label className="nt-lab">
            <span>{t('notes.due')}</span>
            <input className="nt-field" type="date" value={dueDate} onChange={e => setDueDate(e.target.value)} />
          </label>
          <label className="nt-lab">
            <span>{t('notes.assignee')}</span>
            <Select value={assignee} onChange={e => setAssignee(e.target.value)}>
              <option value="">{t('notes.unassigned')}</option>
              {users.map(u => <option key={u.id} value={u.id}>{u.username}</option>)}
            </Select>
          </label>
        </div>

        <div className="nt-sec">
          <h3 className="nt-sec-title">{t('notes.labels')}</h3>
          {labels.length === 0 ? <p className="nt-hint">{t('notes.no_labels')}</p> : (
            <div className="nt-chips">
              {labels.map(l => (
                <Chip key={l.id} pressed={labelIds.includes(l.id)} onClick={() => toggleLabel(l.id)}>
                  <span className="nt-dot" style={{ background: l.color }} aria-hidden="true" />{l.name}
                </Chip>
              ))}
            </div>
          )}
        </div>

        <div className="nt-sec">
          <h3 className="nt-sec-title">{t('notes.checklist')}{subtasks.length > 0 && <span className="nt-count">{done}/{subtasks.length}</span>}</h3>
          {subtasks.map(s => (
            <div key={s.id} className="nt-check">
              <label className="nt-check-lab">
                <input type="checkbox" checked={s.done} onChange={() => toggleSubtask(s)} />
                <span className={s.done ? 'nt-done' : undefined}>{s.title}</span>
              </label>
              <IconButton icon="close" label={t('notes.remove_item', { name: s.title })} onClick={() => removeSubtask(s.id)} />
            </div>
          ))}
          <form className="nt-add-line" onSubmit={e => { e.preventDefault(); addSubtask() }}>
            <input className="nt-field" placeholder={t('notes.add_todo')} aria-label={t('notes.add_todo')} value={newSubtask} onChange={e => setNewSubtask(e.target.value)} />
            <IconButton icon="plus" label={t('notes.add')} variant="soft" type="submit" disabled={!newSubtask.trim()} />
          </form>
        </div>

        <div className="nt-sec">
          <h3 className="nt-sec-title">{t('notes.comments')}</h3>
          {comments.map(c => (
            <div key={c.id} className="nt-comment">
              <div className="u-grow">
                <span className="nt-comment-by">{c.author_label || t('notes.owner_label')}</span>
                <p className="nt-comment-txt">{c.content}</p>
              </div>
              <IconButton icon="trash" label={t('notes.remove_comment')} onClick={() => removeComment(c.id)} />
            </div>
          ))}
          <form className="nt-add-line" onSubmit={e => { e.preventDefault(); addComment() }}>
            <input className="nt-field" placeholder={t('notes.write_comment')} aria-label={t('notes.write_comment')} value={newComment} onChange={e => setNewComment(e.target.value)} />
            <IconButton icon="send" label={t('notes.send_comment')} variant="soft" type="submit" disabled={!newComment.trim()} />
          </form>
        </div>

        <div className="nt-detail-act">
          <Button variant="soft" onClick={onClose}>{t('ui.close')}</Button>
          <Button variant="solid" onClick={save} disabled={!title.trim()}>{t('notes.save')}</Button>
        </div>
      </div>
    </Sheet>
  )
}

function NoteCard({ note, users, labels, onOpen, onMore, onDragStart, onDragEnd, dragging }: {
  note: KanbanNote
  users: KanbanUser[]
  labels: KanbanLabel[]
  onOpen: () => void
  onMore: (el: HTMLElement) => void
  onDragStart: () => void
  onDragEnd: () => void
  dragging: boolean
}) {
  const { t, i18n } = useTranslation()
  const priorityLabel = usePriorityLabel()
  const assignee = users.find(u => u.id === note.assigned_user_id)
  const noteLabels = labels.filter(l => note.label_ids.includes(l.id))
  const hasMeta = noteLabels.length > 0 || note.priority || note.due_date || assignee || note.subtask_total > 0

  return (
    <article
      className={dragging ? 'nt-card is-dragging' : 'nt-card'} draggable data-note-card=""
      onDragStart={e => { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', note.id); onDragStart() }}
      onDragEnd={onDragEnd}
    >
      <button type="button" className="nt-card-open" onClick={onOpen}>
        <span className="nt-card-title">{note.title}</span>
        {note.content && <span className="nt-card-text">{note.content}</span>}
        {hasMeta && (
          <span className="nt-card-meta">
            {noteLabels.map(l => <span key={l.id} className="nt-tag"><span className="nt-dot" style={{ background: l.color }} />{l.name}</span>)}
            {note.priority && <span className={`nt-tag nt-pri nt-pri--${note.priority}`}>{priorityLabel(note.priority)}</span>}
            {note.due_date && <span className={isOverdue(note.due_date) ? 'nt-tag nt-tag--late' : 'nt-tag'}><Icon name="history" /><span className="u-num">{fmtDue(note.due_date, i18n.language)}</span></span>}
            {note.subtask_total > 0 && <span className="nt-tag"><Icon name="check" /><span className="u-num">{note.subtask_done}/{note.subtask_total}</span></span>}
            {assignee && <span className="nt-avatar" style={{ background: assignee.color, color: inkOn(assignee.color) }} title={assignee.username}>{assignee.username[0]?.toUpperCase()}</span>}
          </span>
        )}
      </button>
      <IconButton icon="more" label={t('notes.note_options', { title: note.title })} className="nt-card-more" onClick={e => onMore(e.currentTarget)} />
    </article>
  )
}

function NewNoteForm({ onCreate }: { onCreate: (title: string, content: string) => void }) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const [title, setTitle] = useState('')
  const [content, setContent] = useState('')

  if (!open) return <Button variant="ghost" icon="plus" className="nt-add-note" onClick={() => setOpen(true)}>{t('notes.add_note')}</Button>

  const submit = () => {
    if (!title.trim()) return
    onCreate(title.trim(), content.trim())
    setTitle(''); setContent(''); setOpen(false)
  }
  const cancel = () => { setOpen(false); setTitle(''); setContent('') }

  return (
    <form className="nt-new" onSubmit={e => { e.preventDefault(); submit() }} onKeyDown={e => { if (e.key === 'Escape') { e.stopPropagation(); cancel() } }}>
      <input className="nt-field" placeholder={t('notes.note_title')} aria-label={t('notes.note_title')} value={title} onChange={e => setTitle(e.target.value)} autoFocus />
      <textarea className="nt-field nt-area" placeholder={t('notes.content_optional')} aria-label={t('notes.note_content')} value={content} onChange={e => setContent(e.target.value)} rows={3} />
      <div className="nt-new-act">
        <Button variant="ghost" onClick={cancel}>{t('dialog.cancel')}</Button>
        <Button variant="solid" type="submit" disabled={!title.trim()}>{t('notes.create')}</Button>
      </div>
    </form>
  )
}

type MenuState =
  | { kind: 'note'; note: KanbanNote; anchor: HTMLElement }
  | { kind: 'column'; column: KanbanColumn; anchor: HTMLElement }
  | { kind: 'board'; board: KanbanBoard; anchor: HTMLElement }

export default function NotesPage() {
  const { t } = useTranslation()
  const { confirm, prompt, toast } = useDialogs()
  const [session, setSession] = useState<Session | null>(null)
  const [restoring, setRestoring] = useState(() => !!sessionStorage.getItem(OWNER_PW_KEY))
  const [boards, setBoards] = useState<KanbanBoard[]>([])
  const [activeBoardId, setActiveBoardId] = useState('')
  const [columns, setColumns] = useState<KanbanColumn[]>([])
  const [labels, setLabels] = useState<KanbanLabel[]>([])
  const [users, setUsers] = useState<KanbanUser[]>([])
  const [notes, setNotes] = useState<KanbanNote[]>([])
  const [loading, setLoading] = useState(false)
  const [dragId, setDragId] = useState<string | null>(null)
  const [dropCol, setDropCol] = useState<string | null>(null)
  const [selectedNoteId, setSelectedNoteId] = useState<string | null>(null)
  const [menu, setMenu] = useState<MenuState | null>(null)
  const [search, setSearch] = useState('')
  const [filterLabel, setFilterLabel] = useState('')
  const [filterPriority, setFilterPriority] = useState('')
  const priorityLabel = usePriorityLabel()

  // Restore session (owner or logged-in user) — no board/note API call happens
  // before one of these two credentials is confirmed present.
  useEffect(() => {
    const restoreUser = () => {
      const token = sessionStorage.getItem(TOKEN_KEY)
      if (token) {
        setSession({ creds: { token }, isOwner: false, username: sessionStorage.getItem(USERNAME_KEY) || '', color: sessionStorage.getItem(COLOR_KEY) || '#888' })
      }
    }
    const ownerPw = sessionStorage.getItem(OWNER_PW_KEY)
    if (ownerPw) {
      // The server decides; a stale stored password is dropped.
      checkOwner(ownerPw).then(ok => {
        if (ok) setSession({ creds: { password: ownerPw }, isOwner: true, username: 'owner', color: '#ffffff' })
        else { sessionStorage.removeItem(OWNER_PW_KEY); restoreUser() }
        setRestoring(false)
      })
      return
    }
    restoreUser()
  }, [])

  const loadBoard = useCallback((boardId: string, creds: KanbanCreds) => {
    setLoading(true)
    Promise.all([listColumns(boardId, creds), listLabels(boardId, creds), listNotes(boardId, creds)])
      .then(([cols, labs, ns]) => { setColumns(cols); setLabels(labs); setNotes(ns) })
      .catch(console.error)
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    if (!session) return
    listBoards(session.creds).then(bs => {
      setBoards(bs)
      const first = bs[0]?.id || 'default'
      setActiveBoardId(first)
      loadBoard(first, session.creds)
    }).catch(console.error)
    listApprovedKanbanUsers(session.creds).then(setUsers).catch(console.error)
  }, [session, loadBoard])

  useEffect(() => {
    if (session && activeBoardId) loadBoard(activeBoardId, session.creds)
  }, [activeBoardId, session, loadBoard])

  if (!session) {
    if (restoring) return <div className="nt-page"><PageHeader title={t('notes.title')} sub={t('ui.loading')} /></div>
    return <GateScreen onEnter={setSession} />
  }

  const logout = () => {
    sessionStorage.removeItem(OWNER_PW_KEY)
    sessionStorage.removeItem(TOKEN_KEY)
    sessionStorage.removeItem(USERNAME_KEY)
    sessionStorage.removeItem(COLOR_KEY)
    if (session.creds.token) logoutKanbanUser(session.creds.token).catch(console.error)
    setSession(null)
  }

  const sortedColumns = [...columns].sort((a, b) => a.position - b.position)
  const filteredNotes = notes.filter(n => {
    if (search && !`${n.title} ${n.content}`.toLowerCase().includes(search.toLowerCase())) return false
    if (filterLabel && !n.label_ids.includes(filterLabel)) return false
    if (filterPriority && n.priority !== filterPriority) return false
    return true
  })
  const columnNotes = (columnId: string) =>
    filteredNotes.filter(n => n.column_id === columnId).sort((a, b) => a.position - b.position)

  const refreshBoard = () => loadBoard(activeBoardId, session.creds)

  const persistColumnOrder = (columnId: string, ordered: KanbanNote[]) => {
    ordered.forEach((n, i) => {
      updateNote(n.id, {
        board_id: n.board_id, column_id: columnId, position: i, title: n.title, content: n.content,
        priority: n.priority, due_date: n.due_date, assigned_user_id: n.assigned_user_id, label_ids: n.label_ids,
      }, session.creds).catch(console.error)
    })
  }

  const handleCreate = (columnId: string, title: string, content: string) => {
    createNote({ board_id: activeBoardId, column_id: columnId, title, content, priority: '', due_date: null, assigned_user_id: '', label_ids: [] }, session.creds)
      .then(n => setNotes(prev => [...prev, n]))
      .catch(err => toast(err.message, 'error'))
  }

  const handleDelete = async (note: KanbanNote) => {
    if (!(await confirm({ message: t('notes.delete_note_q', { title: note.title }), danger: true, confirmLabel: t('notes.delete') }))) return
    deleteNote(note.id, session.creds)
      .then(() => setNotes(prev => prev.filter(n => n.id !== note.id)))
      .catch(err => toast(err.message, 'error'))
  }

  const moveToColumn = (note: KanbanNote, newColumnId: string) => {
    const target = columnNotes(newColumnId)
    const newPos = target.length
    updateNote(note.id, {
      board_id: note.board_id, column_id: newColumnId, position: newPos, title: note.title, content: note.content,
      priority: note.priority, due_date: note.due_date, assigned_user_id: note.assigned_user_id, label_ids: note.label_ids,
    }, session.creds)
      .then(() => setNotes(prev => prev.map(n => n.id === note.id ? { ...n, column_id: newColumnId, position: newPos } : n)))
      .catch(err => toast(err.message, 'error'))
  }

  const handleDropOnColumn = (columnId: string) => {
    setDropCol(null)
    if (!dragId) return
    const dragged = notes.find(n => n.id === dragId)
    if (!dragged) return
    setDragId(null)
    if (dragged.column_id === columnId) return
    const targetOrdered = [...columnNotes(columnId), dragged]
    setNotes(prev => prev.map(n => n.id === dragged.id ? { ...n, column_id: columnId, position: targetOrdered.length - 1 } : n))
    persistColumnOrder(columnId, targetOrdered)
  }

  const handleAddBoard = async () => {
    const name = await prompt({ title: t('notes.new_board'), label: t('notes.board_name'), placeholder: t('notes.board_name'), confirmLabel: t('notes.create') })
    if (!name) return
    createBoard(name, session.creds)
      .then(b => { setBoards(prev => [...prev, b]); setActiveBoardId(b.id) })
      .catch(err => toast(err.message, 'error'))
  }

  const handleDeleteBoard = async (b: KanbanBoard) => {
    if (!(await confirm({ title: t('notes.delete_board_q', { name: b.name }), message: t('notes.delete_board_hint'), danger: true, confirmLabel: t('notes.delete') }))) return
    deleteBoard(b.id, session.creds)
      .then(() => {
        setBoards(prev => prev.filter(x => x.id !== b.id))
        if (activeBoardId === b.id) setActiveBoardId(boards.find(x => x.id !== b.id)?.id || '')
      })
      .catch(err => toast(err.message, 'error'))
  }

  const handleAddColumn = async () => {
    const name = await prompt({ title: t('notes.new_column'), label: t('notes.column_name'), placeholder: t('notes.column_name'), confirmLabel: t('notes.create') })
    if (!name) return
    createColumn(activeBoardId, name, session.creds)
      .then(c => setColumns(prev => [...prev, c]))
      .catch(err => toast(err.message, 'error'))
  }

  const handleRenameColumn = async (c: KanbanColumn) => {
    const name = await prompt({ title: t('notes.rename_column'), label: t('notes.column_name'), defaultValue: c.name, confirmLabel: t('notes.save') })
    if (!name) return
    updateColumn(activeBoardId, c.id, { name, position: c.position }, session.creds)
      .then(() => setColumns(prev => prev.map(x => x.id === c.id ? { ...x, name } : x)))
      .catch(err => toast(err.message, 'error'))
  }

  const handleDeleteColumn = async (c: KanbanColumn) => {
    if (!(await confirm({ title: t('notes.delete_column_q', { name: c.name }), message: t('notes.delete_column_hint'), danger: true, confirmLabel: t('notes.delete') }))) return
    deleteColumn(activeBoardId, c.id, session.creds)
      .then(() => setColumns(prev => prev.filter(x => x.id !== c.id)))
      .catch(err => toast(err.message, 'error'))
  }

  const selectedNote = notes.find(n => n.id === selectedNoteId) || null
  const activeBoard = boards.find(b => b.id === activeBoardId)
  const closeMenu = () => setMenu(null)
  const act = (fn: () => void) => () => { closeMenu(); fn() }
  const filtering = !!(search || filterLabel || filterPriority)

  return (
    <div className="nt-page">
      <PageHeader
        title={t('notes.title')}
        sub={<>{loading ? t('ui.loading') : t('notes.count', { count: filteredNotes.length })} · {t('notes.signed_in_as')} <strong>{session.username}</strong></>}
        actions={<IconButton icon="logout" label={t('notes.logout')} variant="soft" onClick={logout} />}
      />

      {session.isOwner && activeBoardId && <AdminPanel password={session.creds.password ?? ''} boardId={activeBoardId} />}

      <div className="nt-boards" role="group" aria-label={t('notes.boards')}>
        {boards.map(b => (
          <Chip key={b.id} pressed={b.id === activeBoardId} onClick={() => setActiveBoardId(b.id)}>{b.name}</Chip>
        ))}
        {activeBoard && (
          <IconButton icon="more" label={t('notes.board_options', { name: activeBoard.name })} onClick={e => setMenu({ kind: 'board', board: activeBoard, anchor: e.currentTarget })} />
        )}
        <Chip icon="plus" onClick={handleAddBoard}>{t('notes.board')}</Chip>
      </div>

      <div className="nt-filters">
        <input className="nt-field nt-search" type="search" placeholder={t('notes.search_ph')} aria-label={t('notes.search_ph')} value={search} onChange={e => setSearch(e.target.value)} />
        <Select aria-label={t('notes.filter_label')} value={filterLabel} onChange={e => setFilterLabel(e.target.value)}>
          <option value="">{t('notes.all_labels')}</option>
          {labels.map(l => <option key={l.id} value={l.id}>{l.name}</option>)}
        </Select>
        <Select aria-label={t('notes.filter_priority')} value={filterPriority} onChange={e => setFilterPriority(e.target.value)}>
          <option value="">{t('notes.all_priorities')}</option>
          {PRIORITY_KEYS.filter(Boolean).map(p => <option key={p} value={p}>{priorityLabel(p)}</option>)}
        </Select>
      </div>

      {!loading && sortedColumns.length === 0 ? (
        <EmptyState icon="notes" title={t('notes.no_columns')} action={<Button variant="solid" icon="plus" onClick={handleAddColumn}>{t('notes.new_column')}</Button>}>
          {t('notes.no_columns_hint')}
        </EmptyState>
      ) : (
        <div className="nt-board">
          {sortedColumns.map(col => {
            const list = columnNotes(col.id)
            return (
              <section
                key={col.id} className={dropCol === col.id ? 'nt-col is-drop' : 'nt-col'} aria-label={col.name}
                onDragOver={e => { if (dragId) { e.preventDefault(); if (dropCol !== col.id) setDropCol(col.id) } }}
                onDragLeave={e => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setDropCol(null) }}
                onDrop={e => { e.preventDefault(); handleDropOnColumn(col.id) }}
              >
                <header className="nt-col-head">
                  <h2 className="nt-col-name">{col.name}</h2>
                  <span className="nt-count">{list.length}</span>
                  <IconButton icon="more" label={t('notes.column_options', { name: col.name })} onClick={e => setMenu({ kind: 'column', column: col, anchor: e.currentTarget })} />
                </header>
                <div className="nt-col-list">
                  {list.map(note => (
                    <NoteCard
                      key={note.id} note={note} users={users} labels={labels}
                      dragging={dragId === note.id}
                      onOpen={() => setSelectedNoteId(note.id)}
                      onMore={el => setMenu({ kind: 'note', note, anchor: el })}
                      onDragStart={() => setDragId(note.id)}
                      onDragEnd={() => { setDragId(null); setDropCol(null) }}
                    />
                  ))}
                  {list.length === 0 && <p className="nt-col-empty">{filtering ? t('notes.no_match') : t('notes.col_empty')}</p>}
                </div>
                <NewNoteForm onCreate={(title, content) => handleCreate(col.id, title, content)} />
              </section>
            )
          })}
          <button type="button" className="nt-col nt-col--add" onClick={handleAddColumn}>
            <Icon name="plus" />{t('notes.new_column')}
          </button>
        </div>
      )}

      {menu && (
        <Sheet open onClose={closeMenu} anchor={menu.anchor} cancelLabel={t('ui.close')}
          label={menu.kind === 'note' ? t('notes.note_options', { title: menu.note.title }) : menu.kind === 'column' ? t('notes.column_options', { name: menu.column.name }) : t('notes.board_options', { name: menu.board.name })}
          header={<span className="nt-menu-head">{menu.kind === 'note' ? menu.note.title : menu.kind === 'column' ? menu.column.name : menu.board.name}</span>}
        >
          {menu.kind === 'note' ? (
            <Menu label={t('notes.note_options', { title: menu.note.title })}>
              <MenuItem icon="edit" onSelect={act(() => setSelectedNoteId(menu.note.id))}>{t('notes.open_detail')}</MenuItem>
              {sortedColumns.filter(c => c.id !== menu.note.column_id).map(c => (
                <MenuItem key={c.id} icon="chevron-right" onSelect={act(() => moveToColumn(menu.note, c.id))}>{t('notes.move_to', { name: c.name })}</MenuItem>
              ))}
              <MenuItem icon="trash" danger onSelect={act(() => handleDelete(menu.note))}>{t('notes.delete_note')}</MenuItem>
            </Menu>
          ) : menu.kind === 'column' ? (
            <Menu label={t('notes.column_options', { name: menu.column.name })}>
              <MenuItem icon="edit" onSelect={act(() => handleRenameColumn(menu.column))}>{t('notes.rename_column')}</MenuItem>
              <MenuItem icon="trash" danger onSelect={act(() => handleDeleteColumn(menu.column))}>{t('notes.delete_column')}</MenuItem>
            </Menu>
          ) : (
            <Menu label={t('notes.board_options', { name: menu.board.name })}>
              <MenuItem icon="plus" onSelect={act(handleAddColumn)}>{t('notes.new_column')}</MenuItem>
              <MenuItem icon="trash" danger onSelect={act(() => handleDeleteBoard(menu.board))}>{t('notes.delete_board')}</MenuItem>
            </Menu>
          )}
        </Sheet>
      )}

      {selectedNote && (
        <NoteDetail
          note={selectedNote}
          columns={sortedColumns}
          labels={labels}
          users={users}
          creds={session.creds}
          onClose={() => setSelectedNoteId(null)}
          onChanged={refreshBoard}
        />
      )}
    </div>
  )
}
