import { useQuery } from '@tanstack/react-query'
import { ArrowRight, Building2, Clock, Layers, Lightbulb, Users } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Carousel, CarouselContent, CarouselItem, CarouselNext, CarouselPrevious } from '@/components/ui/carousel'
import { Skeleton } from '@/components/ui/skeleton'
import { SpaceCover } from '@/components/user/SpaceCard'
import { SpaceStatusBadge } from '@/components/user/SpaceStatusBadge'
import { SwipeSlider } from '@/components/user/SwipeSlider'
import { useIsMobile } from '@/hooks/use-mobile'
import { offeredPeriods, spaceStatus } from '@/lib/browseSpaces'
import { formatMoney, formatNumber } from '@/lib/format'
import { listSharedSpaces, type SharedSpace } from '@/lib/sharedSpaces'
import { floorKey, listSpaces, PERIODS, type Period, type Space } from '@/lib/spaces'

// The Book button on every card sends visitors to the sign-up page (the sign-in page is one link away from it)
const BOOK_TO = '/signup'

// How many extras to name on a card before "+n more"
const MAX_AMENITIES = 4

// ---------------------------------------------------------------- who each space fits

// Rooms: meeting rooms are for small groups; a big room is for events; the rest are for workshops and trainings
function roomFit(room: Space): 'meeting' | 'training' | 'large' {
  if (room.kind === 'meeting_room') return 'meeting'
  return room.capacity >= 25 ? 'large' : 'training'
}

// ---------------------------------------------------------------- pieces of a card

function Facts({ items }: { items: { icon: typeof Users; text: string }[] }) {
  return (
    <ul className="space-y-1.5 text-sm text-muted-foreground">
      {items.map(({ icon: Icon, text }) => (
        <li key={text} className="flex items-center gap-2">
          <Icon className="size-4 shrink-0" aria-hidden />
          {text}
        </li>
      ))}
    </ul>
  )
}

// "Best for": the plain-words reason to pick this space
function Fit({ text }: { text: string }) {
  const { t } = useTranslation()
  return (
    <div className="flex gap-2 rounded-lg bg-accent/60 p-3 text-sm text-accent-foreground">
      <Lightbulb className="mt-0.5 size-4 shrink-0" aria-hidden />
      <p>
        <span className="font-semibold">{t('landing.pricing.fit.label')}: </span>
        {text}
      </p>
    </div>
  )
}

function Amenities({ names }: { names: string[] }) {
  const { t, i18n } = useTranslation()
  const shown = names.slice(0, MAX_AMENITIES)
  const rest = names.length - shown.length
  return (
    <div className="flex flex-wrap gap-1.5">
      {shown.map((a) => (
        <Badge key={a} variant="outline">
          {t(`admin.spaces.amenity.${a}`, { defaultValue: a })}
        </Badge>
      ))}
      {rest > 0 && <Badge variant="outline">+{formatNumber(rest, i18n.language)}</Badge>}
    </div>
  )
}

// One line per period the space offers: 40 د.ل / hour
function PriceList({ prices }: { prices: Partial<Record<Period, number>> }) {
  const { t, i18n } = useTranslation()
  const rows = PERIODS.filter((p) => prices[p] !== undefined)
  if (rows.length === 0) return <p className="text-sm text-muted-foreground">{t('user.spaces.noPrice')}</p>
  return (
    <dl className="divide-y rounded-lg border">
      {rows.map((p) => (
        <div key={p} className="flex items-baseline justify-between gap-3 px-3 py-2">
          <dt className="text-sm text-muted-foreground">{t(`landing.pricing.per.${p}`)}</dt>
          <dd className="tabular-nums">
            <span className="text-lg font-bold">{formatMoney(prices[p]!, i18n.language)}</span>{' '}
            <span className="text-sm text-muted-foreground">{t('admin.spaces.currencyShort')}</span>
          </dd>
        </div>
      ))}
    </dl>
  )
}

// ---------------------------------------------------------------- the two cards

