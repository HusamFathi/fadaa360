import { useQuery } from '@tanstack/react-query'
import { Armchair, ChevronLeft, Clock, Layers, Sofa } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link, useParams } from 'react-router'
import { ChairPicker } from '@/components/user/ChairPicker'
import { SpaceCover } from '@/components/user/SpaceCard'
import { SpaceStatusBadge } from '@/components/user/SpaceStatusBadge'
import { SwipeSlider } from '@/components/user/SwipeSlider'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Carousel, CarouselContent, CarouselItem, CarouselNext, CarouselPrevious } from '@/components/ui/carousel'
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { Skeleton } from '@/components/ui/skeleton'
import { useIsMobile } from '@/hooks/use-mobile'
import { listAvailableSpaces, spaceStatus } from '@/lib/browseSpaces'
import { formatNumber } from '@/lib/format'
import { floorKey, imageUrl } from '@/lib/spaces'

// One shared space: pictures, what it has, opening hours, and the chair picker
export default function UserSpace() {
  const { t, i18n } = useTranslation()
  const lang = i18n.language
  const dir = lang === 'ar' ? 'rtl' : 'ltr'
  const { id } = useParams()
  const isMobile = useIsMobile()
  const spaces = useQuery({ queryKey: ['available-spaces'], queryFn: listAvailableSpaces })
  const space = spaces.data?.find((s) => s.id === id)

  const back = (
    <Button asChild variant="ghost" size="sm" className="-ms-2">
      <Link to="/app">
        <ChevronLeft className="rtl:rotate-180" />
        {t('user.spaces.back')}
      </Link>
    </Button>
  )

  if (spaces.isPending) {
    return (
      <div className="space-y-4">
        {back}
        <Skeleton className="aspect-[16/9] w-full rounded-xl" />
        <Skeleton className="h-8 w-1/2" />
      </div>
    )
  }

  if (spaces.isError || !space) {
    return (
      <div className="space-y-4">
        {back}
        <Empty className="border border-dashed">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Armchair />
            </EmptyMedia>
            <EmptyTitle>{t(spaces.isError ? 'user.home.loadError' : 'user.spaces.notFound')}</EmptyTitle>
            {!spaces.isError && <EmptyDescription>{t('user.spaces.notFoundHelp')}</EmptyDescription>}
          </EmptyHeader>
        </Empty>
      </div>
    )
  }

  const floor = floorKey(space.floor)

  return (
    <div className="space-y-6">
      {back}

      <div className="grid items-start gap-6 lg:grid-cols-[3fr_2fr]">
        <div className="space-y-5">
          {space.images.length > 1 && isMobile ? (
            <SwipeSlider
              dots="inside"
              spaceBetween={8}
              items={space.images.map((path) => ({
                key: path,
                node: (
                  <div className="aspect-[16/9] overflow-hidden rounded-xl bg-muted">
                    <img src={imageUrl(path)} alt="" className="size-full object-cover" />
                  </div>
                ),
              }))}
            />
          ) : space.images.length > 1 ? (
            <Carousel key={dir} opts={{ direction: dir }} className="w-full">
              <CarouselContent>
                {space.images.map((path) => (
                  <CarouselItem key={path}>
                    <div className="aspect-[16/9] overflow-hidden rounded-xl bg-muted">
                      <img src={imageUrl(path)} alt="" className="size-full object-cover" />
                    </div>
                  </CarouselItem>
                ))}
              </CarouselContent>
              <CarouselPrevious className="start-2" />
              <CarouselNext className="end-2" />
            </Carousel>
          ) : (
            <div className="aspect-[16/9] overflow-hidden rounded-xl bg-muted">
              <SpaceCover space={space} />
            </div>
          )}

          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <h1 className="text-2xl font-bold tracking-tight">{space.name}</h1>
              <SpaceStatusBadge status={spaceStatus(space)} />
            </div>
            <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
              <span className="flex items-center gap-1.5">
                <Layers className="size-4" aria-hidden />
                {t(floor.key, { n: floor.n })}
              </span>
              <span aria-hidden>·</span>
              <span className="flex items-center gap-1.5">
                <Clock className="size-4" aria-hidden />
                <span dir="ltr">
                  {space.opens_at} – {space.closes_at}
                </span>
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              <Badge variant="secondary">
                <Sofa />
                {t(`admin.spaces.seatTypes.${space.seat_type}`)}
              </Badge>
              <Badge variant="outline">
                {t('user.spaces.seats', { formatted: formatNumber(space.seat_count, lang) })}
              </Badge>
            </div>
            <p className="text-sm text-muted-foreground">{t(`admin.spaces.seatTypesHelp.${space.seat_type}`)}</p>
          </div>

          {space.amenities.length > 0 && (
            <section className="space-y-2">
              <h2 className="font-semibold">{t('user.spaces.includes')}</h2>
              <ul className="flex flex-wrap gap-2">
                {space.amenities.map((a) => (
                  <li key={a}>
                    <Badge variant="outline">{t(`admin.spaces.amenity.${a}`, { defaultValue: a })}</Badge>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        <div className="lg:sticky lg:top-6">
          <ChairPicker key={space.id} space={space} />
        </div>
      </div>
    </div>
  )
}
