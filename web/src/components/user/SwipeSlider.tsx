import { Pagination } from 'swiper/modules'
import { Swiper, SwiperSlide } from 'swiper/react'
import 'swiper/css'
import 'swiper/css/pagination'
import { useTranslation } from 'react-i18next'
import { cn } from '@/lib/utils'

type Props = {
  items: { key: string; node: React.ReactNode }[]
  // How many slides show at once; a number with a fraction (1.15) lets the next one peek in
  slidesPerView?: number
  spaceBetween?: number
  // Dots on top of the slides (a picture gallery) or below them (a row of cards)
  dots?: 'inside' | 'below'
  className?: string
}

// The swipe slider for phones (Swiper). The page direction is read from the page, so it flips in Arabic.
export function SwipeSlider({ items, slidesPerView = 1, spaceBetween = 12, dots = 'below', className }: Props) {
  const { i18n } = useTranslation()
  const dir = i18n.language === 'ar' ? 'rtl' : 'ltr'

  return (
    // key: rebuilt when the language flips so the slides lay out in the right direction
    <Swiper
      key={dir}
      dir={dir}
      modules={[Pagination]}
      slidesPerView={slidesPerView}
      spaceBetween={spaceBetween}
      pagination={{ clickable: true }}
      className={cn(
        '[--swiper-theme-color:var(--color-primary)] [--swiper-pagination-bullet-inactive-opacity:0.35]',
        dots === 'below' ? 'pb-8 [--swiper-pagination-bottom:0px]' : '[--swiper-pagination-bottom:10px]',
        className,
      )}
    >
      {items.map((item) => (
        // h-auto: Swiper gives slides the height of the tallest one, so cards line up
        <SwiperSlide key={item.key} className="h-auto">
          {item.node}
        </SwiperSlide>
      ))}
    </Swiper>
  )
}
