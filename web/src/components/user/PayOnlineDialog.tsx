import { useQueryClient } from '@tanstack/react-query'
import { ChevronRight, CircleCheck, CreditCard } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  cardNumber,
  confirmPayment,
  dafaPhone,
  type InvoiceKind,
  type PayError,
  type PayStatus,
  PROVIDERS,
  type ProviderId,
  startPayment,
} from '@/lib/dafaPay'
import { formatMoney } from '@/lib/format'
import { formatInvoiceNo } from '@/lib/seatBookings'

export type PayTarget = { kind: InvoiceKind; id: string; invoiceNo: string; amount: number }

// The messages we have a sentence for; anything else gets the general one
const KNOWN_ERRORS = [
  'not_configured',
  'payment_rejected',
  'invoice_expired',
  'not_pending',
  'unreachable',
  'invalid_input',
  'not_found',
]

// The logos are saved in public/payment-logos (one SVG per method); the name is always shown with it
function ProviderLogo({ id, className }: { id: ProviderId; className?: string }) {
  return <img src={`/payment-logos/${id}.svg`} alt="" loading="lazy" className={`object-contain ${className ?? ''}`} />
}

// Pay one invoice online. The first dialog is the list of methods (logo above the name); pressing one opens a
// second dialog for that method: its number, then the code the person receives by SMS.
// Bank cards go to Dafa's secure page instead and come back to "My bookings".
export function PayOnlineDialog({
  target,
  onClose,
  onPaid,
}: {
  target: PayTarget | null
  onClose: () => void
  onPaid?: () => void
}) {
  const { t, i18n } = useTranslation()
  const queryClient = useQueryClient()

  // The method the person pressed; null while they are still looking at the list
  const [provider, setProvider] = useState<ProviderId | null>(null)
  const [identifier, setIdentifier] = useState('')
  const [birthyear, setBirthyear] = useState('')
  const [otp, setOtp] = useState('')
  const [paymentId, setPaymentId] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<PayError | null>(null)
  const [done, setDone] = useState<PayStatus | null>(null)

  const rules = provider ? PROVIDERS.find((p) => p.id === provider)! : null

  function refresh() {
    void queryClient.invalidateQueries({ queryKey: ['my-seat-bookings'] })
    void queryClient.invalidateQueries({ queryKey: ['my-room-invoices'] })
  }

  // Back to the list of methods, with nothing left over from the last try
  function backToList() {
    setProvider(null)
    setIdentifier('')
    setBirthyear('')
    setOtp('')
    setPaymentId(null)
    setError(null)
    setBusy(false)
  }

  function pick(id: ProviderId) {
    backToList()
    setProvider(id)
  }

  // Close both dialogs. After a payment the lists must show it, whichever way it is closed.
  function closeAll() {
    if (done?.paid) {
      refresh()
      onPaid?.()
    }
    onClose()
  }

  function fail(e: PayError) {
    setError(e)
    setBusy(false)
  }

  async function start() {
    if (!target || !provider || !rules) return
    setError(null)

    let userIdentifier: string | undefined
    if (rules.identifier === 'phone') userIdentifier = dafaPhone(identifier) ?? undefined
    if (rules.identifier === 'card') userIdentifier = cardNumber(identifier) ?? undefined
    const year = Number(birthyear)
    if (
      (rules.identifier !== 'none' && !userIdentifier) ||
      (rules.birthyear && !(Number.isInteger(year) && year >= 1900 && year <= new Date().getFullYear()))
    ) {
      return fail({ code: 'invalid_input', dafaCode: null })
    }

    setBusy(true)
    const res = await startPayment({
      kind: target.kind,
      id: target.id,
      provider,
      userIdentifier,
      birthyear: rules.birthyear ? year : undefined,
    })
    if (res.error) return fail(res.error)
    if (!res.data.requires_otp) {
      // Bank cards: Dafa's page takes the card and sends the person back to My bookings
      window.location.href = res.data.payment_page_url
      return
    }
    setPaymentId(res.data.payment_id)
    setBusy(false)
  }

  async function confirm() {
    if (!paymentId) return
    setError(null)
    setBusy(true)
    const res = await confirmPayment(paymentId, otp.trim())
    if (res.error) return fail(res.error)
    setBusy(false)
    if (res.data.paid) {
      setDone(res.data)
      refresh()
    } else {
      // Dafa has not reported the money yet; the webhook will settle it
      setError({ code: 'payment_rejected', dafaCode: null })
    }
  }

  const errorText = (e: PayError) =>
    e.code === 'payment_rejected' && e.dafaCode
      ? t(`pay.dafaCodes.${e.dafaCode}`, { defaultValue: t('pay.errors.payment_rejected') })
      : t(`pay.errors.${KNOWN_ERRORS.includes(e.code) ? e.code : 'unknown'}`)

  const outcome = done?.paid ? done.result : null
  const money = target ? `${formatMoney(target.amount, i18n.language)} ${t('admin.spaces.currencyShort')}` : ''
  const summary = target ? `${money} · ${t('pay.invoice', { no: formatInvoiceNo(target.invoiceNo) })}` : ''

  return (
    <>
      {/* 1. The methods: one per row on mobile, two columns from sm up */}
      <Dialog open={!!target} onOpenChange={(open) => !open && !busy && closeAll()}>
        <DialogContent className="flex max-h-[90svh] flex-col sm:max-w-lg">
          {target && (
            <>
              <DialogHeader>
                <DialogTitle className="flex items-center gap-2">
                  <CreditCard className="size-5 text-primary" aria-hidden />
                  {t('pay.title')}
                </DialogTitle>
                <DialogDescription>{summary}</DialogDescription>
              </DialogHeader>

              <p className="text-sm font-medium">{t('pay.chooseMethod')}</p>
              <ul className="-mx-1 grid grid-cols-1 gap-2 overflow-y-auto px-1 pb-1 sm:grid-cols-2">
                {PROVIDERS.map((p) => (
                  <li key={p.id}>
                    <Button
                      type="button"
                      variant="outline"
                      className="relative h-auto w-full flex-col gap-2 py-3"
                      onClick={() => pick(p.id)}
                    >
                      <ProviderLogo id={p.id} className="h-10 w-28" />
                      <span className="text-sm font-medium">{t(`pay.providers.${p.id}`)}</span>
                      <ChevronRight className="absolute end-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground sm:hidden rtl:rotate-180" />
                    </Button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* 2. The method that was pressed: its details, the code, and the result */}
      <Dialog
        open={!!target && !!provider}
        onOpenChange={(open) => {
          if (open || busy) return
          // Paid: nothing left to do here. Not paid: back to the list to pick another method.
          if (done?.paid) closeAll()
          else backToList()
        }}
      >
        <DialogContent className="sm:max-w-md">
          {target && provider && rules && (
            <>
              <DialogHeader className="items-center text-center">
                <ProviderLogo id={provider} className="h-12 w-32" />
                <DialogTitle>{t(`pay.providers.${provider}`)}</DialogTitle>
                <DialogDescription>{summary}</DialogDescription>
              </DialogHeader>

              {error && (
                <Alert variant="destructive">
                  <AlertDescription>{errorText(error)}</AlertDescription>
                </Alert>
              )}

              {done ? (
                <>
                  <div className="flex flex-col items-center gap-2 py-4 text-center">
                    <CircleCheck className="size-12 text-success" aria-hidden />
                    <p className="text-lg font-semibold">{t('pay.success')}</p>
                    <p className="text-sm text-muted-foreground">{t(`pay.outcome.${outcome}`)}</p>
                  </div>
                  <DialogFooter>
                    <Button onClick={closeAll}>{t('user.bookings.done')}</Button>
                  </DialogFooter>
                </>
              ) : paymentId ? (
                <>
                  <div className="space-y-2">
                    <Label htmlFor="pay-otp">{t('pay.otpLabel')}</Label>
                    <Input
                      id="pay-otp"
                      dir="ltr"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      maxLength={10}
                      autoFocus
                      value={otp}
                      onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
                    />
                    <p className="text-sm text-muted-foreground">{t('pay.otpHelp')}</p>
                  </div>
                  <DialogFooter>
                    <Button disabled={busy || otp.length < 3} onClick={() => void confirm()}>
                      {busy ? t('pay.confirming') : t('pay.confirm', { amount: money })}
                    </Button>
                  </DialogFooter>
                </>
              ) : (
                <>
                  {rules.identifier === 'none' ? (
                    <p className="rounded-lg bg-muted p-3 text-sm">{t('pay.cardRedirect')}</p>
                  ) : (
                    <div className="space-y-3">
                      <div className="space-y-2">
                        <Label htmlFor="pay-id">
                          {t(rules.identifier === 'phone' ? 'pay.phoneLabel' : 'pay.cardLabel')}
                        </Label>
                        <Input
                          id="pay-id"
                          dir="ltr"
                          inputMode="numeric"
                          autoComplete="off"
                          autoFocus
                          placeholder={rules.identifier === 'phone' ? '09XXXXXXXX' : ''}
                          value={identifier}
                          onChange={(e) => setIdentifier(e.target.value)}
                        />
                      </div>
                      {rules.birthyear && (
                        <div className="space-y-2">
                          <Label htmlFor="pay-birthyear">{t('pay.birthyearLabel')}</Label>
                          <Input
                            id="pay-birthyear"
                            dir="ltr"
                            inputMode="numeric"
                            maxLength={4}
                            placeholder="1995"
                            value={birthyear}
                            onChange={(e) => setBirthyear(e.target.value.replace(/\D/g, ''))}
                          />
                        </div>
                      )}
                    </div>
                  )}

                  <DialogFooter>
                    <Button disabled={busy} onClick={() => void start()}>
                      {busy ? t('pay.starting') : t('pay.pay', { amount: money })}
                    </Button>
                  </DialogFooter>
                </>
              )}
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}
