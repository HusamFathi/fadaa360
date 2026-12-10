import { Palette } from 'lucide-react'
import { useTheme } from 'next-themes'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'

// Switches between the two light themes: "caramel" (the original warm one) and "tanmia" (white with the logo red)
export function ThemeToggle() {
  const { t } = useTranslation()
  const { theme, setTheme } = useTheme()
  const next = theme === 'tanmia' ? 'caramel' : 'tanmia'
  const label = t('theme.switchTo', { name: t(`theme.${next}`) })
  return (
    <Button variant="ghost" size="icon-sm" aria-label={label} title={label} onClick={() => setTheme(next)}>
      <Palette />
    </Button>
  )
}
