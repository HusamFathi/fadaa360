import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CalendarCheck, CreditCard, ReceiptText } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useSearchParams } from 'react-router'
import { toast } from 'sonner'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { Skeleton } from '@/components/ui/skeleton'
import { PayOnlineDialog, type PayTarget } from '@/components/user/PayOnlineDialog'
import { useUser } from '@/components/user/RequireUser'
import { type InvoiceKind, paymentStatus } from '@/lib/dafaPay'
import { formatDate, formatDateTime, formatMoney, locale } from '@/lib/format'
import { cancelRoomInvoice, isRoomInvoiceExpired, listMyRoomInvoices, type MyRoomInvoice } from '@/lib/roomBookings'
import { cancelSeat, formatInvoiceNo, isExpired, listMySeatBookings, type MySeatBooking } from '@/lib/seatBookings'

type Look = 'waiting' | 'paid' | 'cancelled' | 'expired'

const lookOf = (b: Pick<MySeatBooking, 'status' | 'hold_expires_at'>): Look =>
  b.status === 'approved' ? 'paid' : b.status === 'cancelled' ? 'cancelled' : isExpired(b) ? 'expired' : 'waiting'

const LOOK_VARIANT: Record<Look, 'default' | 'secondary' | 'outline' | 'destructive'> = {
  waiting: 'secondary',
  paid: 'default',
  cancelled: 'outline',
  expired: 'destructive',
}

// What to cancel: a seat booking or a room invoice
type Target = { kind: 'seat' | 'room'; id: string }

// The amount comes first. The invoice number is a small reference, for paying at the desk.
function InvoiceBox({ invoiceNo, amount }: { invoiceNo: string; amount: number }) {
  const { t, i18n } = useTranslation()
  return (
    <div className="flex flex-wrap items-end justify-between gap-3 rounded-lg bg-muted/50 p-3">
      <div>
        <p className="text-xs text-muted-foreground">{t('user.spaces.pick.total')}</p>
        <p className="text-2xl font-bold tabular-nums">
          {formatMoney(amount, i18n.language)} {t('admin.spaces.currencyShort')}
        </p>
      </div>
      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <ReceiptText className="size-3.5" aria-hidden />
        <span dir="ltr" className="font-mono">
          {formatInvoiceNo(invoiceNo)}
        </span>
      </p>
    </div>
  )
}

// What follows the invoice box: pay by, cancel, or when it was paid
function InvoiceFooter({
  look,
  holdExpiresAt,
  paidAt,
  method,
  onPay,
  onCancel,
}: {
  look: Look
  holdExpiresAt: string
  paidAt: string | null
  method: 'cash' | 'transfer' | 'online' | null
  onPay: () => void
  onCancel: () => void
}) {
  const { t, i18n } = useTranslation()
  const lang = i18n.language
  return (
    <>
      {look === 'waiting' && (
        <>
          <p className="text-sm text-muted-foreground">
            {t('user.bookings.payBy', { time: formatDateTime(holdExpiresAt, lang) })}
          </p>
          <div className="flex flex-wrap gap-2">
            <Button size="lg" className="h-10 flex-1 text-sm sm:flex-none sm:px-6" onClick={onPay}>
              <CreditCard />
              {t('user.bookings.payOnline')}
            </Button>
            <Button variant="ghost" size="sm" className="self-center" onClick={onCancel}>
              {t('user.bookings.cancel')}
            </Button>
          </div>
        </>
      )}
      {look === 'expired' && <p className="text-sm text-muted-foreground">{t('user.bookings.expiredHelp')}</p>}
      {look === 'paid' && paidAt && method && (
        <p className="text-sm text-muted-foreground">
          {t('user.bookings.paidOn', {
            date: formatDateTime(paidAt, lang),
            method: t(`user.bookings.method.${method}`),
          })}
        </p>
      )}
    </>
  )
}

