import type { Position } from '@/lib/geo'
import { supabase } from '@/lib/supabase'

// The two Edge Functions behind self check-in (design.md E3 and E4)

export type Reason =
  | 'not_registered'
  | 'not_approved'
  | 'wrong_session'
  | 'already_checked_in'
  | 'code_expired'
  | 'session_not_open'
  | 'too_far'
  | 'location_unavailable'

export type SpaceBrief = { id: string; name: string; floor: number | null }
export type SessionBrief = { id: string; title: string | null; starts_at: string; ends_at?: string }

export type CheckInAnswer =
  | { result: 'accepted'; name: string; at: string; space: SpaceBrief; session: SessionBrief }
  | {
      result: 'rejected'
      reason: Reason
      name: string
      at?: string
      space: SpaceBrief
      session: SessionBrief | null
      correct_session?: SessionBrief & { space?: { name: string; floor: number | null } | null }
      next_session?: SessionBrief | null
      distance_m?: number
    }

// What the door screen needs: the code, and which session is in the room
export type DoorCodeInfo = {
  code: string
  expires_in_ms: number
  space: SpaceBrief
  session: (SessionBrief & { self_check_in: boolean }) | null
  next: (SessionBrief & { self_check_in: boolean }) | null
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

// Door screen: the code behind the room's QR, how long until it must be replaced, and the session in the room
export const getDoorCode = (spaceId: string) => call<DoorCodeInfo>('door-code', { space_id: spaceId })

// Attendee: ask whether they may enter. The position is where the phone is now (null: it could not tell).
export const doorCheckIn = (spaceId: string, code: string, position: Position | null) =>
  call<CheckInAnswer>('door-check-in', { space_id: spaceId, code, position })

// ---- The link inside the QR ----

export const CHECK_IN_PATH = '/app/check-in'

export function checkInUrl(spaceId: string, code: string) {
  const params = new URLSearchParams({ sp: spaceId, c: code })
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
export function parseCheckInLink(text: string): { spaceId: string; code: string } | null {
  try {
    const url = new URL(text.trim())
    if (url.origin !== window.location.origin || url.pathname !== CHECK_IN_PATH) return null
    const spaceId = url.searchParams.get('sp') ?? ''
    const code = url.searchParams.get('c') ?? ''
    return spaceId && code ? { spaceId, code } : null
  } catch {
    return null
  }
}
