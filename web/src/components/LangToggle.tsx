import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'

export function LangToggle() {
  const { i18n } = useTranslation()
  const next = i18n.language === 'ar' ? 'en' : 'ar'
  return (
    <Button variant="ghost" size="sm" onClick={() => void i18n.changeLanguage(next)}>
      {next === 'ar' ? 'العربية' : 'English'}
    </Button>
  )
}
