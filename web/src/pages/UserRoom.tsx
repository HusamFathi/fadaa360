import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ChevronLeft, Clock, Layers, Users } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useParams } from 'react-router'
import { ar, enUS } from 'react-day-picker/locale'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Calendar } from '@/components/ui/calendar'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { InvoiceDialog, type InvoiceInfo } from '@/components/user/InvoiceDialog'
import { useUser } from '@/components/user/RequireUser'
import { SpaceCover } from '@/components/user/SpaceCard'
import { formatMoney, formatNumber, locale } from '@/lib/format'
import { listMyOrgs } from '@/lib/orgs'
import {
  createRoom,
  dayPrice,
  listBookableRooms,
  quoteRoom,
  type RoomDay,
  RoomBookingError,
  type RoomError,
} from '@/lib/roomBookings'
import { floorKey, type Space } from '@/lib/spaces'

const pad = (n: number) => String(n).padStart(2, '0')
const hourLabel = (h: number) => `${pad(h)}:00`
const dateKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
const hourOf = (time: string | null, fallback: number) => (time ? Number(time.slice(0, 2)) : fallback)

type Hours = { from: number; to: number }

// One room: pick the days, choose the hours of each day, see the price as you go and get an invoice
export default function UserRoom() {
  const { t } = useTranslation()
  const { id } = useParams()
  const rooms = useQuery({ queryKey: ['bookable-rooms'], queryFn: listBookableRooms })
  const room = rooms.data?.find((r) => r.id === id)

  const back = (
    <Button asChild variant="ghost" size="sm" className="-ms-2">
      <Link to="/app/rooms">
        <ChevronLeft className="rtl:rotate-180" />
        {t('user.rooms.back')}
      </Link>
    </Button>
  )

  if (rooms.isPending) {
    return (
      <div className="space-y-4">
        {back}
        <Skeleton className="h-96 w-full rounded-xl" />
      </div>
    )
  }
  if (!room) {
    return (
      <div className="space-y-4">
        {back}
        <Empty className="border border-dashed">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Layers />
            </EmptyMedia>
            <EmptyTitle>{t('user.rooms.notFoundTitle')}</EmptyTitle>
            <EmptyDescription>{t('user.rooms.notFoundHelp')}</EmptyDescription>
          </EmptyHeader>
        </Empty>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {back}
      <RoomBooking room={room} />
    </div>
  )
}

function RoomBooking({ room }: { room: Space }) {
  const { t, i18n } = useTranslation()
  const lang = i18n.language
  const queryClient = useQueryClient()
  const { profile } = useUser()
  const me = profile!
  const floor = floorKey(room.floor)

  const opens = hourOf(room.opens_at, 0)
  const closes = hourOf(room.closes_at, 24)
  const minHours = room.min_hours_per_day ?? 1
  const defaultHours = (): Hours => ({ from: opens, to: Math.min(closes, opens + Math.max(minHours, 2)) })

  const [today] = useState(() => {
    const d = new Date()
    return new Date(d.getFullYear(), d.getMonth(), d.getDate())
  })
  const [picked, setPicked] = useState<Date[]>([])
  const [hours, setHours] = useState<Record<string, Hours>>({})
  const [orgChoice, setOrgChoice] = useState('')
  const [invoice, setInvoice] = useState<InvoiceInfo | null>(null)
  const [failure, setFailure] = useState<{ code: RoomError; day: string | null } | null>(null)

  const orgs = useQuery({ queryKey: ['my-orgs', me.id], queryFn: () => listMyOrgs(me.id) })
  const verified = (orgs.data ?? []).filter((o) => o.status === 'verified')
  const orgId = orgChoice || verified[0]?.id || ''

  const days = useMemo(() => [...picked].sort((a, b) => a.getTime() - b.getTime()).map((d) => dateKey(d)), [picked])
  const request: RoomDay[] = days.map((date) => ({ date, ...(hours[date] ?? defaultHours()) }))

  function onPick(next: Date[] | undefined) {
    const list = next ?? []
    setFailure(null)
    setPicked(list)
    setHours((prev) => {
      const out = { ...prev }
      for (const d of list) {
        const key = dateKey(d)
        if (!out[key]) out[key] = defaultHours()
      }
      return out
    })
  }

  function setFrom(date: string, from: number) {
    setFailure(null)
    setHours((prev) => {
      const cur = prev[date] ?? defaultHours()
      return { ...prev, [date]: { from, to: Math.max(cur.to, Math.min(closes, from + minHours)) } }
    })
  }
  function setTo(date: string, to: number) {
    setFailure(null)
    setHours((prev) => ({ ...prev, [date]: { ...(prev[date] ?? defaultHours()), to } }))
  }
  function sameForAll() {
    const first = request[0]
    if (!first) return
    setHours((prev) => {
      const out = { ...prev }
      for (const d of days) out[d] = { from: first.from, to: first.to }
      return out
    })
  }

  // The database checks every day (taken times, opening hours) and confirms the price
  const check = useQuery({
    queryKey: ['room-quote', room.id, request],
    queryFn: () => quoteRoom(room.id, request),
    enabled: request.length > 0,
    placeholderData: keepPreviousData,
    staleTime: 10_000,
  })
  const serverDays = check.data && !check.data.error ? check.data.days : []
  const dayError = (date: string): RoomError | null => serverDays.find((d) => d.date === date)?.error ?? null
  const hasProblem = check.data?.error !== undefined || serverDays.some((d) => d.error !== null)

  const localTotal = request.reduce((sum, d) => sum + (dayPrice(room, d.to - d.from) ?? 0), 0)
  const total = check.data && !check.data.error && !hasProblem ? check.data.total : localTotal

  const book = useMutation({
    mutationFn: () => createRoom(room.id, orgId, request),
    onSuccess: (created) => {
      setFailure(null)
      setInvoice({
        id: created.id,
        kind: 'room',
        invoice_no: created.invoice_no,
        total: Number(created.total),
        hold_expires_at: created.hold_expires_at,
        days: created.days.length,
      })
      void queryClient.invalidateQueries({ queryKey: ['room-quote'] })
      void queryClient.invalidateQueries({ queryKey: ['my-room-invoices'] })
    },
    onError: (e) => {
      setFailure(e instanceof RoomBookingError ? { code: e.code, day: e.day } : { code: 'unknown', day: null })
      void queryClient.invalidateQueries({ queryKey: ['room-quote'] })
    },
  })

  const canBook =
    !!orgId && request.length > 0 && !hasProblem && check.data !== undefined && !check.isFetching && !book.isPending

  const dateLabel = (date: string) =>
    new Date(`${date}T00:00:00`).toLocaleDateString(locale(lang), { weekday: 'short', day: 'numeric', month: 'short' })

  const hourOptions = (from: number, to: number) =>
    Array.from({ length: Math.max(0, to - from + 1) }, (_, i) => from + i)

  return (
    <div className="grid gap-6 lg:grid-cols-[2fr_3fr]">
      <div className="space-y-4">
        <div className="aspect-[16/10] overflow-hidden rounded-xl bg-muted">
          <SpaceCover space={room} />
        </div>
        <div className="space-y-2">
          <h1 className="text-2xl font-bold tracking-tight">{room.name}</h1>
          <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
            <Layers className="size-4" aria-hidden />
            {t(floor.key, { n: floor.n })}
          </p>
          {room.opens_at && room.closes_at && (
            <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
              <Clock className="size-4" aria-hidden />
              <span dir="ltr">
                {room.opens_at} – {room.closes_at}
              </span>
            </p>
          )}
          <div className="flex flex-wrap gap-1.5">
            <Badge variant="secondary">{t(`admin.spaces.kinds.${room.kind}`)}</Badge>
            <Badge variant="outline">
              <Users />
              {t('user.rooms.capacity', { formatted: formatNumber(room.capacity, lang) })}
            </Badge>
          </div>
          <p className="text-sm text-muted-foreground">
            {t('user.rooms.priceRule', { min: formatNumber(minHours, lang) })}
          </p>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{t('user.rooms.bookTitle')}</CardTitle>
          <CardDescription>{t('user.rooms.bookHelp')}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          {orgs.isPending ? (
            <Skeleton className="h-10 w-full" />
          ) : verified.length === 0 ? (
            <Alert>
              <AlertDescription>
                {t('user.rooms.needOrg')}{' '}
                <Link to="/app/profile/org" className="font-medium underline">
                  {t('user.rooms.goToOrg')}
                </Link>
              </AlertDescription>
            </Alert>
          ) : (
            <>
              <div className="space-y-2">
                <Label>{t('user.rooms.org')}</Label>
                {verified.length === 1 ? (
                  <p className="font-medium">{verified[0].name}</p>
                ) : (
                  <Select value={orgId} onValueChange={setOrgChoice}>
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {verified.map((o) => (
                        <SelectItem key={o.id} value={o.id}>
                          {o.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              </div>

              <div className="space-y-2">
                <Label>{t('user.rooms.pickDays')}</Label>
                <div className="flex justify-center rounded-lg border">
                  <Calendar
                    mode="multiple"
                    selected={picked}
                    onSelect={onPick}
                    disabled={{ before: today }}
                    locale={lang === 'ar' ? ar : enUS}
                    dir={lang === 'ar' ? 'rtl' : 'ltr'}
                    weekStartsOn={6}
                  />
                </div>
              </div>

              {request.length > 0 && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <Label>{t('user.rooms.hoursPerDay')}</Label>
                    {request.length > 1 && (
                      <Button type="button" variant="ghost" size="sm" onClick={sameForAll}>
                        {t('user.rooms.sameForAll')}
                      </Button>
                    )}
                  </div>
                  <ul className="space-y-2">
                    {request.map((d) => {
                      const error = dayError(d.date)
                      const amount = dayPrice(room, d.to - d.from)
                      return (
                        <li key={d.date} className="space-y-2 rounded-lg border p-3">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-medium">{dateLabel(d.date)}</span>
                            <span className="tabular-nums text-sm">
                              {amount !== null
                                ? `${formatMoney(amount, lang)} ${t('admin.spaces.currencyShort')}`
                                : '—'}
                            </span>
                          </div>
                          <div className="grid grid-cols-2 gap-2">
                            <div className="space-y-1">
                              <Label className="text-xs text-muted-foreground">{t('user.rooms.from')}</Label>
                              <Select value={String(d.from)} onValueChange={(v) => setFrom(d.date, Number(v))}>
                                <SelectTrigger className="w-full" dir="ltr">
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  {hourOptions(opens, Math.max(opens, closes - minHours)).map((h) => (
                                    <SelectItem key={h} value={String(h)}>
                                      {hourLabel(h)}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            </div>
                            <div className="space-y-1">
                              <Label className="text-xs text-muted-foreground">{t('user.rooms.to')}</Label>
                              <Select value={String(d.to)} onValueChange={(v) => setTo(d.date, Number(v))}>
                                <SelectTrigger className="w-full" dir="ltr">
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  {hourOptions(Math.min(closes, d.from + minHours), closes).map((h) => (
                                    <SelectItem key={h} value={String(h)}>
                                      {hourLabel(h)}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            </div>
                          </div>
                          {error && (
                            <p role="alert" className="text-sm text-destructive">
                              {t(`user.rooms.errors.${error}`, { defaultValue: t('user.rooms.errors.unknown') })}
                            </p>
                          )}
                        </li>
                      )
                    })}
                  </ul>
                </div>
              )}

              <div className="space-y-3 border-t pt-4">
                <div className="flex items-baseline justify-between gap-3" aria-live="polite">
                  <span className="text-muted-foreground">
                    {request.length > 0
                      ? t('user.rooms.totalFor', { formatted: formatNumber(request.length, lang) })
                      : t('user.rooms.total')}
                  </span>
                  <span className="text-2xl font-bold tabular-nums">
                    {formatMoney(total, lang)} {t('admin.spaces.currencyShort')}
                  </span>
                </div>
                {failure && (
                  <p role="alert" className="text-sm text-destructive">
                    {t(`user.rooms.errors.${failure.code}`, { defaultValue: t('user.rooms.errors.unknown') })}
                    {failure.day ? ` (${dateLabel(failure.day)})` : ''}
                  </p>
                )}
                <Button className="w-full" size="lg" disabled={!canBook} onClick={() => book.mutate()}>
                  {book.isPending
                    ? t('user.rooms.booking')
                    : request.length === 0
                      ? t('user.rooms.pickFirst')
                      : t('user.rooms.book')}
                </Button>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <InvoiceDialog
        invoice={invoice}
        spaceName={room.name}
        onClose={() => {
          setInvoice(null)
          setPicked([])
          setHours({})
        }}
      />
    </div>
  )
}
