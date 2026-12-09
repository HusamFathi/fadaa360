import { useQuery } from '@tanstack/react-query'
import { Clock, Layers, Users } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { SpaceCover } from '@/components/user/SpaceCard'
import { formatMoney, formatNumber } from '@/lib/format'
import { listBookableRooms } from '@/lib/roomBookings'
import { floorKey, type Space } from '@/lib/spaces'

function RoomCard({ room }: { room: Space }) {
  const { t, i18n } = useTranslation()
  const lang = i18n.language
  const floor = floorKey(room.floor)
  const hourly = room.prices.find((p) => p.period === 'hour')?.amount
  const daily = room.prices.find((p) => p.period === 'day')?.amount

  return (
    <Link
      to={`/app/rooms/${room.id}`}
      className="group block rounded-xl outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      <Card className="h-full gap-0 overflow-hidden py-0 transition-shadow group-hover:shadow-md">
        <div className="aspect-[16/10] overflow-hidden bg-muted">
          <SpaceCover space={room} className="transition-transform duration-300 group-hover:scale-105" />
        </div>
        <CardContent className="space-y-3 p-4">
          <div className="space-y-1">
            <h3 className="truncate font-semibold">{room.name}</h3>
            <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
              <Layers className="size-3.5 shrink-0" aria-hidden />
              {t(floor.key, { n: floor.n })}
            </p>
            {room.opens_at && room.closes_at && (
              <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
                <Clock className="size-3.5 shrink-0" aria-hidden />
                <span dir="ltr">
                  {room.opens_at} – {room.closes_at}
                </span>
              </p>
            )}
          </div>
          <div className="flex flex-wrap gap-1.5">
            <Badge variant="secondary">{t(`admin.spaces.kinds.${room.kind}`)}</Badge>
            <Badge variant="outline">
              <Users />
              {t('user.rooms.capacity', { formatted: formatNumber(room.capacity, lang) })}
            </Badge>
          </div>
          <p className="space-x-2 text-sm rtl:space-x-reverse">
            {hourly !== undefined && (
              <span>
                <span className="font-semibold tabular-nums">{formatMoney(hourly, lang)}</span>{' '}
                <span className="text-muted-foreground">
                  {t('admin.spaces.currencyShort')} / {t('user.spaces.unit.hour')}
                </span>
              </span>
            )}
            {daily !== undefined && (
              <span>
                <span className="font-semibold tabular-nums">{formatMoney(daily, lang)}</span>{' '}
                <span className="text-muted-foreground">
                  {t('admin.spaces.currencyShort')} / {t('user.spaces.unit.day')}
                </span>
              </span>
            )}
          </p>
        </CardContent>
      </Card>
    </Link>
  )
}

// Rooms and meeting rooms an organization can book
export default function UserRooms() {
  const { t } = useTranslation()
  const rooms = useQuery({ queryKey: ['bookable-rooms'], queryFn: listBookableRooms })

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{t('user.rooms.title')}</h1>
        <p className="text-muted-foreground">{t('user.rooms.subtitle')}</p>
      </div>

      {rooms.isPending ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-72 rounded-xl" />
          ))}
        </div>
      ) : rooms.isError ? (
        <p className="text-sm text-destructive">{t('user.home.loadError')}</p>
      ) : rooms.data.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t('user.rooms.empty')}</p>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {rooms.data.map((room) => (
            <li key={room.id}>
              <RoomCard room={room} />
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