function RoomCard({ room }: { room: Space }) {
  const { t, i18n } = useTranslation()
  const lang = i18n.language
  const floor = floorKey(room.floor)
  const prices = Object.fromEntries(room.prices.map((p) => [p.period, p.amount])) as Partial<Record<Period, number>>
  const hours =
    room.opens_at && room.closes_at ? t('landing.pricing.hours', { from: room.opens_at, to: room.closes_at }) : ''

  const facts = [
    { icon: Users, text: t('landing.pricing.people', { formatted: formatNumber(room.capacity, lang) }) },
    { icon: Layers, text: t(floor.key, { n: floor.n }) },
    ...(hours ? [{ icon: Clock, text: hours }] : []),
  ]

  return (
    <Card className="h-full gap-0 overflow-hidden py-0">
      <div className="relative h-48 overflow-hidden bg-muted">
        <SpaceCover space={room} />
        <Badge variant="secondary" className="absolute start-3 top-3 shadow-sm">
          <Building2 />
          {t(`admin.spaces.kinds.${room.kind}`)}
        </Badge>
      </div>
      <CardContent className="flex flex-1 flex-col gap-4 p-4">
        <h3 className="text-lg font-semibold">{room.name}</h3>
        <Fit text={t(`landing.pricing.fit.room.${roomFit(room)}`)} />
        <Facts items={facts} />
        <Amenities names={room.amenities} />
        <div className="mt-auto space-y-3">
          <PriceList prices={prices} />
          {room.min_hours_per_day && room.min_hours_per_day > 1 && (
            <p className="text-xs text-muted-foreground">
              {t('landing.pricing.minHours', { formatted: formatNumber(room.min_hours_per_day, lang) })}
            </p>
          )}
          <Button className="w-full" asChild>
            <Link to={BOOK_TO}>
              {t('landing.pricing.bookRoom')}
              <ArrowRight data-icon="inline-end" className="rtl:rotate-180" />
            </Link>
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}

function SeatCard({ space }: { space: SharedSpace }) {
  const { t, i18n } = useTranslation()
  const lang = i18n.language
  const floor = floorKey(space.floor)

  const facts = [
    { icon: Users, text: t('user.spaces.seats', { formatted: formatNumber(space.seat_count, lang) }) },
    { icon: Layers, text: t(floor.key, { n: floor.n }) },
    { icon: Clock, text: t('landing.pricing.hours', { from: space.opens_at, to: space.closes_at }) },
  ]

  return (
    <Card className="h-full gap-0 overflow-hidden py-0">
      <div className="relative h-48 overflow-hidden bg-muted">
        <SpaceCover space={space} />
        <SpaceStatusBadge status={spaceStatus(space)} className="absolute start-3 top-3 shadow-sm" />
      </div>
      <CardContent className="flex flex-1 flex-col gap-4 p-4">
        <div className="space-y-1.5">
          <h3 className="text-lg font-semibold">{space.name}</h3>
          <Badge variant="secondary">{t(`admin.spaces.seatTypes.${space.seat_type}`)}</Badge>
        </div>
        <Fit text={t(`landing.pricing.fit.seat.${space.seat_type}`)} />
        <Facts items={facts} />
        <Amenities names={space.amenities} />
        <div className="mt-auto space-y-3">
          <PriceList prices={space.prices} />
          <Button className="w-full" asChild>
            <Link to={BOOK_TO}>
              {t('landing.pricing.bookSeat')}
              <ArrowRight data-icon="inline-end" className="rtl:rotate-180" />
            </Link>
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}

// ---------------------------------------------------------------- the carousel and the section

// Phones swipe (one card and a peek of the next); larger screens use the carousel with arrows
function CardCarousel({ items }: { items: { key: string; node: React.ReactNode }[] }) {
  const { i18n } = useTranslation()
  const dir = i18n.language === 'ar' ? 'rtl' : 'ltr'
  const isMobile = useIsMobile()

  if (isMobile) return <SwipeSlider slidesPerView={1.1} items={items} />
  return (
    // key: rebuilt when the language flips, so it reads in the right direction
    <Carousel key={dir} opts={{ align: 'start', direction: dir }} className="w-full">
      <CarouselContent className="-ms-4">
        {items.map((item) => (
          <CarouselItem key={item.key} className="basis-1/2 ps-4 lg:basis-1/3">
            {item.node}
          </CarouselItem>
        ))}
      </CarouselContent>
      <CarouselPrevious className="start-2 inset-y-auto top-20 my-0" />
      <CarouselNext className="end-2 inset-y-auto top-20 my-0" />
    </Carousel>
  )
}

function Group({
  id,
  title,
  help,
  loading,
  items,
}: {
  id: string
  title: string
  help: string
  loading: boolean
  items: { key: string; node: React.ReactNode }[]
}) {
  // Nothing to show (none switched on, or they could not be loaded): leave the whole group out
  if (!loading && items.length === 0) return null
  return (
    <div className="space-y-5" role="group" aria-labelledby={id}>
      <div>
        <h3 id={id} className="text-xl font-semibold tracking-tight">
          {title}
        </h3>
        <p className="mt-1 max-w-2xl text-muted-foreground">{help}</p>
      </div>
      {loading ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          <Skeleton className="h-[26rem] rounded-xl" />
          <Skeleton className="hidden h-[26rem] rounded-xl md:block" />
          <Skeleton className="hidden h-[26rem] rounded-xl lg:block" />
        </div>
      ) : (
        <CardCarousel items={items} />
      )}
    </div>
  )
}

// The prices of everything people can book: rooms for organizations, then seats for individuals.
// The spaces and prices come straight from the database (visitors can read the active ones).
export function SpacePricing() {
  const { t } = useTranslation()
  const rooms = useQuery({ queryKey: ['landing-rooms'], queryFn: listSpaces, staleTime: 5 * 60_000 })
  const shared = useQuery({ queryKey: ['landing-shared'], queryFn: listSharedSpaces, staleTime: 5 * 60_000 })

  // Only what can be booked: active, and with at least one price
  const roomItems = (rooms.data ?? [])
    .filter((r) => r.active && r.rentable_to === 'org_only' && r.prices.length > 0)
    .map((r) => ({ key: r.id, node: <RoomCard room={r} /> }))
  const seatItems = (shared.data ?? [])
    .filter((s) => s.active && offeredPeriods(s).length > 0)
    .map((s) => ({ key: s.id, node: <SeatCard space={s} /> }))

  const loading = rooms.isPending || shared.isPending
  if (!loading && roomItems.length === 0 && seatItems.length === 0) return null

  return (
    <section id="pricing" className="mt-16 scroll-mt-6 space-y-12 md:mt-24" aria-labelledby="pricing-title">
      <div className="text-center">
        <h2 id="pricing-title" className="text-3xl font-bold tracking-tight md:text-4xl">
          {t('landing.pricing.title')}
        </h2>
        <p className="mx-auto mt-3 max-w-2xl text-lg text-muted-foreground">{t('landing.pricing.subtitle')}</p>
      </div>

      <Group
        id="pricing-rooms"
        title={t('landing.pricing.rooms.title')}
        help={t('landing.pricing.rooms.help')}
        loading={rooms.isPending}
        items={roomItems}
      />
      <Group
        id="pricing-seats"
        title={t('landing.pricing.seats.title')}
        help={t('landing.pricing.seats.help')}
        loading={shared.isPending}
        items={seatItems}
      />
    </section>
  )
}
