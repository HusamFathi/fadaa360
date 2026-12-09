import { useQuery } from '@tanstack/react-query'
import { Armchair, CalendarDays, CalendarX2, Ticket } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { Skeleton } from '@/components/ui/skeleton'
import { MyOrgCard } from '@/components/user/MyOrgCard'
import { PopularSpaces } from '@/components/user/PopularSpaces'
import { useUser } from '@/components/user/RequireUser'
import { SpaceCard } from '@/components/user/SpaceCard'
import { listAvailableSpaces, popularSpaces } from '@/lib/browseSpaces'
import { formatDateTime } from '@/lib/format'
import { listMyRegistrations, listUpcomingSessions, type MyRegistration } from '@/lib/userHome'

const STATUS_VARIANT: Record<MyRegistration['status'], 'default' | 'secondary' | 'outline' | 'destructive'> = {
  invited: 'secondary',
  pending: 'outline',
  approved: 'default',
  rejected: 'destructive',
  cancelled: 'outline',
}

// The main screen of a normal user: what is coming up and their own registrations
export default function UserHome() {
  const { t, i18n } = useTranslation()
  const { profile } = useUser()
  // The gate only lets finished profiles in, so the profile is here
  const me = profile!

  const upcoming = useQuery({ queryKey: ['upcoming-sessions'], queryFn: listUpcomingSessions })
  const spaces = useQuery({ queryKey: ['available-spaces'], queryFn: listAvailableSpaces })
  const mine = useQuery({ queryKey: ['my-registrations', me.id], queryFn: () => listMyRegistrations(me.id) })

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{t('auth.account.welcome', { name: me.full_name })}</h1>
        <p className="text-muted-foreground">{t('user.home.subtitle')}</p>
      </div>

      <MyOrgCard />

      {/* Spaces people can book one seat at a time */}
      {spaces.isPending ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }, (_, i) => (
            <Skeleton key={i} className="h-64 w-full rounded-xl" />
          ))}
        </div>
      ) : spaces.isError ? (
        <p className="text-sm text-destructive">{t('user.home.loadError')}</p>
      ) : spaces.data.length === 0 ? (
        <Empty className="border border-dashed">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Armchair />
            </EmptyMedia>
            <EmptyTitle>{t('user.spaces.empty')}</EmptyTitle>
            <EmptyDescription>{t('user.spaces.emptyHelp')}</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <>
          <PopularSpaces spaces={popularSpaces(spaces.data)} />
          <section className="space-y-3" aria-labelledby="all-spaces-title">
            <div>
              <h2 id="all-spaces-title" className="text-lg font-semibold">
                {t('user.spaces.all')}
              </h2>
              <p className="text-sm text-muted-foreground">{t('user.spaces.allHelp')}</p>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {spaces.data.map((space) => (
                <SpaceCard key={space.id} space={space} />
              ))}
            </div>
          </section>
        </>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <CalendarDays className="size-4 text-primary" aria-hidden />
                {t('user.home.upcoming')}
              </CardTitle>
              <CardDescription>{t('user.home.upcomingHelp')}</CardDescription>
            </CardHeader>
            <CardContent>
              {upcoming.isPending ? (
                <div className="space-y-3">
                  <Skeleton className="h-12 w-full" />
                  <Skeleton className="h-12 w-full" />
                </div>
              ) : upcoming.isError ? (
                <p className="text-sm text-destructive">{t('user.home.loadError')}</p>
              ) : upcoming.data.length === 0 ? (
                <Empty className="border border-dashed">
                  <EmptyHeader>
                    <EmptyMedia variant="icon">
                      <CalendarX2 />
                    </EmptyMedia>
                    <EmptyTitle>{t('user.home.noSessions')}</EmptyTitle>
                    <EmptyDescription>{t('user.home.noSessionsHelp')}</EmptyDescription>
                  </EmptyHeader>
                </Empty>
              ) : (
                <ul className="divide-y">
                  {upcoming.data.map((s) => (
                    <li key={s.id} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                      <div className="min-w-0">
                        <p className="truncate font-medium">{s.title || s.programs?.name || t('user.home.session')}</p>
                        {s.title && s.programs?.name && (
                          <p className="truncate text-sm text-muted-foreground">{s.programs.name}</p>
                        )}
                        <p className="text-sm text-muted-foreground">{formatDateTime(s.starts_at, i18n.language)}</p>
                      </div>
                      {s.approval_required && <Badge variant="outline">{t('user.home.needsApproval')}</Badge>}
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Ticket className="size-4 text-primary" aria-hidden />
                {t('user.home.mine')}
              </CardTitle>
              <CardDescription>{t('user.home.mineHelp')}</CardDescription>
            </CardHeader>
            <CardContent>
              {mine.isPending ? (
                <Skeleton className="h-12 w-full" />
              ) : mine.isError ? (
                <p className="text-sm text-destructive">{t('user.home.loadError')}</p>
              ) : mine.data.length === 0 ? (
                <p className="text-sm text-muted-foreground">{t('user.home.noRegistrations')}</p>
              ) : (
                <ul className="divide-y">
                  {mine.data.map((r) => (
                    <li key={r.id} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                      <div className="min-w-0">
                        <p className="truncate font-medium">
                          {r.sessions?.title || r.sessions?.programs?.name || t('user.home.session')}
                        </p>
                        {r.sessions && (
                          <p className="text-sm text-muted-foreground">
                            {formatDateTime(r.sessions.starts_at, i18n.language)}
                          </p>
                        )}
                      </div>
                      <Badge variant={STATUS_VARIANT[r.status]}>{t(`user.home.status.${r.status}`)}</Badge>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
      </div>
    </div>
  )
}
