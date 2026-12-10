// Shared by `dafa-pay` (the person pays) and `dafa-webhook` (Dafa tells us a payment changed).
//
// The Dafa API in short (https://dev.dafa.ly/api/v1, header X-API-Key):
//   POST /payments/initiate       start a payment
//   POST /payments/{id}/confirm   confirm it with the OTP (every method except bank cards)
//   GET  /payments/{id}           the status: the only thing we trust to say a payment is paid
//
// Configuration (Edge Function secrets, never in the code or the browser):
//   DAFA_API_KEY   required. A dafa_test_... key moves no money; a dafa_live_... key moves real money.
//   DAFA_API_URL   optional. Defaults to the test host below; set it to the live host when going live.
//   APP_URL        optional. The web app address, where bank-card customers return. Defaults to the live site.
import { createClient } from 'npm:@supabase/supabase-js@2'

export const DAFA_API_URL = (Deno.env.get('DAFA_API_URL') ?? 'https://dev.dafa.ly/api/v1').replace(/\/+$/, '')
export const APP_URL = (Deno.env.get('APP_URL') ?? 'https://space360-8d911.web.app').replace(/\/+$/, '')

// The methods we offer, and what each one needs from the customer
export const PROVIDERS = {
  sadad: { identifier: 'phone', birthyear: true },
  edfali: { identifier: 'phone', birthyear: false },
  mobicash: { identifier: 'card', birthyear: false },
  moamalat: { identifier: 'none', birthyear: false }, // bank cards: the customer enters the card on Dafa's page
  'yussor-pay': { identifier: 'card', birthyear: false },
  'masrafi-pay': { identifier: 'card', birthyear: false },
  'sahara-pay': { identifier: 'card', birthyear: false },
} as const
export type ProviderId = keyof typeof PROVIDERS
export const isProvider = (v: unknown): v is ProviderId => typeof v === 'string' && Object.hasOwn(PROVIDERS, v)

export type DafaPayment = {
  id: string
  amount: number
  amount_str: string
  is_paid: boolean
  payment_page_url: string | null
  callback_url: string | null
  created_at: string
  workspace?: { id: string; name: string; is_test: boolean }
}

// A problem from Dafa or from reaching it. `code` is Dafa's data.code (for example PAYER_INSUFFICIENT_FUNDS) when it sent one.
export class DafaError extends Error {
  constructor(
    public kind: 'not_configured' | 'rejected' | 'unreachable' | 'bad_response',
    public status = 0,
    public code: string | null = null,
  ) {
    super(`${kind}${code ? `:${code}` : ''}`)
  }
}

async function request<T>(method: 'GET' | 'POST', path: string, body?: Record<string, unknown>): Promise<T> {
  const key = Deno.env.get('DAFA_API_KEY')
  if (!key) throw new DafaError('not_configured')

  let res: Response
  try {
    res = await fetch(`${DAFA_API_URL}${path}`, {
      method,
      headers: {
        'X-API-Key': key,
        Accept: 'application/json',
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(20_000),
    })
  } catch {
    throw new DafaError('unreachable')
  }

  let payload: unknown = null
  try {
    payload = await res.json()
  } catch {
    /* an empty or non-JSON answer is handled below */
  }

  if (!res.ok) {
    // A declined payment answers 400 with data.code, the same in test and live
    const code = (payload as { data?: { code?: unknown } } | null)?.data?.code
    throw new DafaError('rejected', res.status, typeof code === 'string' ? code : null)
  }
  const p = payload as Partial<DafaPayment> | null
  if (!p || typeof p.id !== 'string' || typeof p.is_paid !== 'boolean') throw new DafaError('bad_response', res.status)
  return p as DafaPayment
}

export type InitiateInput = {
  provider: ProviderId
  amount: string // LYD with three decimals, taken from the invoice
  user_identifier?: string
  birthyear?: number
  callback_url: string
  return_url?: string // bank cards only
}

export const initiatePayment = (input: InitiateInput) =>
  request<DafaPayment>('POST', '/payments/initiate', input as unknown as Record<string, unknown>)

export const confirmPayment = (id: string, otp: string) =>
  request<DafaPayment>('POST', `/payments/${encodeURIComponent(id)}/confirm`, { otp })

export const getPayment = (id: string) => request<DafaPayment>('GET', `/payments/${encodeURIComponent(id)}`)

// Amounts are compared as numbers with three decimals so "50", "50.0" and "50.000" are the same
export const sameAmount = (a: number | string, b: number | string) => Number(a).toFixed(3) === Number(b).toFixed(3)

export function serviceClient() {
  return createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
}

export type OnlinePayment = {
  id: string
  dafa_id: string
  seat_booking_id: string | null
  room_invoice_id: string | null
  provider: ProviderId
  amount: string | number
  status: 'initiated' | 'paid'
  created_by: string
}

export type SettleOutcome = 'approved' | 'already_done' | 'already_paid' | 'cancelled' | 'no_seats'
export type SettleResult = { paid: false } | { paid: true; result: SettleOutcome }

// Ask Dafa whether the transaction is paid, and only then settle the invoice. This is the single place that
// turns "Dafa says paid" into "the invoice is paid": the webhook, the OTP confirm and the bank-card return all end here.
// The webhook body and the confirm answer prove nothing on their own; the status call does.
export async function settle(db: ReturnType<typeof serviceClient>, op: OnlinePayment): Promise<SettleResult> {
  if (op.status === 'paid') return { paid: true, result: 'already_done' }
  const remote = await getPayment(op.dafa_id)
  if (!remote.is_paid) return { paid: false }
  if (!sameAmount(remote.amount_str ?? remote.amount, op.amount)) {
    console.error('dafa amount mismatch', op.dafa_id)
    throw new DafaError('bad_response', 0, 'amount_mismatch')
  }
  const { data, error } = await db.rpc('finalize_online_payment', { p_dafa_id: op.dafa_id })
  if (error) throw new Error(`finalize_failed:${error.message}`)
  return { paid: true, result: (data as { result: SettleOutcome }).result }
}
