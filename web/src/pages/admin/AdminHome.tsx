import { useQuery } from '@tanstack/react-query'
import { Banknote, Building2, CalendarCheck, CircleCheck, DoorOpen, TriangleAlert, UserCog, Users } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from 'recharts'
import { activityText } from '@/components/admin/activity'
import { BreakdownList } from '@/components/admin/BreakdownList'
import { KpiCard } from '@/components/admin/KpiCard'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { type ChartConfig, ChartContainer, ChartTooltip, ChartTooltipContent } from '@/components/ui/chart'
import { Skeleton } from '@/components/ui/skeleton'
import { loadOverview, type Overview } from '@/lib/adminOverview'
import { useAuth } from '@/lib/auth'
import { formatDate, formatDateTime, formatNumber } from '@/lib/format'

const BOOKING_STATUSES = ['pending_payment', 'pending_approval', 'approved', 'rejected', 'cancelled'] as const

// The admin lands here: platform totals, what needs attention, and the latest changes.
// Other roles get a short welcome until their own pages are built.
export default function AdminHome() {
  const { t } = useTranslation()
  const { staff } = useAuth()

  if (staff?.team_role !== 'admin') {
    return (
      <div className="space-y-2">
        <h1 className="text-2xl font-bold">{t('admin.nav.overview')}</h1>
        {staff && <p className="text-muted-foreground">{t('admin.home.welcome', { name: staff.full_name })}</p>}
      </div>
    )
  }
  return <Overview name={staff.full_name} />
}

