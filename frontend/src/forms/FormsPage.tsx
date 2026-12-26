import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { useDialogs } from '../DialogContext'
import { paths } from '../routes'
import { getTheme, lookShot } from '../theme'
import { Button, EmptyState, IconButton, PageHeader, SkeletonRows } from '../ui'
import { createForm, deleteForm, listForms, linkOf, type FormRow, type FormsError } from './api'
import { make } from './model'
import { Locked, usePw } from './owner'
import './forms.css'

const shutToday = (f: FormRow) => !!f.until && new Date().toLocaleDateString('sv', { timeZone: 'Asia/Ho_Chi_Minh' }) > f.until

/** /notes/forms: every form, newest work first. */
export default function FormsPage() {
  const { t, i18n } = useTranslation(), [pw] = usePw(), go = useNavigate(), qc = useQueryClient(), { confirm, toast } = useDialogs()
  const q = useQuery<FormRow[], FormsError>({ queryKey: ['forms'], queryFn: () => listForms(pw), enabled: !!pw, retry: false, refetchOnMount: 'always' })
  const [busy, setBusy] = useState(false)
  if (!pw || q.error?.why === 'owner') return <Locked wrong={!!q.error && !!pw} />
  const add = async () => {
    setBusy(true)
    const lang = i18n.language === 'en' ? 'en' as const : 'vi' as const
    try { const f = await createForm(pw, { title: '', desc: '', look: getTheme(), lang, way: 'paper', open: true, items: [make('short', t)] }); qc.invalidateQueries({ queryKey: ['forms'] }); go(paths.form(f.id)) } catch { toast(t('forms.shut_off')); setBusy(false) }
  }
  const drop = async (f: FormRow) => {
    if (!await confirm({ title: t('forms.drop', { name: f.title || t('forms.untitled') }), message: t('forms.drop_line', { count: f.answers }), confirmLabel: t('forms.del'), danger: true })) return
    try { await deleteForm(pw, f.id); qc.setQueryData<FormRow[]>(['forms'], l => l?.filter(x => x.id !== f.id)) } catch { toast(t('forms.shut_off')) }
  }
  const copy = async (f: FormRow) => { try { await navigator.clipboard.writeText(linkOf(f.code)); toast(t('forms.copied'), 'success') } catch { toast(linkOf(f.code), 'info') } }
  const plus = <Button variant="solid" icon="plus" disabled={busy} onClick={add}>{t('forms.new')}</Button>
  return (
    <div className="fb">
      <PageHeader title={t('forms.title')} count={q.data?.length || undefined} actions={q.data?.length ? plus : undefined} />
      {q.isPending ? <SkeletonRows count={4} /> : q.error ? <EmptyState icon="offline" title={t('forms.shut_off')} action={<Button onClick={() => q.refetch()}>{t('forms.retry')}</Button>}>{t('forms.shut_off_line')}</EmptyState>
        : !q.data.length ? <EmptyState icon="t-one" title={t('forms.none')} action={plus}>{t('forms.none_line')}</EmptyState> : (
        <ul className="fl">
          {q.data.map(f => (
            <li key={f.id} className="fl-row">
              <Link to={paths.form(f.id)} className="fl-go">
                <img src={lookShot(f.look)} width={400} height={250} alt="" loading="lazy" decoding="async" />
                <span><b>{f.title || t('forms.untitled')}</b><small>{t('forms.answers_n', { count: f.answers })} · {t(!f.open ? 'forms.st_closed' : shutToday(f) ? 'forms.st_over' : 'forms.st_open')}</small></span>
              </Link>
              <div className="fl-act"><IconButton icon="link" label={t('forms.copy')} onClick={() => copy(f)} /><IconButton icon="trash" label={t('forms.del')} onClick={() => drop(f)} /></div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
