import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CalendarCheck, ReceiptText } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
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
import { useUser } from '@/components/user/RequireUser'
import { formatDateTime, formatMoney } from '@/lib/format'
import {
  cancelSeat,
  formatInvoiceNo,
  isExpired,
  listMySeatBookings,
  type MySeatBooking,
} from '@/lib/seatBookings'

type Look = 'waiting' | 'paid' | 'cancelled' | 'expired'

const lookOf = (b: MySeatBooking): Look =>
  b.status === 'approved' ? 'paid' : b.status === 'cancelled' ? 'cancelled' : isExpired(b) ? 'expired' : 'waiting'

const LOOK_VARIANT: Record<Look, 'default' | 'secondary' | 'outline' | 'destructive'> = {
  waiting: 'secondary',
  paid: 'default',
  cancelled: 'outline',
  expired: 'destructive',
}

// "My bookings": each seat booking with its invoice number and whether it is paid
export default function UserBookings() {
  const { t, i18n } = useTranslation()
  const lang = i18n.language
  const { profile } = useUser()
  const me = profile!
  const queryClient = useQueryClient()
  const [cancelling, setCancelling] = useState<MySeatBooking | null>(null)

  const list = useQuery({ queryKey: ['my-seat-bookings', me.id], queryFn: () => listMySeatBookings(me.id) })

  const cancel = useMutation({
    mutationFn: (id: string) => cancelSeat(id),
    onSuccess: () => {
      toast.success(t('user.bookings.cancelled'))
      void queryClient.invalidateQueries({ queryKey: ['my-seat-bookings'] })
      void queryClient.invalidateQueries({ queryKey: ['seat-quote'] })
    },
    onError: () => toast.error(t('user.bookings.cancelFailed')),
    onSettled: () => setCancelling(null),
  })

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{t('user.nav.bookings')}</h1>
        <p className="text-muted-foreground">{t('user.bookings.subtitle')}</p>
      </div>

      {list.isPending ? (
        <div className="space-y-3">
          <Skeleton className="h-28 w-full rounded-xl" />
          <Skeleton className="h-28 w-full rounded-xl" />
        </div>
      ) : list.isError ? (
        <p className="text-sm text-destructive">{t('user.home.loadError')}</p>
      ) : list.data.length === 0 ? (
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
        <ul className="grid gap-4 lg:grid-cols-2">
          {list.data.map((b) => {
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

                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-muted/50 p-3">
                      <div>
                        <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
                          <ReceiptText className="size-3.5" aria-hidden />
                          {t('user.bookings.invoiceNumber')}
                        </p>
                        <p dir="ltr" className="font-mono text-xl font-bold tracking-[0.15em] text-start">
                          {formatInvoiceNo(b.invoice_no)}
                        </p>
                      </div>
                      <p className="text-lg font-semibold tabular-nums">
                        {formatMoney(Number(b.total_amount), lang)} {t('admin.spaces.currencyShort')}
                      </p>
                    </div>

                    {look === 'waiting' && (
                      <>
                        <p className="text-sm text-muted-foreground">
                          {t('user.bookings.payBy', { time: formatDateTime(b.hold_expires_at, lang) })}
                        </p>
                        <Button variant="outline" size="sm" onClick={() => setCancelling(b)}>
                          {t('user.bookings.cancel')}
                        </Button>
                      </>
                    )}
                    {look === 'expired' && (
                      <p className="text-sm text-muted-foreground">{t('user.bookings.expiredHelp')}</p>
                    )}
                    {look === 'paid' && b.paid_at && b.payment_method && (
                      <p className="text-sm text-muted-foreground">
                        {t('user.bookings.paidOn', {
                          date: formatDateTime(b.paid_at, lang),
                          method: t(`user.bookings.method.${b.payment_method}`),
                        })}
                      </p>
                    )}
                  </CardContent>
                </Card>
              </li>
            )
          })}
        </ul>
      )}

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
                if (cancelling) cancel.mutate(cancelling.id)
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
