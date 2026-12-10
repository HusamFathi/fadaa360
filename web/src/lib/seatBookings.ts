import type { Period } from '@/lib/spaces'
import { supabase } from '@/lib/supabase'

// Problems the database reports as short codes; the screens turn them into a sentence (user.spaces.pick.errors.*)
export const SEAT_ERRORS = [
  'space_not_found',
  'period_not_offered',
  'invalid_quantity',
  'outside_hours',
  'in_the_past',
  'booking_closed',
  'no_seats',
  'not_signed_in',
  'not_found',
  'not_pending',
] as const
export type SeatError = (typeof SEAT_ERRORS)[number] | 'unknown'

const toError = (message: string | undefined): SeatError =>
  (SEAT_ERRORS as readonly string[]).includes(message ?? '') ? (message as SeatError) : 'unknown'

export type SeatChoice = {
  spaceId: string
  period: Period
  // YYYY-MM-DD, the day the booking starts
  date: string
  // Only for hourly bookings
  startHour: number | null
  // Hours, days or months
  quantity: number
}

export type SeatQuote =
  | { error: SeatError }
  | { error?: undefined; starts_at: string; ends_at: string; total: number; free_seats: number; booking_open: boolean }

const params = (c: SeatChoice) => ({
  p_space: c.spaceId,
  p_period: c.period,
  p_date: c.date,
  p_start_hour: c.startHour,
  p_quantity: c.quantity,
})

// The price and the free seats for a choice, worked out by the database in Tripoli time. Saves nothing.
export async function quoteSeat(choice: SeatChoice): Promise<SeatQuote> {
  const { data, error } = await supabase.rpc('quote_seat_booking', params(choice))
  if (error) throw error
  const result = data as unknown as SeatQuote
  return result.error ? { error: toError(result.error) } : result
}

export type SeatInvoice = {
  id: string
  invoice_no: string
  total: number
  starts_at: string
  ends_at: string
  hold_expires_at: string
}

export class SeatBookingError extends Error {
  code: SeatError
  constructor(code: SeatError) {
    super(code)
    this.code = code
  }
}

// Book one seat. Returns the invoice the person takes to the desk.
export async function createSeat(choice: SeatChoice): Promise<SeatInvoice> {
  const { data, error } = await supabase.rpc('create_seat_booking', params(choice))
  if (error) throw new SeatBookingError(toError(error.message))
  return data as unknown as SeatInvoice
}

export async function cancelSeat(id: string): Promise<void> {
  const { error } = await supabase.rpc('cancel_seat_booking', { p_id: id })
  if (error) throw new SeatBookingError(toError(error.message))
}

export type SeatBookingStatus = 'pending_payment' | 'approved' | 'cancelled'

export type MySeatBooking = {
  id: string
  invoice_no: string
  status: SeatBookingStatus
  period: Period
  quantity: number
  starts_at: string
  ends_at: string
  total_amount: number
  hold_expires_at: string
  payment_method: 'cash' | 'transfer' | 'online' | null
  paid_at: string | null
  created_at: string
  shared_spaces: { name: string } | null
}

// The signed-in person's own bookings (the database only returns their own)
export async function listMySeatBookings(profileId: string): Promise<MySeatBooking[]> {
  const { data, error } = await supabase
    .from('seat_bookings')
    .select(
      'id, invoice_no, status, period, quantity, starts_at, ends_at, total_amount, hold_expires_at, payment_method, paid_at, created_at, shared_spaces(name)',
    )
    .eq('booked_by', profileId)
    .order('created_at', { ascending: false })
    .limit(50)
  if (error) throw error
  return data as unknown as MySeatBooking[]
}

// An unpaid invoice whose hold has run out no longer keeps the seat
export const isExpired = (b: Pick<MySeatBooking, 'status' | 'hold_expires_at'>, now = Date.now()) =>
  b.status === 'pending_payment' && new Date(b.hold_expires_at).getTime() <= now

// 6 letters and digits shown in two groups, easier to read out and to type: K7M 4PQ
export const formatInvoiceNo = (no: string) => `${no.slice(0, 3)} ${no.slice(3)}`
