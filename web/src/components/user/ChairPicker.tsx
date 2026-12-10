import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CalendarClock, Info } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { InvoiceDialog } from '@/components/user/InvoiceDialog'
import { hourOf, offeredPeriods, quote, seatsLeft, spaceStatus } from '@/lib/browseSpaces'
import { formatDate, formatMoney, formatNumber } from '@/lib/format'
import type { SharedSpace } from '@/lib/sharedSpaces'
import { createSeat, quoteSeat, type SeatChoice, SeatBookingError, type SeatInvoice } from '@/lib/seatBookings'
import type { Period } from '@/lib/spaces'

const MAX_HOURS = 8
const MAX_DAYS = 31
const MAX_MONTHS = 6

const pad = (n: number) => String(n).padStart(2, '0')
const timeLabel = (hour: number) => `${pad(hour)}:00`
// Today as YYYY-MM-DD in the device's own time (the date input works in local time)
const todayString = () => {
  const d = new Date()
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

// Pick a chair: by the hour, the day or the month. One seat for the person; the desk gives a free one.
// The price shows at once; the database confirms the time, the free seats and the price, and books it.
export function ChairPicker({ space }: { space: SharedSpace }) {
  const { t } = useTranslation()
  if (offeredPeriods(space).length === 0) {
    return (
      <Card>
        <CardContent className="text-sm text-muted-foreground">{t('user.spaces.noPrice')}</CardContent>
      </Card>
    )
  }
  return <PickerForm space={space} />
}

function PickerForm({ space }: { space: SharedSpace }) {
  const { t, i18n } = useTranslation()
  const lang = i18n.language
  const queryClient = useQueryClient()
  const periods = offeredPeriods(space)
  const status = spaceStatus(space)

  const [period, setPeriod] = useState<Period>(periods[0])
  // The clock is read once when the picker opens, not on every render
  const [today] = useState(todayString)
  const [nowHour] = useState(() => new Date().getHours())
  const [date, setDate] = useState(today)
  const [startHour, setStartHour] = useState<number | null>(null)
  const [hours, setHours] = useState(1)
  const [days, setDays] = useState(1)
  const [months, setMonths] = useState(1)

  // Hourly slots inside opening hours. Today, only hours that have not started.
  const opens = hourOf(space.opens_at)
  const closes = hourOf(space.closes_at)
  const earliest = date === today ? Math.max(opens, nowHour + 1) : opens
  const startOptions = Array.from({ length: Math.max(0, closes - earliest) }, (_, i) => earliest + i)
  const start = startHour !== null && startOptions.includes(startHour) ? startHour : startOptions[0]
  const hoursOptions = Array.from(
    { length: Math.min(MAX_HOURS, Math.max(0, closes - (start ?? closes))) },
    (_, i) => i + 1,
  )
  const hoursValue = Math.min(hours, hoursOptions.length || 1)

  const quantity = period === 'hour' ? hoursValue : period === 'day' ? days : months
  const total = quote(space, period, quantity)
  const unit = space.prices[period]
  const noSlots = period === 'hour' && startOptions.length === 0

  // The database works out the same price in Tripoli time and says how many seats are free then
  const choice: SeatChoice = {
    spaceId: space.id,
    period,
    date,
    startHour: period === 'hour' ? (start ?? null) : null,
    quantity,
  }
  const check = useQuery({
    queryKey: ['seat-quote', choice],
    queryFn: () => quoteSeat(choice),
    enabled: !noSlots && (period !== 'hour' || start !== undefined),
    placeholderData: keepPreviousData,
    staleTime: 15_000,
  })
  const checked = check.data
  const problem = checked?.error
  const freeSeats = checked && !checked.error ? checked.free_seats : undefined

  const [invoice, setInvoice] = useState<SeatInvoice | null>(null)
  const [bookError, setBookError] = useState<string | null>(null)
  const book = useMutation({
    mutationFn: () => createSeat(choice),
    onSuccess: (created) => {
      setBookError(null)
      setInvoice(created)
      void queryClient.invalidateQueries({ queryKey: ['seat-quote'] })
      void queryClient.invalidateQueries({ queryKey: ['my-seat-bookings'] })
    },
    onError: (e) => {
      setBookError(e instanceof SeatBookingError ? e.code : 'unknown')
      void queryClient.invalidateQueries({ queryKey: ['seat-quote'] })
    },
  })
  const canBook =
    status === 'bookable' && !noSlots && !problem && freeSeats !== undefined && freeSeats > 0 && !book.isPending
  const buttonKey = status === 'bookable' && freeSeats === 0 ? 'full' : status
  const shownError = bookError ?? problem ?? null
  const when = formatDate(`${date}T00:00:00`, lang)
  // The time range is kept left to right so it reads the same in Arabic
  const whenText =
    period === 'hour' && start !== undefined ? (
      <>
        {when} ·{' '}
        <span dir="ltr">
          {timeLabel(start)} – {timeLabel(start + hoursValue)}
        </span>
      </>
    ) : (
      when
    )

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t('user.spaces.pick.title')}</CardTitle>
        <CardDescription>
          {t('user.spaces.pick.help', { seat: t(`admin.spaces.seatTypes.${space.seat_type}`).toLowerCase() })}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <Tabs value={period} onValueChange={(v) => setPeriod(v as Period)}>
          <TabsList className="w-full">
            {periods.map((p) => (
              <TabsTrigger key={p} value={p} className="flex-1">
                {t(`user.spaces.pick.by.${p}`)}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="pick-date">
              {t(period === 'hour' ? 'user.spaces.pick.date' : 'user.spaces.pick.startDate')}
            </Label>
            <Input
              id="pick-date"
              type="date"
              min={today}
              value={date}
              onChange={(e) => e.target.value && setDate(e.target.value)}
            />
          </div>

          {period === 'hour' && (
            <>
              <div className="space-y-1.5">
                <Label>{t('user.spaces.pick.startTime')}</Label>
                <Select
                  value={start === undefined ? '' : String(start)}
                  onValueChange={(v) => setStartHour(Number(v))}
                  disabled={noSlots}
                >
                  <SelectTrigger className="w-full" dir="ltr">
                    <SelectValue placeholder="—" />
                  </SelectTrigger>
                  <SelectContent>
                    {startOptions.map((h) => (
                      <SelectItem key={h} value={String(h)}>
                        {timeLabel(h)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>{t('user.spaces.pick.hours')}</Label>
                <Select value={String(hoursValue)} onValueChange={(v) => setHours(Number(v))} disabled={noSlots}>
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {hoursOptions.map((h) => (
                      <SelectItem key={h} value={String(h)}>
                        {formatNumber(h, lang)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </>
          )}

          {period === 'day' && (
            <div className="space-y-1.5">
              <Label htmlFor="pick-days">{t('user.spaces.pick.days')}</Label>
              <Input
                id="pick-days"
                type="number"
                inputMode="numeric"
                min={1}
                max={MAX_DAYS}
                value={days}
                onChange={(e) => setDays(Math.min(MAX_DAYS, Math.max(1, Math.floor(Number(e.target.value)) || 1)))}
              />
            </div>
          )}

          {period === 'month' && (
            <div className="space-y-1.5">
              <Label>{t('user.spaces.pick.months')}</Label>
              <Select value={String(months)} onValueChange={(v) => setMonths(Number(v))}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Array.from({ length: MAX_MONTHS }, (_, i) => i + 1).map((m) => (
                    <SelectItem key={m} value={String(m)}>
                      {formatNumber(m, lang)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
        </div>

        {noSlots ? (
          <p className="flex items-start gap-2 text-sm text-destructive">
            <CalendarClock className="mt-0.5 size-4 shrink-0" aria-hidden />
            {t('user.spaces.pick.noSlots')}
          </p>
        ) : (
          <dl aria-live="polite" className="space-y-2 rounded-lg border bg-muted/40 p-4 text-sm">
            <div className="flex justify-between gap-4">
              <dt className="text-muted-foreground">{t('user.spaces.pick.when')}</dt>
              <dd className="text-end">{whenText}</dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-muted-foreground">{t('user.spaces.pick.seat')}</dt>
              <dd className="text-end">
                {t(`admin.spaces.seatTypes.${space.seat_type}`)} ·{' '}
                {freeSeats !== undefined
                  ? t('user.spaces.pick.freeAt', { formatted: formatNumber(freeSeats, lang) })
                  : t('user.spaces.pick.left', { formatted: formatNumber(seatsLeft(space), lang) })}
              </dd>
            </div>
            <div className="flex justify-between gap-4">
              <dt className="text-muted-foreground">{t('user.spaces.pick.price')}</dt>
              <dd className="text-end tabular-nums">
                {formatMoney(unit ?? 0, lang)} {t('admin.spaces.currencyShort')} × {formatNumber(quantity, lang)}
              </dd>
            </div>
            <div className="flex justify-between gap-4 border-t pt-2 text-base font-semibold">
              <dt>{t('user.spaces.pick.total')}</dt>
              <dd className="tabular-nums">
                {formatMoney(total ?? 0, lang)} {t('admin.spaces.currencyShort')}
              </dd>
            </div>
          </dl>
        )}

        <div className="space-y-2">
          {/* The label follows the real state of the space, so it is clear if booking is possible */}
          {shownError && (
            <p role="alert" className="flex items-start gap-2 text-sm text-destructive">
              <CalendarClock className="mt-0.5 size-4 shrink-0" aria-hidden />
              {t(`user.spaces.pick.errors.${shownError}`, { defaultValue: t('user.spaces.pick.errors.unknown') })}
            </p>
          )}
          <Button className="w-full" size="lg" disabled={!canBook} onClick={() => book.mutate()}>
            {book.isPending ? t('user.spaces.pick.booking') : t(`user.spaces.pick.button.${buttonKey}`)}
          </Button>
          {status === 'soon' && (
            <p className="flex items-start gap-2 text-xs text-muted-foreground">
              <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden />
              {t('user.spaces.pick.soonHelp')}
            </p>
          )}
        </div>
      </CardContent>
      <InvoiceDialog
        invoice={invoice && { ...invoice, kind: 'seat' }}
        spaceName={space.name}
        onClose={() => setInvoice(null)}
      />
    </Card>
  )
}
