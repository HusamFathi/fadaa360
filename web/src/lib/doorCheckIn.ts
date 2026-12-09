import { supabase } from '@/lib/supabase'

// The two Edge Functions behind self check-in (design.md E3 and E4)

export type Reason =
  | 'not_registered'
  | 'not_approved'
  | 'wrong_session'
  | 'already_checked_in'
  | 'code_expired'
  | 'session_not_open'

type SessionBrief = { id: string; title: string | null; starts_at: string }

export type CheckInAnswer =
  | { result: 'accepted'; name: string; at: string; session: SessionBrief }
  | {
      result: 'rejected'
      reason: Reason
      name: string
      at?: string
      session: SessionBrief
      correct_session?: SessionBrief
    }

type Result<T> = { data: T; error?: undefined } | { data?: undefined; error: string }

// The functions answer { error: "code" } with an HTTP error status
async function call<T>(fn: string, body: Record<string, unknown>): Promise<Result<T>> {
  const { data, error } = await supabase.functions.invoke(fn, { body })
  if (error) {
    let code = 'unknown'
    try {
      const ctx = (error as { context?: Response }).context
      if (ctx) code = (await ctx.json()).error ?? code
      else code = 'network'
    } catch {
      /* keep "unknown" */
    }
    return { error: code }
  }
  return { data: data as T }
}

// Door screen: the code behind the QR, and how long until it must be replaced
export const getDoorCode = (sessionId: string) =>
  call<{ code: string; expires_in_ms: number }>('door-code', { session_id: sessionId })

// Attendee: ask whether they may enter
export const doorCheckIn = (sessionId: string, code: string) =>
  call<CheckInAnswer>('door-check-in', { session_id: sessionId, code })

// ---- The link inside the QR ----

export const CHECK_IN_PATH = '/app/check-in'

export function checkInUrl(sessionId: string, code: string) {
  const params = new URLSearchParams({ s: sessionId, c: code })
  return `${window.location.origin}${CHECK_IN_PATH}?${params}`
}

// A signed-out person opened a check-in link: remember it through the sign-in, then pick it up again
const PENDING_KEY = 'pending-check-in'
const PENDING_MAX_AGE_MS = 10 * 60_000

export function rememberPendingCheckIn(pathAndQuery: string) {
  if (!pathAndQuery.startsWith(CHECK_IN_PATH)) return
  sessionStorage.setItem(PENDING_KEY, JSON.stringify({ to: pathAndQuery, at: Date.now() }))
}

export function takePendingCheckIn(): string | null {
  const raw = sessionStorage.getItem(PENDING_KEY)
  if (!raw) return null
  sessionStorage.removeItem(PENDING_KEY)
  try {
    const { to, at } = JSON.parse(raw) as { to: string; at: number }
    return Date.now() - at < PENDING_MAX_AGE_MS && to.startsWith(CHECK_IN_PATH) ? to : null
  } catch {
    return null
  }
}

// Reads what the scanner saw. Only links to this site's check-in page count.
export function parseCheckInLink(text: string): { sessionId: string; code: string } | null {
  try {
    const url = new URL(text.trim())
    if (url.origin !== window.location.origin || url.pathname !== CHECK_IN_PATH) return null
    const sessionId = url.searchParams.get('s') ?? ''
    const code = url.searchParams.get('c') ?? ''
    return sessionId && code ? { sessionId, code } : null
  } catch {
    return null
  }
}
