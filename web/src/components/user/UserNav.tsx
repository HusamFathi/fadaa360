import { CalendarCheck, House, type LucideIcon, UserRound } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { NavLink } from 'react-router'
import { cn } from '@/lib/utils'

type Item = { to: string; labelKey: string; icon: LucideIcon; end?: boolean }

// The places a normal user can go
export const USER_NAV: Item[] = [
  { to: '/app', labelKey: 'user.nav.home', icon: House, end: true },
  { to: '/app/bookings', labelKey: 'user.nav.bookings', icon: CalendarCheck },
  { to: '/app/profile', labelKey: 'user.nav.profile', icon: UserRound },
]

// Phone: a bar fixed to the bottom of the screen, one tab per place
export function BottomNav() {
  const { t } = useTranslation()
  return (
    <nav
      aria-label={t('user.nav.label')}
      className="fixed inset-x-0 bottom-0 z-20 border-t bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
    >
      <ul className="grid grid-cols-3">
        {USER_NAV.map(({ to, labelKey, icon: Icon, end }) => (
          <li key={to}>
            <NavLink
              to={to}
              end={end}
              className="group flex flex-col items-center gap-1 px-3 pt-2 pb-2.5 text-xs font-medium text-muted-foreground outline-none aria-[current=page]:text-foreground focus-visible:bg-muted"
            >
              <span className="flex h-8 w-16 items-center justify-center rounded-full transition-colors group-aria-[current=page]:bg-accent group-aria-[current=page]:text-accent-foreground">
                <Icon className="size-5" aria-hidden />
              </span>
              {t(labelKey)}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}

// Large screens: a narrow rail down the side, icon over label. The parts above and below it are passed in.
export function NavRail({
  top,
  action,
  bottom,
  className,
}: {
  top?: React.ReactNode
  // The rail's main action (like a floating button), shown between the logo and the links
  action?: React.ReactNode
  bottom?: React.ReactNode
  className?: string
}) {
  const { t } = useTranslation()
  return (
    <aside
      className={cn(
        'sticky top-0 hidden h-svh w-22 shrink-0 flex-col items-center gap-6 border-e bg-background py-5 md:flex',
        className,
      )}
    >
      {top}
      {action}
      <nav aria-label={t('user.nav.label')} className="flex-1">
        <ul className="flex flex-col gap-3">
          {USER_NAV.map(({ to, labelKey, icon: Icon, end }) => (
            <li key={to}>
              <NavLink
                to={to}
                end={end}
                className="group flex w-18 flex-col items-center gap-1 rounded-lg py-1 text-xs font-medium text-muted-foreground outline-none hover:text-foreground aria-[current=page]:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <span className="flex h-8 w-14 items-center justify-center rounded-full transition-colors group-hover:bg-muted group-aria-[current=page]:bg-accent group-aria-[current=page]:text-accent-foreground">
                  <Icon className="size-5" aria-hidden />
                </span>
                {t(labelKey)}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
      <div className="flex flex-col items-center gap-2">{bottom}</div>
    </aside>
  )
}
