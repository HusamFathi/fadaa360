import { Palette } from 'lucide-react'
import { useTheme } from 'next-themes'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'

// Cycles through the themes: "caramel" (the original warm one), "tanmia" (white with the logo red), then "dark"
const ORDER = ['caramel', 'tanmia', 'dark'] as const
export function ThemeToggle() {
  const { t } = useTranslation()
  const { theme, setTheme } = useTheme()
  const next = ORDER[(ORDER.indexOf(theme as (typeof ORDER)[number]) + 1) % ORDER.length]
  const label = t('theme.switchTo', { name: t(`theme.${next}`) })
  return (
    <Button variant="ghost" size="icon-sm" aria-label={label} title={label} onClick={() => setTheme(next)}>
      <Palette />
    </Button>
  )
}