function Overview({ name }: { name: string }) {
  const { t, i18n } = useTranslation()
  const lang = i18n.language
  const query = useQuery({ queryKey: ['admin_overview'], queryFn: loadOverview, refetchInterval: 60_000 })
  const o = query.data
  const num = (n: number) => formatNumber(n, lang)

  const chartConfig = { n: { label: t('admin.overview.newUsers'), color: 'var(--primary)' } } satisfies ChartConfig

  const attention = o ? attentionItems(o) : []

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">{t('admin.nav.overview')}</h1>
        <p className="text-muted-foreground">{t('admin.home.welcome', { name })}</p>
      </div>

      {query.isError && (
        <Alert variant="destructive">
          <AlertDescription className="flex items-center justify-between gap-2">
            {t('admin.overview.error')}
            <Button variant="outline" size="sm" onClick={() => void query.refetch()}>
              {t('admin.overview.retry')}
            </Button>
          </AlertDescription>
        </Alert>
      )}

      {/* Needs attention */}
      {o && (
        <section aria-label={t('admin.overview.attention')} className="space-y-2">
          {attention.length === 0 ? (
            <Alert>
              <CircleCheck />
              <AlertTitle>{t('admin.overview.allClear')}</AlertTitle>
            </Alert>
          ) : (
            <Alert>
              <TriangleAlert />
              <AlertTitle>{t('admin.overview.attention')}</AlertTitle>
              <AlertDescription>
                <ul className="space-y-1">
                  {attention.map((item) => (
                    <li key={item.key} className="flex flex-wrap items-center gap-x-3">
                      <span>{t(`admin.overview.attentionItem.${item.key}`, { count: item.count })}</span>
                      {item.to && (
                        <Link to={item.to} className="font-medium underline underline-offset-4">
                          {t('admin.overview.open')}
                        </Link>
                      )}
                    </li>
                  ))}
                </ul>
              </AlertDescription>
            </Alert>
          )}
        </section>
      )}

      {/* The numbers */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          loading={!o}
          icon={Users}
          to="/admin/users"
          label={t('admin.overview.users')}
          value={o && num(o.users.total)}
          hint={o && t('admin.overview.usersHint', { new: num(o.users.new_7d), account: num(o.users.with_account) })}
        />
        <KpiCard
          loading={!o}
          icon={Building2}
          to="/admin/organizations"
          label={t('admin.overview.orgs')}
          value={o && num(o.orgs.total)}
          hint={o && t('admin.overview.orgsHint', { pending: num(o.orgs.pending), verified: num(o.orgs.verified) })}
        />
        <KpiCard
          loading={!o}
          icon={DoorOpen}
          to="/admin/spaces"
          label={t('admin.overview.spaces')}
          value={o && num(o.spaces.rooms + o.spaces.shared)}
          hint={o && t('admin.overview.spacesHint', { rooms: num(o.spaces.rooms), shared: num(o.spaces.shared) })}
        />
        <KpiCard
          loading={!o}
          icon={DoorOpen}
          label={t('admin.overview.seats')}
          value={o && num(o.spaces.room_seats + o.spaces.shared_seats)}
          hint={
            o && t('admin.overview.seatsHint', { rooms: num(o.spaces.room_seats), shared: num(o.spaces.shared_seats) })
          }
        />
        <KpiCard
          loading={!o}
          icon={CalendarCheck}
          label={t('admin.overview.bookings')}
          value={o && num(o.bookings.total)}
          hint={
            o &&
            t('admin.overview.bookingsHint', { count: num(o.bookings.pending_approval + o.bookings.pending_payment) })
          }
        />
        <KpiCard
          loading={!o}
          icon={Banknote}
          label={t('admin.overview.revenue')}
          value={o && `${num(o.revenue.month)} ${t('admin.spaces.currencyShort')}`}
          hint={o && t('admin.overview.revenueHint', { total: num(o.revenue.total) })}
        />
        <KpiCard
          loading={!o}
          icon={UserCog}
          to="/admin/staff"
          label={t('admin.overview.staff')}
          value={o && num(o.staff.total)}
          hint={o && t('admin.overview.staffHint', { admins: num(o.staff.admin) })}
        />
        <KpiCard
          loading={!o}
          icon={CalendarCheck}
          label={t('admin.overview.sessions')}
          value={o && num(o.programs.upcoming_sessions)}
          hint={o && t('admin.overview.sessionsHint', { count: num(o.programs.check_ins_today) })}
        />
      </div>

      {/* New users per week, and who they are */}
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle>{t('admin.overview.signups')}</CardTitle>
            <CardDescription>{t('admin.overview.signupsHelp')}</CardDescription>
          </CardHeader>
          <CardContent>
            {!o ? (
              <Skeleton className="h-52 w-full" />
            ) : o.signups_weekly.every((w) => w.n === 0) ? (
              <p className="py-12 text-center text-sm text-muted-foreground">{t('admin.overview.signupsEmpty')}</p>
            ) : (
              <ChartContainer config={chartConfig} className="h-52 w-full" dir="ltr">
                <BarChart data={o.signups_weekly} accessibilityLayer>
                  <CartesianGrid vertical={false} />
                  <XAxis
                    dataKey="week"
                    tickLine={false}
                    axisLine={false}
                    tickFormatter={(v: string) =>
                      new Date(v).toLocaleDateString(lang === 'ar' ? 'ar-LY-u-nu-latn' : 'en-GB', {
                        day: 'numeric',
                        month: 'short',
                      })
                    }
                  />
                  <YAxis allowDecimals={false} width={28} tickLine={false} axisLine={false} />
                  <ChartTooltip content={<ChartTooltipContent labelFormatter={(v) => formatDate(String(v), lang)} />} />
                  <Bar dataKey="n" fill="var(--color-n)" radius={4} />
                </BarChart>
              </ChartContainer>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t('admin.overview.bookingsByStatus')}</CardTitle>
          </CardHeader>
          <CardContent>
            {!o ? (
              <Skeleton className="h-40 w-full" />
            ) : (
              <BreakdownList
                empty={t('admin.overview.noBookings')}
                items={BOOKING_STATUSES.map((s) => ({
                  key: s,
                  label: t(`admin.overview.bookingStatus.${s}`),
                  n: o.bookings[s],
                }))}
              />
            )}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>{t('admin.overview.byGender')}</CardTitle>
          </CardHeader>
          <CardContent>
            {!o ? (
              <Skeleton className="h-24 w-full" />
            ) : (
              <BreakdownList
                empty={t('admin.overview.noUsers')}
                items={Object.entries(o.users_by_gender).map(([key, n]) => ({
                  key,
                  label: t(`admin.users.gender.${key}`),
                  n,
                }))}
              />
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>{t('admin.overview.byAge')}</CardTitle>
          </CardHeader>
          <CardContent>
            {!o ? (
              <Skeleton className="h-24 w-full" />
            ) : (
              <BreakdownList
                empty={t('admin.overview.noUsers')}
                items={o.users_by_age.map((i) => ({
                  ...i,
                  label: i.key === 'unknown' ? t('admin.users.unknown') : i.key,
                }))}
              />
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>{t('admin.overview.byCity')}</CardTitle>
          </CardHeader>
          <CardContent>
            {!o ? (
              <Skeleton className="h-24 w-full" />
            ) : (
              <BreakdownList
                empty={t('admin.overview.noUsers')}
                items={o.users_by_city.map((i) => ({
                  ...i,
                  label: i.key === 'unknown' ? t('admin.users.unknown') : i.key,
                }))}
              />
            )}
          </CardContent>
        </Card>
      </div>

      {/* Latest changes from the audit log */}
      <Card>
        <CardHeader>
          <CardTitle>{t('admin.overview.activity')}</CardTitle>
          <CardDescription>{t('admin.overview.activityHelp')}</CardDescription>
        </CardHeader>
        <CardContent>
          {!o ? (
            <Skeleton className="h-24 w-full" />
          ) : o.recent.length === 0 ? (
            <p className="text-sm text-muted-foreground">{t('admin.overview.activityEmpty')}</p>
          ) : (
            <ul className="divide-y">
              {o.recent.map((r) => (
                <li key={r.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2 text-sm">
                  <span>
                    <span className="font-medium">{r.actor ?? t('admin.overview.system')}</span>{' '}
                    <span className="text-muted-foreground">{activityText(t, r.action, r.entity)}</span>
                  </span>
                  <time dateTime={r.at} className="text-muted-foreground tabular-nums">
                    {formatDateTime(r.at, lang)}
                  </time>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  )
}

// Only things that need a person to act. A link is added only when its page exists.
function attentionItems(o: Overview) {
  const items: { key: string; count: number; to?: string }[] = []
  if (o.orgs.pending > 0) items.push({ key: 'orgs', count: o.orgs.pending, to: '/admin/organizations?tab=pending' })
  if (o.bookings.pending_approval > 0) items.push({ key: 'bookings', count: o.bookings.pending_approval })
  if (o.programs.pending_registrations > 0)
    items.push({ key: 'registrations', count: o.programs.pending_registrations })
  if (o.attention.spaces_off_with_bookings > 0) {
    items.push({ key: 'spaces', count: o.attention.spaces_off_with_bookings, to: '/admin/spaces' })
  }
  if (o.users.suspended > 0)
    items.push({ key: 'suspended', count: o.users.suspended, to: '/admin/users?tab=suspended' })
  return items
}
