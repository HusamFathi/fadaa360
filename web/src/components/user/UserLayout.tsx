import { LogOut, ShieldCheck } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useEffect } from 'react'
import { Link, Outlet, useNavigate } from 'react-router'
import logo from '@/assets/tanmia360-logo.jpg'
import { LangToggle } from '@/components/LangToggle'
import { ThemeToggle } from '@/components/ThemeToggle'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { ScanFab } from '@/components/user/ScanFab'
import { BottomNav, NavRail } from '@/components/user/UserNav'
import { useUser } from '@/components/user/RequireUser'
import { takePendingCheckIn } from '@/lib/doorCheckIn'
import { useAuth } from '@/lib/auth'
import { initials } from '@/lib/format'
import { setViewingAsAttendee } from '@/lib/viewMode'

function backToAdmin(navigate: (to: string) => void | Promise<void>) {
  setViewingAsAttendee(false)
  void navigate('/admin')
}

function AccountMenu({ side }: { side: 'top' | 'bottom' }) {
  const { t } = useTranslation()
  const { profile, user } = useUser()
  const { signOut, staff } = useAuth()
  const navigate = useNavigate()
  const name = profile?.full_name ?? ''
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="rounded-full" aria-label={name}>
          <Avatar className="size-8">
            <AvatarFallback>{initials(name)}</AvatarFallback>
          </Avatar>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" side={side} className="min-w-52">
        <DropdownMenuLabel className="font-normal">
          <p className="text-sm font-medium">{name}</p>
          <p className="text-xs text-muted-foreground" dir="ltr">
            {profile?.email || user.email || profile?.phone}
          </p>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {staff && (
          <DropdownMenuItem onSelect={() => backToAdmin(navigate)}>
            <ShieldCheck />
            {t('user.viewAs.back')}
          </DropdownMenuItem>
        )}
        <DropdownMenuItem onSelect={() => void signOut()}>
          <LogOut />
          {t('admin.signOut')}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

// The frame of the main screen: a plain page (no illustrated background).
// Phone: slim top bar + bottom navigation. Large screens: a navigation rail at the side.
export function UserLayout() {
  const { t } = useTranslation()
  const ctx = useUser()
  const navigate = useNavigate()
  const { staff } = useAuth()

  // Someone scanned the door QR with the phone camera while signed out: after signing in (or up),
  // the gate leaves the link here and we carry on to the check-in page
  useEffect(() => {
    const next = takePendingCheckIn()
    if (next) void navigate(next, { replace: true })
  }, [navigate])

  return (
    <div className="min-h-svh bg-muted/40 md:flex">
      <NavRail
        top={
          <Link to="/app" aria-label={t('app.name')}>
            <img src={logo} alt="" className="size-11 rounded-xl" />
          </Link>
        }
        action={<ScanFab variant="rail" />}
        bottom={
          <>
            <ThemeToggle />
            <LangToggle />
            <AccountMenu side="top" />
          </>
        }
      />

      <div className="flex min-h-svh min-w-0 flex-1 flex-col">
        {staff && (
          <div className="flex items-center justify-between gap-3 border-b bg-accent px-4 py-2 text-sm text-accent-foreground">
            <span>{t('user.viewAs.banner')}</span>
            <Button size="sm" variant="outline" onClick={() => backToAdmin(navigate)}>
              <ShieldCheck />
              {t('user.viewAs.back')}
            </Button>
          </div>
        )}
        <header className="sticky top-0 z-10 border-b bg-background/90 backdrop-blur md:hidden">
          <div className="flex h-14 items-center justify-between gap-4 px-4">
            <Link to="/app" className="flex items-center gap-2.5">
              <img src={logo} alt="" className="size-8 rounded-lg" />
              <span className="font-bold tracking-tight">{t('app.name')}</span>
            </Link>
            <div className="flex items-center gap-1">
              <ThemeToggle />
              <LangToggle />
              <AccountMenu side="bottom" />
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6 pb-28 md:px-8 md:py-8 md:pb-8">
          <Outlet context={ctx} />
        </main>

        <footer className="hidden py-6 text-center text-xs text-muted-foreground md:block">{t('auth.footer')}</footer>
      </div>

      <ScanFab variant="fab" />
      <BottomNav />
    </div>
  )
}
