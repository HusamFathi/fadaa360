import { Palette } from 'lucide-react'
import { useTheme } from 'next-themes'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'

// Switches between the two themes, "tanmia-light" and "tanmia-dark". Until it is pressed, the theme follows the
// visitor's system setting (light by default).
export function ThemeToggle() {
  const { t } = useTranslation()
  const { resolvedTheme, setTheme } = useTheme()
  const next = resolvedTheme === 'dark' ? 'light' : 'dark'
  const label = t('theme.switchTo', { name: t(`theme.${next}`) })
  return (
    <Button variant="ghost" size="icon-sm" aria-label={label} title={label} onClick={() => setTheme(next)}>
      <Palette />
    </Button>
  )
}
