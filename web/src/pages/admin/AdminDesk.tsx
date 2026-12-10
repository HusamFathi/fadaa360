import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Banknote, CircleCheck, Landmark, Search } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { Alert, AlertDescription } from '@/components/ui/alert'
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
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from '@/components/ui/empty'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  cleanInvoiceNo,
  type DeskInvoice,
  DeskInvoiceError,
  type DeskMethod,
  listRecentInvoices,
  lookupInvoice,
  markPaid,
} from '@/lib/deskInvoices'
import { formatDate, formatDateTime, formatMoney, formatNumber, locale } from '@/lib/format'
import { formatInvoiceNo } from '@/lib/seatBookings'

type Look = 'waiting' | 'paid' | 'cancelled' | 'expired'
const lookOf = (i: Pick<DeskInvoice, 'status' | 'expired'>): Look =>
  i.status === 'approved' ? 'paid' : i.status === 'cancelled' ? 'cancelled' : i.expired ? 'expired' : 'waiting'

const LOOK_VARIANT: Record<Look, 'default' | 'secondary' | 'outline' | 'destructive'> = {
  waiting: 'secondary',
  paid: 'default',
  cancelled: 'outline',
  expired: 'destructive',
}

// Desk: the person says (or shows) the invoice number from their phone, the desk finds it,
// takes the money and marks it paid. Admin and reception both use this screen.
export default function AdminDesk() {
  const { t, i18n } = useTranslation()
  const lang = i18n.language
  const queryClient = useQueryClient()

  const [text, setText] = useState('')
  // The number we are showing (cleaned). Empty = nothing searched yet.
  const [shown, setShown] = useState('')
  const [method, setMethod] = useState<DeskMethod | ''>('')
  const [confirming, setConfirming] = useState(false)
  const [list, setList] = useState<'pending_payment' | 'approved'>('pending_payment')

  const invoice = useQuery({
    queryKey: ['desk-invoice', shown],
    queryFn: () => lookupInvoice(shown),
    enabled: shown.length > 0,
    retry: false,
  })
  const recent = useQuery({ queryKey: ['desk-recent', list], queryFn: () => listRecentInvoices(list) })

  function search(value: string) {
    const clean = cleanInvoiceNo(value)
    setText(formatInvoiceNo(clean))
    setShown(clean)
    setMethod('')
  }

  const pay = useMutation({
    mutationFn: (i: DeskInvoice) => markPaid(i.invoice_no, method as DeskMethod),
    onSuccess: () => {
      toast.success(t('admin.desk.paidToast'))
      void queryClient.invalidateQueries({ queryKey: ['desk-invoice'] })
      void queryClient.invalidateQueries({ queryKey: ['desk-recent'] })
      void queryClient.invalidateQueries({ queryKey: ['seat-quote'] })
    },
    onError: (e) => {
      const code = e instanceof DeskInvoiceError ? e.code : 'unknown'
      toast.error(t(`admin.desk.errors.${code}`))
      void queryClient.invalidateQueries({ queryKey: ['desk-invoice'] })
    },
    onSettled: () => setConfirming(false),
  })

  const found = invoice.data
  const notFound = invoice.error instanceof DeskInvoiceError && invoice.error.code === 'not_found'
  const look = found ? lookOf(found) : null

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{t('admin.desk.title')}</h1>
        <p className="text-muted-foreground">{t('admin.desk.subtitle')}</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{t('admin.desk.findTitle')}</CardTitle>
          <CardDescription>{t('admin.desk.findHelp')}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <form
            className="flex flex-col gap-2 sm:flex-row"
            onSubmit={(e) => {
              e.preventDefault()
              search(text)
            }}
          >
            <Label htmlFor="invoice-no" className="sr-only">
              {t('user.bookings.invoiceNumber')}
            </Label>
            <Input
              id="invoice-no"
              dir="ltr"
              autoFocus
              autoComplete="off"
              autoCapitalize="characters"
              maxLength={7}
              placeholder="K7M 4PQ"
              value={text}
              onChange={(e) => setText(e.target.value.toUpperCase())}
              className="h-12 flex-1 font-mono text-xl tracking-[0.2em] sm:text-2xl"
            />
            <Button type="submit" size="lg" disabled={cleanInvoiceNo(text).length < 6 || invoice.isFetching}>
              <Search />
              {t('admin.desk.find')}
            </Button>
          </form>

          {shown && invoice.isPending && <Skeleton className="h-40 w-full rounded-xl" />}

          {notFound && (
            <Alert variant="destructive" role="alert">
              <AlertDescription>{t('admin.desk.errors.not_found')}</AlertDescription>
            </Alert>
          )}
          {invoice.isError && !notFound && (
            <Alert variant="destructive" role="alert">
              <AlertDescription>
                {t(`admin.desk.errors.${invoice.error instanceof DeskInvoiceError ? invoice.error.code : 'unknown'}`)}
              </AlertDescription>
            </Alert>
          )}

          {found && look && (
            <div className="space-y-4 rounded-xl border p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p dir="ltr" className="font-mono text-2xl font-bold tracking-[0.15em] text-start">
                    {formatInvoiceNo(found.invoice_no)}
                  </p>
                  <p className="text-sm text-muted-foreground">{found.space ?? '—'}</p>
                </div>
                <Badge variant={LOOK_VARIANT[look]}>{t(`user.bookings.status.${look}`)}</Badge>
              </div>

              <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-muted-foreground">{t('admin.desk.person')}</dt>
                  <dd className="font-medium">
                    {found.person ?? '—'}
                    {found.phone_last3 && (
                      <span dir="ltr" className="ms-2 text-muted-foreground">
                        …{found.phone_last3}
                      </span>
                    )}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">{t('user.spaces.pick.when')}</dt>
                  <dd className="font-medium">
                    {formatDateTime(found.starts_at, lang)} → {formatDateTime(found.ends_at, lang)}
                  </dd>
                </div>
                {found.org && (
                  <div>
                    <dt className="text-muted-foreground">{t('admin.desk.org')}</dt>
                    <dd className="font-medium">{found.org}</dd>
                  </div>
                )}
                <div>
                  <dt className="text-muted-foreground">{t('admin.desk.length')}</dt>
                  <dd className="font-medium">
                    {found.kind === 'room' || !found.period
                      ? t('user.rooms.daysCount', { formatted: formatNumber(found.quantity, lang) })
                      : `${found.quantity} × ${t(`admin.desk.period.${found.period}`)}`}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">{t('admin.desk.amount')}</dt>
                  <dd className="text-xl font-bold tabular-nums">
                    {formatMoney(Number(found.total), lang)} {t('admin.spaces.currencyShort')}
                  </dd>
                </div>
              </dl>

              {found.days && (
                <ul className="space-y-1 rounded-lg bg-muted/50 p-3 text-sm">
                  {found.days.map((d) => (
                    <li key={d.starts_at} className="flex justify-between gap-3">
                      <span>
                        {formatDate(d.starts_at, lang)} ·{' '}
                        <span dir="ltr">
                          {new Date(d.starts_at).toLocaleTimeString(locale(lang), {
                            hour: '2-digit',
                            minute: '2-digit',
                            hour12: false,
                          })}{' '}
                          –{' '}
                          {new Date(d.ends_at).toLocaleTimeString(locale(lang), {
                            hour: '2-digit',
                            minute: '2-digit',
                            hour12: false,
                          })}
                        </span>
                      </span>
                      <span className="tabular-nums text-muted-foreground">{formatMoney(Number(d.amount), lang)}</span>
                    </li>
                  ))}
                </ul>
              )}

              {look === 'paid' && found.paid_at && found.payment_method && (
                <Alert>
                  <CircleCheck aria-hidden />
                  <AlertDescription>
                    {t('user.bookings.paidOn', {
                      date: formatDateTime(found.paid_at, lang),
                      method: t(`user.bookings.method.${found.payment_method}`),
                    })}
                  </AlertDescription>
                </Alert>
              )}
              {look === 'cancelled' && (
                <Alert>
                  <AlertDescription>{t('admin.desk.cancelledHelp')}</AlertDescription>
                </Alert>
              )}

              {(look === 'waiting' || look === 'expired') && (
                <div className="space-y-4">
                  {look === 'expired' && (
                    <Alert>
                      <AlertDescription>{t('admin.desk.expiredHelp')}</AlertDescription>
                    </Alert>
                  )}
                  <fieldset className="space-y-2">
                    <legend className="text-sm font-medium">{t('admin.desk.howPaid')}</legend>
                    <RadioGroup
                      value={method}
                      onValueChange={(v) => setMethod(v as DeskMethod)}
                      className="grid-cols-1 sm:grid-cols-2"
                    >
                      {(['cash', 'transfer'] as const).map((m) => (
                        <Label
                          key={m}
                          htmlFor={`method-${m}`}
                          className="flex cursor-pointer items-center gap-3 rounded-lg border p-3 has-[[data-state=checked]]:border-primary has-[[data-state=checked]]:bg-accent"
                        >
                          <RadioGroupItem id={`method-${m}`} value={m} />
                          {m === 'cash' ? (
                            <Banknote className="size-4" aria-hidden />
                          ) : (
                            <Landmark className="size-4" aria-hidden />
                          )}
                          {t(`admin.desk.method.${m}`)}
                        </Label>
                      ))}
                    </RadioGroup>
                  </fieldset>
                  <Button size="lg" className="w-full" disabled={!method} onClick={() => setConfirming(true)}>
                    {t('admin.desk.markPaid')}
                  </Button>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="gap-3 sm:flex-row sm:items-center sm:justify-between">
          <CardTitle>{t('admin.desk.recentTitle')}</CardTitle>
          <Tabs value={list} onValueChange={(v) => setList(v as typeof list)}>
            <TabsList>
              <TabsTrigger value="pending_payment">{t('admin.desk.tabWaiting')}</TabsTrigger>
              <TabsTrigger value="approved">{t('admin.desk.tabPaid')}</TabsTrigger>
            </TabsList>
          </Tabs>
        </CardHeader>
        <CardContent>
          {recent.isPending ? (
            <Skeleton className="h-32 w-full" />
          ) : recent.isError ? (
            <p className="text-sm text-destructive">{t('user.home.loadError')}</p>
          ) : recent.data.length === 0 ? (
            <Empty>
              <EmptyHeader>
                <EmptyTitle>{t('admin.desk.emptyTitle')}</EmptyTitle>
                <EmptyDescription>{t('admin.desk.emptyHelp')}</EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('user.bookings.invoiceNumber')}</TableHead>
                  <TableHead className="hidden sm:table-cell">{t('user.bookings.space')}</TableHead>
                  <TableHead className="hidden sm:table-cell">{t('user.spaces.pick.when')}</TableHead>
                  <TableHead className="text-end">{t('admin.desk.amount')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {recent.data.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell>
                      <Button
                        variant="link"
                        dir="ltr"
                        className="h-auto p-0 font-mono tracking-widest"
                        onClick={() => {
                          search(row.invoice_no)
                          window.scrollTo({ top: 0, behavior: 'smooth' })
                        }}
                      >
                        {formatInvoiceNo(row.invoice_no)}
                      </Button>
                    </TableCell>
                    <TableCell className="hidden sm:table-cell">{row.label ?? '—'}</TableCell>
                    <TableCell className="hidden sm:table-cell">{formatDateTime(row.starts_at, lang)}</TableCell>
                    <TableCell className="text-end tabular-nums">
                      {formatMoney(Number(row.total_amount), lang)}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <AlertDialog open={confirming} onOpenChange={setConfirming}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('admin.desk.confirmTitle')}</AlertDialogTitle>
            <AlertDialogDescription>
              {found && method
                ? t('admin.desk.confirmHelp', {
                    amount: `${formatMoney(Number(found.total), lang)} ${t('admin.spaces.currencyShort')}`,
                    method: t(`admin.desk.method.${method}`),
                  })
                : ''}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('user.org.cancel')}</AlertDialogCancel>
            <AlertDialogAction
              disabled={pay.isPending}
              onClick={(e) => {
                e.preventDefault()
                if (found) pay.mutate(found)
              }}
            >
              {t('admin.desk.markPaid')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
