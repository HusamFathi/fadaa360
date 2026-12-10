import { supabase } from '@/lib/supabase'

// Pay an invoice online through the dafa-pay Edge Function (the Dafa key lives there, never in the browser).
// The amount is never sent: the function reads it from the invoice.

export type InvoiceKind = 'seat' | 'room'

export const PROVIDERS = [
  { id: 'sadad', identifier: 'phone', birthyear: true },
  { id: 'edfali', identifier: 'phone', birthyear: false },
  { id: 'mobicash', identifier: 'card', birthyear: false },
  { id: 'yussor-pay', identifier: 'card', birthyear: false },
  { id: 'masrafi-pay', identifier: 'card', birthyear: false },
  { id: 'sahara-pay', identifier: 'card', birthyear: false },
  // Bank cards: the person enters the card on Dafa's secure page
  { id: 'moamalat', identifier: 'none', birthyear: false },
] as const
export type ProviderId = (typeof PROVIDERS)[number]['id']

// What happened to the invoice once Dafa confirmed the money
export type SettleOutcome = 'approved' | 'already_done' | 'already_paid' | 'cancelled' | 'no_seats'
export type PayStatus = { paid: false } | { paid: true; result: SettleOutcome }

export type PayError = {
  // not_configured: the key is not set on the server; payment_rejected: the bank said no (see dafaCode)
  code: string
  dafaCode: string | null
}

type Result<T> = { data: T; error?: undefined } | { data?: undefined; error: PayError }

// The function answers { error: "code", dafa_code? } with an HTTP error status
async function call<T>(body: Record<string, unknown>): Promise<Result<T>> {
  const { data, error } = await supabase.functions.invoke('dafa-pay', { body })
  if (error) {
    let code = 'unknown'
    let dafaCode: string | null = null
    try {
      const ctx = (error as { context?: Response }).context
      if (ctx) {
        const answer = await ctx.json()
        code = answer.error ?? code
        dafaCode = answer.dafa_code ?? null
      } else code = 'network'
    } catch {
      /* keep "unknown" */
    }
    return { error: { code, dafaCode } }
  }
  return { data: data as T }
}

// Phones are typed as 09XXXXXXXX or +2189XXXXXXXX; Dafa wants 9XXXXXXXX
export function dafaPhone(input: string): string | null {
  const digits = input.replace(/[\s()-]/g, '')
  const m =
    /^0(9\d{8})$/.exec(digits) ??
    /^\+218(9\d{8})$/.exec(digits) ??
    /^00218(9\d{8})$/.exec(digits) ??
    /^(9\d{8})$/.exec(digits)
  return m ? m[1] : null
}

export const cardNumber = (input: string): string | null => {
  const digits = input.replace(/[\s-]/g, '')
  return /^\d{8,19}$/.test(digits) ? digits : null
}

export type InitiateAnswer =
  | { payment_id: string; requires_otp: true }
  | { payment_id: string; requires_otp: false; payment_page_url: string }

export const startPayment = (input: {
  kind: InvoiceKind
  id: string
  provider: ProviderId
  userIdentifier?: string
  birthyear?: number
}) =>
  call<InitiateAnswer>({
    action: 'initiate',
    kind: input.kind,
    id: input.id,
    provider: input.provider,
    user_identifier: input.userIdentifier,
    birthyear: input.birthyear,
  })

export const confirmPayment = (paymentId: string, otp: string) =>
  call<PayStatus>({ action: 'confirm', payment_id: paymentId, otp })

// After the bank-card page sends the person back: ask whether it was paid
export const paymentStatus = (kind: InvoiceKind, id: string) => call<PayStatus>({ action: 'status', kind, id })
