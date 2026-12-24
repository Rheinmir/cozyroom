import { useEffect, useRef, useState } from 'react'
import { useParams } from 'react-router-dom'
import { takeBack, wearLook } from '../theme'
import { Button, EmptyState } from '../ui'
import { AnswerForm, PaperSheet, Thanks } from './AnswerForm'
import { FormsError, badOf, blankPdf, openForm, saveAs, sendAnswers, sendFile } from './api'
import { penPicture } from './Field'
import { FormLang, useFT } from './lang'
import { isPen, type Bad, type OpenForm, type Vals } from './model'
import { darkLook } from './look'
import './forms.css'

const read = (key: string): Vals => { try { return JSON.parse(localStorage.getItem(key) ?? '{}') } catch { return {} } }

/** /f/<code>: a form for whoever has the link. No app around it, no sign-in; it wears the look of the form, not the visitor's. */
export default function VisitPage() {
  const { code = '' } = useParams()
  const [form, setForm] = useState<OpenForm>(), [err, setErr] = useState<FormsError>(), [again, setAgain] = useState(0)
  useEffect(() => {
    let here = true
    openForm(code).then(async f => { await wearLook(f.look); if (here) { document.documentElement.lang = f.lang; setForm(f); setErr(undefined) } }, async (e: FormsError) => {
      if (typeof e.body?.look === 'string') await wearLook(e.body.look)
      if (here) setErr(e)
    })
    return () => { here = false }
  }, [code, again])
  useEffect(() => takeBack, [])
  const lang = form?.lang ?? (err?.body.lang === 'en' ? 'en' : 'vi')
  return (
    <FormLang.Provider value={lang}>
      <div className="app-shell v-wall" aria-hidden="true" /><main className="v-page">{form ? <Fill key={form.code} form={form} reload={() => setAgain(n => n + 1)} /> : err && <Shut err={err} retry={() => setAgain(n => n + 1)} />}</main>
    </FormLang.Provider>
  )
}

function Shut({ err, retry }: { err: FormsError; retry: () => void }) {
  const t = useFT(), why = ['gone', 'closed', 'over', 'slow'].includes(err.why) ? err.why : 'off'
  return <PaperSheet><EmptyState icon={why === 'off' ? 'offline' : 'lock'} title={t(`forms.shut_${why}`)} action={why === 'off' || why === 'slow' ? <Button onClick={retry}>{t('forms.retry')}</Button> : undefined}>{t(`forms.shut_${why}_line`, { title: String(err.body.title ?? '') })}</EmptyState></PaperSheet>
}

function Fill({ form, reload }: { form: OpenForm; reload: () => void }) {
  const t = useFT(), key = `cozyroom-form-${form.code}`
  const [vals, setVals] = useState<Vals>(() => read(key)), [done, setDone] = useState(false), [note, setNote] = useState(''), [pdf, setPdf] = useState('')
  const now = useRef(vals); now.current = vals
  // what is typed stays in this browser until it is sent, so a lost line or a closed tab costs nothing (FR-008)
  useEffect(() => { try { if (done || !Object.keys(vals).length) localStorage.removeItem(key); else localStorage.setItem(key, JSON.stringify(vals)) } catch { /* private mode */ } }, [vals, done, key])
  useEffect(() => { document.title = form.title || t('forms.untitled') }, [form.title, t])

  const send = async (): Promise<Record<string, Bad> | null> => {
    setNote('')
    try {
      const out: Vals = {}, ids = new Set(form.items.flatMap(x => [x.id, `${x.id}.other`]))
      for (const [k, v] of Object.entries(now.current)) {
        if (!ids.has(k)) continue
        if (!isPen(v)) { out[k] = v; continue }
        const ref = await sendFile(form.code, await penPicture(v), `${t('forms.k_sign')}.png`)
        out[k] = [ref]; setVals(o => ({ ...o, [k]: v }))
      }
      await sendAnswers(form.code, out)
      setDone(true); document.querySelector('.v-page')?.scrollTo(0, 0)
    } catch (e) {
      const bad = badOf(e), why = (e as FormsError).why
      if (bad && Object.keys(bad).some(id => form.items.some(x => x.id === id))) return bad
      if (bad || why === 'closed' || why === 'over' || why === 'gone') reload()   // the form changed or closed meanwhile
      setNote(t(why === 'slow' ? 'forms.send_slow' : why === 'full' ? 'forms.send_full' : why === 'empty' ? 'forms.send_empty' : bad ? 'forms.send_new' : 'forms.send_off'))
    }
    return null
  }
  const paper = async () => {
    setPdf('busy')
    try { saveAs(await blankPdf(form.code, darkLook() ? 'ink' : 'color'), `${form.title || 'form'}.pdf`); setPdf('') } catch { setPdf('fail') }
  }
  if (done) return <Thanks><Button onClick={() => { setVals({}); setDone(false) }}>{t('forms.again')}</Button></Thanks>
  return (
    <AnswerForm form={form} way={form.way} vals={vals} onVals={setVals} upload={f => sendFile(form.code, f, f.name)} send={send} note={note}
      foot={<footer className="v-foot"><p>{t('forms.who_sees')}</p><Button variant="ghost" icon="print" disabled={pdf === 'busy'} onClick={paper}>{t(pdf === 'busy' ? 'forms.pdf_busy' : pdf === 'fail' ? 'forms.pdf_fail' : 'forms.pdf_blank')}</Button></footer>} />
  )
}
