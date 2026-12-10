import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'
import ar from './locales/ar.json'
import en from './locales/en.json'

const saved = localStorage.getItem('lang')

void i18n.use(initReactI18next).init({
  resources: { ar: { translation: ar }, en: { translation: en } },
  lng: saved === 'en' ? 'en' : 'ar',
  fallbackLng: 'ar',
  interpolation: { escapeValue: false },
})

// Arabic is right to left; keep <html> in step with the language
function applyDirection(lang: string) {
  document.documentElement.lang = lang
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr'
}
applyDirection(i18n.language)
i18n.on('languageChanged', (lang) => {
  localStorage.setItem('lang', lang)
  applyDirection(lang)
})

export default i18n
