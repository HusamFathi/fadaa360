// dafa-webhook: Dafa calls this when a payment we started completes (the callback_url given in dafa-pay).
//
//   POST { "transaction_id": "...", "is_confirmed": true }   header X-Dafa-Environment: test | live
//
// Dafa does not sign the webhook, so its body proves nothing. We only use transaction_id to find our own
// online_payments row, then ask Dafa for that transaction (settle()), and settle the invoice only if Dafa says
// it is paid for the amount we saved. A forged body can at most make us ask Dafa about a transaction we started.
// It can arrive more than once; finalize_online_payment() makes that harmless.
//
// Dafa cannot send a Supabase JWT: this function is deployed with verify_jwt = false (see supabase/config.jsonc).
// Answer 200 within 15 seconds; a 5xx makes Dafa retry (after ~30 s, then ~2 min), which we want for a transient failure.
import { cors, json } from '../_shared/doorCode.ts'
import { type OnlinePayment, serviceClient, settle } from '../_shared/dafa.ts'

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return json({ error: 'method_not_allowed' }, 405)

  let transactionId = ''
  try {
    transactionId = String((await req.json()).transaction_id ?? '')
  } catch {
    return json({ error: 'bad_request' }, 400)
  }
  if (!transactionId || transactionId.length > 100) return json({ error: 'bad_request' }, 400)

  try {
    const db = serviceClient()
    const { data: op } = await db.from('online_payments').select('*').eq('dafa_id', transactionId).maybeSingle()
    // Not ours (or a stray call): nothing to do, and nothing to retry
    if (!op) return json({ ok: true })

    const done = await settle(db, op as OnlinePayment)
    return json({ ok: true, paid: done.paid })
  } catch (e) {
    console.error('dafa-webhook failed', e instanceof Error ? e.message : String(e))
    return json({ error: 'server_error' }, 500)
  }
})
