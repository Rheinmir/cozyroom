import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import en from './en.json'
import vi from './vi.json'

export type Lang = 'vi' | 'en'
const KEY = 'app-language'
const saved = (): Lang => { try { return localStorage.getItem(KEY) === 'en' ? 'en' : 'vi' } catch { return 'vi' } }

i18n.use(initReactI18next).init({
  resources: {
    en: { translation: en },
    vi: { translation: vi },
  },
  lng: saved(),
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
})

// FE-I03: <html lang> follows the UI language, so VoiceOver reads Vietnamese with a Vietnamese voice
// and the browser does not offer to "translate from English". index.html sets it before first paint.
const syncHtmlLang = (l: string) => { document.documentElement.lang = l === 'en' ? 'en' : 'vi' }
syncHtmlLang(i18n.language)
i18n.on('languageChanged', syncHtmlLang)

/** Switch the UI language and remember it (same localStorage key as before). */
export function setLanguage(l: Lang) {
  try { localStorage.setItem(KEY, l) } catch { /* private mode: not remembered */ }
  i18n.changeLanguage(l)
}

export default i18n
