import { Armchair, Clock, Layers, Sofa } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import { SpaceStatusBadge } from '@/components/user/SpaceStatusBadge'
import { useNow } from '@/hooks/use-now'
import { openState, seatsLeft, spaceStatus, startingPrice } from '@/lib/browseSpaces'
import { formatMoney, formatNumber } from '@/lib/format'
import type { SharedSpace } from '@/lib/sharedSpaces'
import { floorKey, imageUrl } from '@/lib/spaces'
import { cn } from '@/lib/utils'

// The picture of a space; a soft block with an icon when the 360 team has not added one yet
export function SpaceCover({ space, className }: { space: { images: string[] }; className?: string }) {
  const cover = space.images[0]
  return cover ? (
    <img src={imageUrl(cover)} alt="" loading="lazy" className={cn('size-full object-cover', className)} />
  ) : (
    <div
      className={cn(
        'flex size-full items-center justify-center bg-gradient-to-br from-accent to-muted text-accent-foreground',
        className,
      )}
    >
      <Armchair className="size-10 opacity-60" aria-hidden />
    </div>
  )
}

// One shared space: picture, name, where it is, how many seats and the price to start from
export function SpaceCard({ space, className }: { space: SharedSpace; className?: string }) {
  const { t, i18n } = useTranslation()
  const lang = i18n.language
  const hours = openState(space, useNow())
  const price = startingPrice(space)
  const floor = floorKey(space.floor)

  return (
    <Link
      to={`/app/spaces/${space.id}`}
      className={cn('group block rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-ring', className)}
    >
      <Card className="h-full gap-0 overflow-hidden py-0 transition-shadow group-hover:shadow-md">
        <div className="relative aspect-[16/10] overflow-hidden bg-muted">
          <SpaceCover space={space} className="transition-transform duration-300 group-hover:scale-105" />
          <SpaceStatusBadge status={spaceStatus(space)} className="absolute start-3 top-3 shadow-sm" />
        </div>
        <CardContent className="space-y-3 p-4">
          <div className="space-y-1">
            <h3 className="truncate font-semibold">{space.name}</h3>
            <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
              <Layers className="size-3.5 shrink-0" aria-hidden />
              {t(floor.key, { n: floor.n })}
            </p>
            <p
              className={cn('flex items-center gap-1.5 text-sm', hours.open ? 'text-success' : 'text-muted-foreground')}
            >
              <Clock className="size-3.5 shrink-0" aria-hidden />
              {t(hours.open ? 'user.spaces.openNow' : 'user.spaces.closedNow', { time: hours.time })}
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <Badge variant="secondary">
              <Sofa />
              {t(`admin.spaces.seatTypes.${space.seat_type}`)}
            </Badge>
            <Badge variant="outline">
              {t('user.spaces.seats', { formatted: formatNumber(seatsLeft(space), lang) })}
            </Badge>
          </div>
          <p className="text-sm">
            {price ? (
              <>
                <span className="text-muted-foreground">{t('user.spaces.from')} </span>
                <span className="font-semibold tabular-nums">{formatMoney(price.amount, lang)}</span>{' '}
                <span className="text-muted-foreground">
                  {t('admin.spaces.currencyShort')} / {t(`user.spaces.unit.${price.period}`)}
                </span>
              </>
            ) : (
              <span className="text-muted-foreground">{t('user.spaces.noPrice')}</span>
            )}
          </p>
        </CardContent>
      </Card>
    </Link>
  )
}
