import { Flame } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { SpaceCard } from '@/components/user/SpaceCard'
import { SwipeSlider } from '@/components/user/SwipeSlider'
import { Carousel, CarouselContent, CarouselItem, CarouselNext, CarouselPrevious } from '@/components/ui/carousel'
import { useIsMobile } from '@/hooks/use-mobile'
import type { SharedSpace } from '@/lib/sharedSpaces'

// The most popular spaces in a row. Phones use the Swiper slider (swipe, one card and a peek of the next);
// larger screens use the carousel with arrows.
export function PopularSpaces({ spaces }: { spaces: SharedSpace[] }) {
  const { t, i18n } = useTranslation()
  const dir = i18n.language === 'ar' ? 'rtl' : 'ltr'
  const isMobile = useIsMobile()

  return (
    <section className="space-y-3" aria-labelledby="popular-title">
      <div>
        <h2 id="popular-title" className="flex items-center gap-2 text-lg font-semibold">
          <Flame className="size-5 text-primary" aria-hidden />
          {t('user.spaces.popular')}
        </h2>
        <p className="text-sm text-muted-foreground">{t('user.spaces.popularHelp')}</p>
      </div>

      {isMobile ? (
        <SwipeSlider
          slidesPerView={1.15}
          items={spaces.map((space) => ({ key: space.id, node: <SpaceCard space={space} /> }))}
        />
      ) : (
        // key: the carousel is rebuilt when the language flips, so it reads in the right direction
        <Carousel key={dir} opts={{ align: 'start', direction: dir }} className="w-full">
          <CarouselContent className="-ms-3">
            {spaces.map((space) => (
              <CarouselItem key={space.id} className="basis-1/2 ps-3 lg:basis-1/3 xl:basis-1/4">
                <SpaceCard space={space} />
              </CarouselItem>
            ))}
          </CarouselContent>
          <CarouselPrevious className="start-2" />
          <CarouselNext className="end-2" />
        </Carousel>
      )}
    </section>
  )
}
