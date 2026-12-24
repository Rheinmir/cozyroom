import { useCallback, useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { wearLook } from '../theme'
import { printFile, printJob, printReady, type PrintJob } from './api'
import { FormLang } from './lang'
import { Paper } from './Paper'

/** /f/print/<ticket>: opened by the Chromium of the forms service, which turns it into the PDF. */
export default function PrintPage() {
  const { ticket = '' } = useParams()
  const [job, setJob] = useState<PrintJob>()
  useEffect(() => { document.documentElement.dataset.print = ''; printJob(ticket).then(async j => { await wearLook(j.form.look); document.documentElement.lang = j.form.lang; document.title = j.form.title; setJob(j) }, () => {}) }, [ticket])
  const file = useCallback((id: string) => printFile(ticket, id), [ticket])
  return job ? <FormLang.Provider value={job.form.lang}><Paper form={job.form} mode={job.mode} answer={job.answer} file={file} onReady={() => { printReady(ticket) }} /></FormLang.Provider> : null
}
