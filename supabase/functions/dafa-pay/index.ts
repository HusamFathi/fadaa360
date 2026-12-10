// dafa-pay: the person pays one of their invoices (seat booking or room invoice) online through Dafa.
//
// Actions (POST, JSON, signed-in person; the platform verifies the JWT, verify_jwt = true):
//   initiate  { kind: 'seat'|'room', id, provider, user_identifier?, birthyear? }
//             -> { payment_id, requires_otp } or, for bank cards, { payment_id, payment_page_url } to redirect to
//   confirm   { payment_id, otp }       -> { paid, result }
//   status    { kind, id }              -> { paid, result }   (after the bank-card page sends the person back)
//
// The amount always comes from the invoice in the database, never from the request. A payment counts only when
// Dafa's own status call says is_paid for that exact amount (see settle() in _shared/dafa.ts).
// Runs with the service key: the browser cannot read or write online_payments.
// A business answer is HTTP 200; a problem is { error: 'code' } with an error status.
import { claims, cors, json } from '../_shared/doorCode.ts'
import {
  APP_URL,
  confirmPayment,
  DafaError,
  initiatePayment,
  isProvider,
  type OnlinePayment,
  PROVIDERS,
  sameAmount,
  serviceClient,
  settle,
} from '../_shared/dafa.ts'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const PHONE = /^9\d{8}$/ // 9XXXXXXXX, without 0 or +218
const CARD = /^\d{8,19}$/
const OTP = /^\d{3,10}$/

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405)

  const { sub } = claims(req)
  if (!sub) return json({ error: 'unauthorized' }, 401)

  let body: Record<string, unknown>
  try {
    body = await req.json()
  } catch {
    return json({ error: 'bad_request' }, 400)
  }

  const db = serviceClient()

  // Who is asking: a normal, active, non-deleted profile
  const { data: me } = await db
    .from('profiles')
    .select('id, is_active, anonymized_at')
    .eq('auth_user_id', sub)
    .maybeSingle()
  if (!me || me.is_active === false || me.anonymized_at) return json({ error: 'forbidden' }, 403)

  // The invoice, if this person may pay it: their own, or one of an organization they are an active member of
  async function loadInvoice(kind: string, id: string) {
    if (kind !== 'seat' && kind !== 'room') return null
    if (!UUID.test(id)) return null
    const table = kind === 'seat' ? 'seat_bookings' : 'room_invoices'
    const columns = kind === 'seat' ? 'id, booked_by, status, total_amount, hold_expires_at' : 'id, booked_by, org_id, status, total_amount, hold_expires_at'
    const { data } = await db.from(table).select(columns).eq('id', id).maybeSingle()
    if (!data) return null
    const row = data as unknown as {
      id: string
      booked_by: string
      org_id?: string
      status: string
      total_amount: string | number
      hold_expires_at: string
    }
    let mine = row.booked_by === me!.id
    if (!mine && kind === 'room' && row.org_id) {
      const { data: member } = await db
        .from('org_members')
        .select('profile_id')
        .eq('org_id', row.org_id)
        .eq('profile_id', me!.id)
        .eq('status', 'active')
        .maybeSingle()
      mine = !!member
    }
    return mine ? { kind: kind as 'seat' | 'room', ...row } : null
  }

  try {
    // ---------------------------------------------------------------- initiate
    if (body.action === 'initiate') {
      const invoice = await loadInvoice(String(body.kind ?? ''), String(body.id ?? ''))
      if (!invoice) return json({ error: 'not_found' }, 404)
      if (invoice.status !== 'pending_payment') return json({ error: 'not_pending' }, 409)
      if (new Date(invoice.hold_expires_at).getTime() <= Date.now()) return json({ error: 'invoice_expired' }, 409)
      const amount = Number(invoice.total_amount)
      if (!(amount > 0)) return json({ error: 'nothing_to_pay' }, 409)

      const provider = body.provider
      if (!isProvider(provider)) return json({ error: 'invalid_input' }, 400)
      const rules = PROVIDERS[provider]

      let userIdentifier: string | undefined
      if (rules.identifier !== 'none') {
        userIdentifier = String(body.user_identifier ?? '').replace(/[\s-]/g, '')
        if (!(rules.identifier === 'phone' ? PHONE : CARD).test(userIdentifier)) return json({ error: 'invalid_input' }, 400)
      }
      let birthyear: number | undefined
      if (rules.birthyear) {
        birthyear = Number(body.birthyear)
        if (!Number.isInteger(birthyear) || birthyear < 1900 || birthyear > new Date().getFullYear()) {
          return json({ error: 'invalid_input' }, 400)
        }
      }

      const remote = await initiatePayment({
        provider,
        amount: amount.toFixed(3),
        user_identifier: userIdentifier,
        birthyear,
        callback_url: `${Deno.env.get('SUPABASE_URL')}/functions/v1/dafa-webhook`,
        // Bank cards only: where the checkout page's "Continue" button goes. Reaching it proves nothing; `status` does.
        return_url: provider === 'moamalat' ? `${APP_URL}/app/bookings?paid=${invoice.kind}:${invoice.id}` : undefined,
      })
      if (!sameAmount(remote.amount_str ?? remote.amount, amount)) {
        console.error('dafa initiate returned another amount', remote.id)
        return json({ error: 'bad_response' }, 502)
      }

      const isTest = remote.workspace?.is_test ?? (Deno.env.get('DAFA_API_KEY') ?? '').startsWith('dafa_test_')
      const { error: insertError } = await db.from('online_payments').insert({
        dafa_id: remote.id,
        seat_booking_id: invoice.kind === 'seat' ? invoice.id : null,
        room_invoice_id: invoice.kind === 'room' ? invoice.id : null,
        provider,
        amount: amount.toFixed(3),
        created_by: me.id,
        is_test: isTest,
      })
      if (insertError) {
        console.error('online_payments insert failed', insertError.message)
        return json({ error: 'server_error' }, 500)
      }

      return provider === 'moamalat' && remote.payment_page_url
        ? json({ payment_id: remote.id, requires_otp: false, payment_page_url: remote.payment_page_url })
        : json({ payment_id: remote.id, requires_otp: true })
    }

    // ---------------------------------------------------------------- confirm
    if (body.action === 'confirm') {
      const paymentId = String(body.payment_id ?? '')
      const otp = String(body.otp ?? '').trim()
      if (!paymentId || !OTP.test(otp)) return json({ error: 'invalid_input' }, 400)

      const { data: op } = await db.from('online_payments').select('*').eq('dafa_id', paymentId).maybeSingle()
      if (!op || op.created_by !== me.id) return json({ error: 'not_found' }, 404)
      const payment = op as OnlinePayment
      // Bank cards are never confirmed with an OTP: the checkout page does it
      if (payment.provider === 'moamalat') return json({ error: 'invalid_input' }, 400)

      if (payment.status !== 'paid') await confirmPayment(payment.dafa_id, otp)
      // Whatever confirm said, the status call decides
      return json(await settle(db, payment))
    }

    // ---------------------------------------------------------------- status
    if (body.action === 'status') {
      const invoice = await loadInvoice(String(body.kind ?? ''), String(body.id ?? ''))
      if (!invoice) return json({ error: 'not_found' }, 404)
      const { data: ops } = await db
        .from('online_payments')
        .select('*')
        .eq(invoice.kind === 'seat' ? 'seat_booking_id' : 'room_invoice_id', invoice.id)
        .eq('created_by', me.id)
        .order('created_at', { ascending: false })
        .limit(5)
      for (const op of (ops ?? []) as OnlinePayment[]) {
        const done = await settle(db, op)
        if (done.paid) return json(done)
      }
      return json({ paid: false })
    }

    return json({ error: 'unknown_action' }, 400)
  } catch (e) {
    if (e instanceof DafaError) {
      if (e.kind === 'not_configured') return json({ error: 'not_configured' }, 503)
      if (e.kind === 'rejected') {
        // The bank said no (wrong OTP, declined, not enough money...): the person can try again
        return json({ error: 'payment_rejected', dafa_code: e.code }, e.status === 404 ? 404 : 400)
      }
      console.error('dafa', e.message)
      return json({ error: e.kind === 'unreachable' ? 'unreachable' : 'bad_response' }, 502)
    }
    console.error('dafa-pay failed', e instanceof Error ? e.message : String(e))
    return json({ error: 'server_error' }, 500)
  }
})
