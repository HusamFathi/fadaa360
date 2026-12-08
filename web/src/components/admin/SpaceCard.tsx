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

const MAX_CHIPS = 6

// One space as a card. Every card has the same height, so rooms and shared spaces line up in the grid:
// anything that does not fit is shortened ("+3") instead of making the card taller.
export function SpaceCard({ image, name, subtitle, count, chips, meta, active, busy, switchLabel, onToggle, onEdit }: Props) {
  const { t } = useTranslation()
  const shown = chips.slice(0, MAX_CHIPS)
  const hidden = chips.length - shown.length
  const metaText = meta.filter(Boolean).join(' · ')

  return (
    <Card className={`h-[26rem] gap-0 pt-0 ${active ? '' : 'opacity-60'}`}>
      <div className="h-44 shrink-0 bg-muted">
        {image ? (
          <img src={image} alt="" loading="lazy" className="size-full object-cover" />
        ) : (
          <div className="flex size-full items-center justify-center text-muted-foreground">
            <ImageOff className="size-8" aria-hidden />
          </div>
        )}
      </div>

      <CardContent className="flex min-h-0 flex-1 flex-col gap-2 pt-3">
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

        {/* Room for two rows of chips, no more */}
        <div className="flex h-[3.25rem] flex-wrap content-start gap-1 overflow-hidden">
          {shown.map((chip) => (
            <Badge key={chip.label} variant={chip.variant}>
              {chip.label}
            </Badge>
          ))}
          {hidden > 0 && <Badge variant="outline">+{hidden}</Badge>}
        </div>

        <p className="mt-auto truncate text-sm font-medium" title={metaText}>
          {metaText || '—'}
        </p>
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
