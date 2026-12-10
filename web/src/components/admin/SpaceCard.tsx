import { ImageOff, Users } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardFooter } from '@/components/ui/card'
import { Switch } from '@/components/ui/switch'

export type SpaceChip = { label: string; variant: 'secondary' | 'outline' }

type Props = {
  image?: string
  name: string
  subtitle: string
  // Seats in total, shown in the corner badge
  count: number
  chips: SpaceChip[]
  // One short line: opening hours, price, and so on
  meta: string[]
  active: boolean
  busy: boolean
  switchLabel: string
  onToggle: (active: boolean) => void
  onEdit: () => void
}

// One space as a card. The card grows with its content; the grid (auto-rows-fr) makes every card as tall
// as the tallest one, so rooms and shared spaces line up.
export function SpaceCard({
  image,
  name,
  subtitle,
  count,
  chips,
  meta,
  active,
  busy,
  switchLabel,
  onToggle,
  onEdit,
}: Props) {
  const { t } = useTranslation()
  const metaLines = meta.filter(Boolean)

  return (
    <Card className={`h-full gap-0 pt-0 ${active ? '' : 'opacity-60'}`}>
      <div className="h-44 shrink-0 bg-muted">
        {image ? (
          <img src={image} alt="" loading="lazy" className="size-full object-cover" />
        ) : (
          <div className="flex size-full items-center justify-center text-muted-foreground">
            <ImageOff className="size-8" aria-hidden />
          </div>
        )}
      </div>

      <CardContent className="flex flex-1 flex-col gap-2 pt-3">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h2 className="truncate font-semibold" title={name}>
              {name}
            </h2>
            <p className="truncate text-sm text-muted-foreground" title={subtitle}>
              {subtitle}
            </p>
          </div>
          <Badge variant="secondary" className="shrink-0 gap-1" dir="ltr">
            <Users className="size-3" aria-hidden />
            {count}
          </Badge>
        </div>

        <div className="flex flex-wrap content-start gap-1">
          {chips.map((chip) => (
            <Badge key={chip.label} variant={chip.variant}>
              {chip.label}
            </Badge>
          ))}
        </div>

        <ul className="mt-auto space-y-1 text-sm font-medium">
          {metaLines.length === 0 && <li>—</li>}
          {metaLines.map((line) => (
            <li key={line} className="truncate" title={line}>
              {line}
            </li>
          ))}
        </ul>
      </CardContent>

      <CardFooter className="shrink-0 justify-between">
        <Switch checked={active} aria-label={switchLabel} disabled={busy} onCheckedChange={onToggle} />
        <Button variant="outline" size="sm" onClick={onEdit}>
          {t('admin.spaces.edit')}
        </Button>
      </CardFooter>
    </Card>
  )
}
