import { listSpaces, type Space } from '@/lib/spaces'
import { supabase } from '@/lib/supabase'

// Problems the database reports as short codes; the screens turn them into a sentence (user.rooms.errors.*)
export const ROOM_ERRORS = [
  'space_not_found',
  'not_for_orgs',
  'not_member',
  'org_not_verified',
  'invalid_days',
  'duplicate_day',
  'too_short',
  'outside_hours',
  'in_the_past',
  'no_price',
  'taken',
  'not_signed_in',
  'not_found',
  'not_pending',
] as const
export type RoomError = (typeof ROOM_ERRORS)[number] | 'unknown'

const toError = (message: string | undefined): RoomError =>
  (ROOM_ERRORS as readonly string[]).includes(message ?? '') ? (message as RoomError) : 'unknown'

export class RoomBookingError extends Error {
  code: RoomError
  // The day the problem is about (YYYY-MM-DD), when the database says which
  day: string | null
  constructor(code: RoomError, day: string | null = null) {
    super(code)
    this.code = code
    this.day = day
  }
}

// One day of a request: whole hours, in Tripoli time
export type RoomDay = { date: string; from: number; to: number }

export type PlannedDay = RoomDay & {
  hours: number
  amount: number | null
  starts_at: string
  ends_at: string
  error: RoomError | null
}

export type RoomPlan = { days: PlannedDay[]; total: number }
export type RoomQuote = { error: RoomError } | ({ error?: undefined } & RoomPlan)

// Rooms an organization can book: active, not individuals-only, with at least one price
export async function listBookableRooms(): Promise<Space[]> {
  const all = await listSpaces()
  return all.filter((s) => s.active && s.rentable_to !== 'individual' && s.prices.length > 0)
}

// The same price rule as the database, for an instant total while the person picks hours:
// hours x hourly price, never more than the full-day price; no hourly price = the day price
export function dayPrice(space: Space, hours: number): number | null {
  const hourly = space.prices.find((p) => p.period === 'hour')?.amount
  const daily = space.prices.find((p) => p.period === 'day')?.amount
  if (hourly === undefined && daily === undefined) return null
  if (hourly === undefined) return daily ?? null
  const byHours = Math.round(hourly * hours * 1000) / 1000
  return daily === undefined ? byHours : Math.min(byHours, daily)
}

// The database checks every day (hours, opening times, taken slots) and prices the request. Saves nothing.
export async function quoteRoom(spaceId: string, days: RoomDay[]): Promise<RoomQuote> {
  const { data, error } = await supabase.rpc('quote_room_booking', { p_space: spaceId, p_days: days })
  if (error) throw error
  const result = data as unknown as RoomQuote
  if (result.error) return { error: toError(result.error) }
  return { ...result, days: result.days.map((d) => ({ ...d, error: d.error ? toError(d.error) : null })) }
}

export type RoomInvoice = {
  id: string
  invoice_no: string
  total: number
  hold_expires_at: string
  days: PlannedDay[]
}

export async function createRoom(spaceId: string, orgId: string, days: RoomDay[]): Promise<RoomInvoice> {
  const { data, error } = await supabase.rpc('create_room_booking', { p_space: spaceId, p_org: orgId, p_days: days })
  if (error) throw new RoomBookingError(toError(error.message), error.details || null)
  return data as unknown as RoomInvoice
}

export async function cancelRoomInvoice(id: string): Promise<void> {
  const { error } = await supabase.rpc('cancel_room_invoice', { p_id: id })
  if (error) throw new RoomBookingError(toError(error.message))
}

export type MyRoomInvoice = {
  id: string
  invoice_no: string
  status: 'pending_payment' | 'approved' | 'cancelled'
  total_amount: number
  hold_expires_at: string
  payment_method: 'cash' | 'transfer' | 'online' | null
  paid_at: string | null
  created_at: string
  organizations: { name: string } | null
  bookings: { id: string; starts_at: string; ends_at: string; total_amount: number; spaces: { name: string } | null }[]
}

// The room invoices of the person's organizations (the database only returns the ones they may see)
export async function listMyRoomInvoices(): Promise<MyRoomInvoice[]> {
  const { data, error } = await supabase
    .from('room_invoices')
    .select(
      'id, invoice_no, status, total_amount, hold_expires_at, payment_method, paid_at, created_at, organizations(name), bookings(id, starts_at, ends_at, total_amount, spaces(name))',
    )
    .order('created_at', { ascending: false })
    .limit(30)
  if (error) throw error
  const rows = data as unknown as MyRoomInvoice[]
  return rows.map((r) => ({ ...r, bookings: [...r.bookings].sort((a, b) => a.starts_at.localeCompare(b.starts_at)) }))
}

export const isRoomInvoiceExpired = (i: Pick<MyRoomInvoice, 'status' | 'hold_expires_at'>, now = Date.now()) =>
  i.status === 'pending_payment' && new Date(i.hold_expires_at).getTime() <= now
