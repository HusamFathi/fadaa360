import { Check, Copy, CreditCard, ReceiptText } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { PayOnlineDialog, type PayTarget } from '@/components/user/PayOnlineDialog'
import type { InvoiceKind } from '@/lib/dafaPay'
import { formatDateTime, formatMoney, formatNumber } from '@/lib/format'
import { formatInvoiceNo } from '@/lib/seatBookings'

// What the dialog needs from either kind of invoice. A seat has a time range; a room request has a number of days.
export type InvoiceInfo = {
  // Which invoice this is, so it can be paid online
  id: string
  kind: InvoiceKind
  invoice_no: string
  total: number
  hold_expires_at: string
  starts_at?: string
  ends_at?: string
  days?: number
}

// Shown right after booking. The amount and paying online come first; the invoice number is only a small
// reference for the person who would rather pay at the desk.
export function InvoiceDialog({
  invoice,
  spaceName,
  onClose,
}: {
  invoice: InvoiceInfo | null
  spaceName: string
  onClose: () => void
}) {
  const { t, i18n } = useTranslation()
  const lang = i18n.language
  const [copied, setCopied] = useState(false)
  const [paying, setPaying] = useState<PayTarget | null>(null)

  async function copy() {
    if (!invoice) return
    try {
      await navigator.clipboard.writeText(invoice.invoice_no)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      toast.error(t('user.bookings.copyFailed'))
    }
  }

  return (
    <>
      <Dialog open={!!invoice && !paying} onOpenChange={(open) => !open && onClose()}>
        <DialogContent className="sm:max-w-md">
          {invoice && (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <ReceiptText className="size-5 text-primary" aria-hidden />
                  {t('user.bookings.invoiceTitle')}
                </DialogTitle>
                <DialogDescription>{t('user.bookings.invoiceHelp')}</DialogDescription>
              </DialogHeader>

              <div className="space-y-4">
                <div className="rounded-xl border bg-accent/50 p-4 text-center">
                  <p className="text-xs text-muted-foreground">{t('user.bookings.totalToPay')}</p>
                  <p className="text-4xl font-bold tabular-nums text-primary">
                    {formatMoney(invoice.total, lang)}{' '}
                    <span className="text-lg font-semibold">{t('admin.spaces.currencyShort')}</span>
                  </p>
                  <p className="mt-2 text-sm text-muted-foreground">
                    {t('user.bookings.payBy', { time: formatDateTime(invoice.hold_expires_at, lang) })}
                  </p>
                </div>

                <dl className="space-y-2 text-sm">
                  <div className="flex justify-between gap-4">
                    <dt className="text-muted-foreground">{t('user.bookings.space')}</dt>
                    <dd className="text-end">{spaceName}</dd>
                  </div>
                  {invoice.days !== undefined ? (
                    <div className="flex justify-between gap-4">
                      <dt className="text-muted-foreground">{t('user.rooms.daysLabel')}</dt>
                      <dd className="text-end">
                        {t('user.rooms.daysCount', { formatted: formatNumber(invoice.days, lang) })}
                      </dd>
                    </div>
                  ) : (
                    invoice.starts_at &&
                    invoice.ends_at && (
                      <div className="flex justify-between gap-4">
                        <dt className="text-muted-foreground">{t('user.spaces.pick.when')}</dt>
                        <dd className="text-end">
                          {formatDateTime(invoice.starts_at, lang)} → {formatDateTime(invoice.ends_at, lang)}
                        </dd>
                      </div>
                    )
                  )}
                </dl>

                <Button
                  size="lg"
                  className="h-11 w-full text-base"
                  onClick={() =>
                    setPaying({
                      kind: invoice.kind,
                      id: invoice.id,
                      invoiceNo: invoice.invoice_no,
                      amount: invoice.total,
                    })
                  }
                >
                  <CreditCard />
                  {t('user.bookings.payOnline')}
                </Button>

                {/* The way without paying online: small on purpose */}
                <div className="space-y-1 rounded-lg bg-muted/50 p-3 text-xs text-muted-foreground">
                  <p>{t('user.bookings.payAtDesk')}</p>
                  <div className="flex items-center gap-1">
                    <span>{t('user.bookings.invoiceNumber')}:</span>
                    <span dir="ltr" className="font-mono text-sm font-semibold text-foreground">
                      {formatInvoiceNo(invoice.invoice_no)}
                    </span>
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={t('user.bookings.copy')}
                      onClick={() => void copy()}
                    >
                      {copied ? <Check /> : <Copy />}
                    </Button>
                  </div>
                </div>
              </div>

              <DialogFooter>
                <Button asChild variant="outline">
                  <Link to="/app/bookings">{t('user.bookings.myBookings')}</Link>
                </Button>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Paid here: the booking is confirmed, so the invoice box has nothing left to say */}
      <PayOnlineDialog key={paying?.id ?? 'none'} target={paying} onClose={() => setPaying(null)} onPaid={onClose} />
    </>
  )
}
