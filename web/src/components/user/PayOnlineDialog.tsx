import { useQueryClient } from '@tanstack/react-query'
import { CircleCheck, CreditCard } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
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
const KNOWN_ERRORS = ['not_configured', 'payment_rejected', 'invoice_expired', 'not_pending', 'unreachable', 'invalid_input', 'not_found']

// The logos are saved in public/payment-logos (one SVG per method); the name is always shown next to it
function ProviderLogo({ id, className }: { id: ProviderId; className?: string }) {
  return <img src={`/payment-logos/${id}.svg`} alt="" loading="lazy" className={`object-contain ${className ?? ''}`} />
}

// Pay one invoice online: pick a method, give the number, then the code the person receives by SMS.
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

  const [provider, setProvider] = useState<ProviderId>('sadad')
  const [identifier, setIdentifier] = useState('')
  const [birthyear, setBirthyear] = useState('')
  const [otp, setOtp] = useState('')
  const [paymentId, setPaymentId] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<PayError | null>(null)
  const [done, setDone] = useState<PayStatus | null>(null)

  const rules = PROVIDERS.find((p) => p.id === provider)!

  function refresh() {
    void queryClient.invalidateQueries({ queryKey: ['my-seat-bookings'] })
    void queryClient.invalidateQueries({ queryKey: ['my-room-invoices'] })
  }

  function close() {
    // After a payment the lists must show it, whichever way the dialog is closed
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
    if (!target) return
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
      ? t(`user.pay.dafaCodes.${e.dafaCode}`, { defaultValue: t('user.pay.errors.payment_rejected') })
      : t(`user.pay.errors.${KNOWN_ERRORS.includes(e.code) ? e.code : 'unknown'}`)

  const outcome = done?.paid ? done.result : null
  const money = target ? `${formatMoney(target.amount, i18n.language)} ${t('admin.spaces.currencyShort')}` : ''

  return (
    <Dialog open={!!target} onOpenChange={(open) => !open && !busy && close()}>
      <DialogContent className="sm:max-w-md">
        {target && (
          <>
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <CreditCard className="size-5 text-primary" aria-hidden />
                {t('user.pay.title')}
              </DialogTitle>
              <DialogDescription>
                {t('user.pay.invoice', { no: formatInvoiceNo(target.invoiceNo) })} · {money}
              </DialogDescription>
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
                  <p className="text-lg font-semibold">{t('user.pay.success')}</p>
                  <p className="text-sm text-muted-foreground">{t(`user.pay.outcome.${outcome}`)}</p>
                </div>
                <DialogFooter>
                  <Button onClick={close}>{t('user.bookings.done')}</Button>
                </DialogFooter>
              </>
            ) : paymentId ? (
              <>
                <div className="space-y-2">
                  <ProviderLogo id={provider} className="mx-auto mb-2 h-10 w-28" />
                  <Label htmlFor="pay-otp">{t('user.pay.otpLabel')}</Label>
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
                  <p className="text-sm text-muted-foreground">{t('user.pay.otpHelp')}</p>
                </div>
                <DialogFooter>
                  <Button disabled={busy || otp.length < 3} onClick={() => void confirm()}>
                    {busy ? t('user.pay.confirming') : t('user.pay.confirm', { amount: money })}
                  </Button>
                </DialogFooter>
              </>
            ) : (
              <>
                <div className="space-y-2">
                  <Label>{t('user.pay.chooseMethod')}</Label>
                  <RadioGroup
                    value={provider}
                    onValueChange={(v) => {
                      setProvider(v as ProviderId)
                      setIdentifier('')
                      setError(null)
                    }}
                    className="grid-cols-2"
                  >
                    {PROVIDERS.map((p) => (
                      <Label
                        key={p.id}
                        htmlFor={`pay-${p.id}`}
                        className="relative flex cursor-pointer flex-col items-center gap-2 rounded-lg border p-3 pt-5 has-data-checked:border-primary has-data-checked:bg-accent/50"
                      >
                        <RadioGroupItem id={`pay-${p.id}`} value={p.id} className="absolute top-2 start-2" />
                        <ProviderLogo id={p.id} className="h-9 w-24" />
                        <span className="text-xs font-medium">{t(`user.pay.providers.${p.id}`)}</span>
                      </Label>
                    ))}
                  </RadioGroup>
                </div>

                {rules.identifier === 'none' ? (
                  <p className="rounded-lg bg-muted p-3 text-sm">{t('user.pay.cardRedirect')}</p>
                ) : (
                  <div className="space-y-3">
                    <div className="space-y-2">
                      <Label htmlFor="pay-id">
                        {t(rules.identifier === 'phone' ? 'user.pay.phoneLabel' : 'user.pay.cardLabel')}
                      </Label>
                      <Input
                        id="pay-id"
                        dir="ltr"
                        inputMode="numeric"
                        autoComplete="off"
                        placeholder={rules.identifier === 'phone' ? '09XXXXXXXX' : ''}
                        value={identifier}
                        onChange={(e) => setIdentifier(e.target.value)}
                      />
                    </div>
                    {rules.birthyear && (
                      <div className="space-y-2">
                        <Label htmlFor="pay-birthyear">{t('user.pay.birthyearLabel')}</Label>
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
                    {busy ? t('user.pay.starting') : t('user.pay.pay', { amount: money })}
                  </Button>
                </DialogFooter>
              </>
            )}
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}