const roomLook = (i: MyRoomInvoice): Look =>
  i.status === 'approved'
    ? 'paid'
    : i.status === 'cancelled'
      ? 'cancelled'
      : isRoomInvoiceExpired(i)
        ? 'expired'
        : 'waiting'

// "My bookings": room bookings of the organizations and seat bookings, each with its invoice number
export default function UserBookings() {
  const { t, i18n } = useTranslation()
  const lang = i18n.language
  const { profile } = useUser()
  const me = profile!
  const queryClient = useQueryClient()
  const [cancelling, setCancelling] = useState<Target | null>(null)
  const [paying, setPaying] = useState<PayTarget | null>(null)
  const [params, setParams] = useSearchParams()

  // Back from Dafa's bank-card page (?paid=seat:<id>): the page proves nothing, so ask for the real status
  const returned = params.get('paid')
  useEffect(() => {
    if (!returned) return
    const [kind, id] = returned.split(':')
    setParams({}, { replace: true })
    if ((kind !== 'seat' && kind !== 'room') || !id) return
    void paymentStatus(kind as InvoiceKind, id).then((res) => {
      if (res.data?.paid) toast.success(t('pay.returned.paid'))
      else toast.info(t('pay.returned.notYet'))
      void queryClient.invalidateQueries({ queryKey: ['my-seat-bookings'] })
      void queryClient.invalidateQueries({ queryKey: ['my-room-invoices'] })
    })
  }, [returned, setParams, queryClient, t])

  const seats = useQuery({ queryKey: ['my-seat-bookings', me.id], queryFn: () => listMySeatBookings(me.id) })
  const rooms = useQuery({ queryKey: ['my-room-invoices', me.id], queryFn: listMyRoomInvoices })

  const cancel = useMutation({
    mutationFn: (target: Target) => (target.kind === 'seat' ? cancelSeat(target.id) : cancelRoomInvoice(target.id)),
    onSuccess: () => {
      toast.success(t('user.bookings.cancelled'))
      void queryClient.invalidateQueries({ queryKey: ['my-seat-bookings'] })
      void queryClient.invalidateQueries({ queryKey: ['my-room-invoices'] })
      void queryClient.invalidateQueries({ queryKey: ['seat-quote'] })
      void queryClient.invalidateQueries({ queryKey: ['room-quote'] })
    },
    onError: () => toast.error(t('user.bookings.cancelFailed')),
    onSettled: () => setCancelling(null),
  })

  const timeRange = (from: string, to: string) => {
    const fmt = (iso: string) =>
      new Date(iso).toLocaleTimeString(locale(lang), { hour: '2-digit', minute: '2-digit', hour12: false })
    return `${fmt(from)} – ${fmt(to)}`
  }

  const loading = seats.isPending || rooms.isPending
  const failed = seats.isError || rooms.isError
  const seatList = seats.data ?? []
  const roomList = rooms.data ?? []

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{t('user.nav.bookings')}</h1>
        <p className="text-muted-foreground">{t('user.bookings.subtitle')}</p>
      </div>

      {loading ? (
        <div className="space-y-3">
          <Skeleton className="h-28 w-full rounded-xl" />
          <Skeleton className="h-28 w-full rounded-xl" />
        </div>
      ) : failed ? (
        <p className="text-sm text-destructive">{t('user.home.loadError')}</p>
      ) : seatList.length === 0 && roomList.length === 0 ? (
        <Empty className="border border-dashed">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <CalendarCheck />
            </EmptyMedia>
            <EmptyTitle>{t('user.bookings.emptyTitle')}</EmptyTitle>
            <EmptyDescription>{t('user.bookings.emptyHelp')}</EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button asChild>
              <Link to="/app">{t('user.bookings.browse')}</Link>
            </Button>
          </EmptyContent>
        </Empty>
      ) : (
        <>
          {roomList.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-lg font-semibold">{t('user.bookings.roomsTitle')}</h2>
              <ul className="grid gap-4 lg:grid-cols-2">
                {roomList.map((inv) => {
                  const look = roomLook(inv)
                  const spaceNames = [...new Set(inv.bookings.map((b) => b.spaces?.name).filter(Boolean))].join('، ')
                  return (
                    <li key={inv.id}>
                      <Card>
                        <CardContent className="space-y-3">
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <p className="truncate font-semibold">{spaceNames || '—'}</p>
                              <p className="truncate text-sm text-muted-foreground">{inv.organizations?.name ?? ''}</p>
                            </div>
                            <Badge variant={LOOK_VARIANT[look]}>{t(`user.bookings.status.${look}`)}</Badge>
                          </div>
                          <ul className="space-y-1 text-sm">
                            {inv.bookings.map((b) => (
                              <li key={b.id} className="flex justify-between gap-3">
                                <span>
                                  {formatDate(b.starts_at, lang)} ·{' '}
                                  <span dir="ltr">{timeRange(b.starts_at, b.ends_at)}</span>
                                </span>
                                <span className="tabular-nums text-muted-foreground">
                                  {formatMoney(Number(b.total_amount), lang)}
                                </span>
                              </li>
                            ))}
                          </ul>
                          <InvoiceBox invoiceNo={inv.invoice_no} amount={Number(inv.total_amount)} />
                          <InvoiceFooter
                            look={look}
                            holdExpiresAt={inv.hold_expires_at}
                            paidAt={inv.paid_at}
                            method={inv.payment_method}
                            onPay={() =>
                              setPaying({
                                kind: 'room',
                                id: inv.id,
                                invoiceNo: inv.invoice_no,
                                amount: Number(inv.total_amount),
                              })
                            }
                            onCancel={() => setCancelling({ kind: 'room', id: inv.id })}
                          />
                        </CardContent>
                      </Card>
                    </li>
                  )
                })}
              </ul>
            </section>
          )}

          {seatList.length > 0 && (
            <section className="space-y-3">
              {roomList.length > 0 && <h2 className="text-lg font-semibold">{t('user.bookings.seatsTitle')}</h2>}
              <ul className="grid gap-4 lg:grid-cols-2">
                {seatList.map((b) => {
                  const look = lookOf(b)
                  return (
                    <li key={b.id}>
                      <Card>
                        <CardContent className="space-y-3">
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <p className="truncate font-semibold">{b.shared_spaces?.name ?? '—'}</p>
                              <p className="text-sm text-muted-foreground">
                                {formatDateTime(b.starts_at, lang)} → {formatDateTime(b.ends_at, lang)}
                              </p>
                            </div>
                            <Badge variant={LOOK_VARIANT[look]}>{t(`user.bookings.status.${look}`)}</Badge>
                          </div>
                          <InvoiceBox invoiceNo={b.invoice_no} amount={Number(b.total_amount)} />
                          <InvoiceFooter
                            look={look}
                            holdExpiresAt={b.hold_expires_at}
                            paidAt={b.paid_at}
                            method={b.payment_method}
                            onPay={() =>
                              setPaying({
                                kind: 'seat',
                                id: b.id,
                                invoiceNo: b.invoice_no,
                                amount: Number(b.total_amount),
                              })
                            }
                            onCancel={() => setCancelling({ kind: 'seat', id: b.id })}
                          />
                        </CardContent>
                      </Card>
                    </li>
                  )
                })}
              </ul>
            </section>
          )}
        </>
      )}

      <PayOnlineDialog key={paying?.id ?? 'none'} target={paying} onClose={() => setPaying(null)} />

      <AlertDialog open={!!cancelling} onOpenChange={(open) => !open && setCancelling(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('user.bookings.cancelTitle')}</AlertDialogTitle>
            <AlertDialogDescription>{t('user.bookings.cancelHelp')}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('user.bookings.keep')}</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={cancel.isPending}
              onClick={(e) => {
                e.preventDefault()
                if (cancelling) cancel.mutate(cancelling)
              }}
            >
              {t('user.bookings.cancel')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
