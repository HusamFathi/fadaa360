import { useState } from "react"
import { cn } from "@/lib/utils"

export type AccordionImage = {
  id: string | number
  title: string
  imageUrl: string
  /** CSS object-position, to keep the subject in frame when the panel is narrow */
  imagePosition?: string
}

type InteractiveImageAccordionProps = {
  items: AccordionImage[]
  /** Index of the panel that starts open */
  defaultIndex?: number
  className?: string
}

// A row of photo panels: the hovered, focused or tapped one opens wide and the others fold into slim strips.
// Widths use flex-grow instead of fixed pixels, so it fits any column and flips by itself in right-to-left.
export function InteractiveImageAccordion({
  items,
  defaultIndex = 0,
  className,
}: InteractiveImageAccordionProps) {
  const [activeIndex, setActiveIndex] = useState(defaultIndex)

  return (
    <div className={cn("flex h-[340px] w-full gap-2 sm:h-[440px] sm:gap-3 lg:h-[580px]", className)}>
      {items.map((item, index) => {
        const isActive = index === activeIndex
        return (
          <button
            key={item.id}
            type="button"
            aria-expanded={isActive}
            onMouseEnter={() => setActiveIndex(index)}
            onFocus={() => setActiveIndex(index)}
            onClick={() => setActiveIndex(index)}
            className={cn(
              "relative min-w-0 basis-0 cursor-pointer overflow-hidden rounded-2xl text-start outline-none",
              "transition-[flex-grow] duration-700 ease-in-out motion-reduce:transition-none",
              "focus-visible:ring-3 focus-visible:ring-ring/60",
              isActive ? "grow-[6]" : "grow",
            )}
          >
            <img
              src={item.imageUrl}
              alt=""
              loading={index === defaultIndex ? "eager" : "lazy"}
              className="absolute inset-0 size-full object-cover"
              style={{ objectPosition: item.imagePosition }}
            />
            {/* Fade from the bottom so the caption stays readable on any photo */}
            <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-black/10" />

            <span
              className={cn(
                "absolute whitespace-nowrap text-base font-bold text-white transition-all duration-500 ease-in-out motion-reduce:transition-none sm:text-lg",
                isActive
                  ? "inset-x-5 bottom-5"
                  : "inset-x-0 top-6 mx-auto w-fit opacity-90 [direction:ltr] [writing-mode:vertical-rl]",
              )}
            >
              {item.title}
            </span>
          </button>
        )
      })}
    </div>
  )
}

export default InteractiveImageAccordion
