import { createContext, useContext, useMemo } from 'react'
import i18n from '../i18n/i18n'

/** A form speaks its own language, whatever language the app of the person reading it is in. */
export const FormLang = createContext<'vi' | 'en'>('vi')
export function useFT() {
  const lang = useContext(FormLang)
  return useMemo(() => i18n.getFixedT(lang), [lang])
}
