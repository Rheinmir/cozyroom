import { useSyncExternalStore } from 'react'
import { useTranslation } from 'react-i18next'
import { getOwnerPw } from '../ownerAuth'
import { useOwnerGate } from '../music/ownerGate'
import { Button, EmptyState } from '../ui'
import { FormsError, listForms } from './api'

const heard = new Set<() => void>()
const hear = (fn: () => void) => { heard.add(fn); return () => { heard.delete(fn) } }
/** The owner password typed in this tab; the second value makes every page look again. */
export const usePw = () => [useSyncExternalStore(hear, getOwnerPw), () => heard.forEach(f => f())] as const

/** Forms and their answers are for the owner only, like Ghi chú. */
export function Locked({ wrong }: { wrong?: boolean }) {
  const { t } = useTranslation(), { withOwner, sheet } = useOwnerGate(), [, again] = usePw()
  // a wrong password makes withOwner ask again; anything else (service down) is told by the page itself
  const enter = async () => { await withOwner(pw => listForms(pw).catch((e: FormsError) => { if (e.status === 401) throw e })); again() }
  return <div className="fb"><EmptyState icon="lock" title={t('forms.locked')} action={<Button variant="solid" onClick={enter}>{t('forms.enter')}</Button>}>{t(wrong ? 'forms.locked_wrong' : 'forms.locked_line')}</EmptyState>{sheet}</div>
}
