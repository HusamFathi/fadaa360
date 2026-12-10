import type { Period } from '@/lib/spaces'
import { supabase } from '@/lib/supabase'
import type { SeatBookingStatus } from '@/lib/seatBookings'

// Problems the database reports as short codes; the screen turns them into a sentence (admin.desk.errors.*)
export type DeskError =
  | 'forbidden'
  | 'not_found'
  | 'already_paid'
  | 'cancelled'
  | 'no_seats'
  | 'invalid_method'
  | 'unknown'

const CODES: DeskError[] = ['forbidden', 'not_found', 'already_paid', 'cancelled', 'no_seats', 'invalid_method']

export class DeskInvoiceError extends Error {
  code: DeskError
  constructor(message: string | undefined) {
    const code = CODES.find((c) => c === message) ?? 'unknown'
    super(code)
    this.code = code
  }
}

export type DeskMethod = 'cash' | 'transfer'

// What the desk sees for one invoice
export type DeskInvoice = {
  id: string
  invoice_no: string
  status: SeatBookingStatus
  // Unpaid and the 24 hours to pay have run out
  expired: boolean
  total: number
  // Seats are booked by the hour, day or month; a room request has no single period, only days
  kind: 'seat' | 'room'
  period: Period | null
  // Seats: how many hours, days or months. Rooms: how many days.
  quantity: number
  starts_at: string
  ends_at: string
  hold_expires_at: string
  payment_method: DeskMethod | 'online' | null
  paid_at: string | null
  space: string | null
  person: string | null
  // Last 3 digits of the phone, enough to tell two people with the same name apart
  phone_last3: string | null
  // Rooms only: the organization and each day booked
  org: string | null
  days: { starts_at: string; ends_at: string; amount: number }[] | null
}

// Keep only letters and digits, upper case: "k7m 4pq" becomes "K7M4PQ"
export const cleanInvoiceNo = (text: string) => text.replace(/[^A-Za-z0-9]/g, '').toUpperCase()

export async function lookupInvoice(text: string): Promise<DeskInvoice> {
  const { data, error } = await supabase.rpc('lookup_invoice', { p_invoice: cleanInvoiceNo(text) })
  if (error) throw new DeskInvoiceError(error.message)
  return data as unknown as DeskInvoice
}

export async function markPaid(invoiceNo: string, method: DeskMethod) {
  const { error } = await supabase.rpc('mark_invoice_paid', { p_invoice: invoiceNo, p_method: method })
  if (error) throw new DeskInvoiceError(error.message)
}

export type DeskRow = {
  id: string
  invoice_no: string
  status: SeatBookingStatus
  total_amount: number
  starts_at: string
  created_at: string
  kind: 'seat' | 'room'
  // The space (seats) or the organization and room (rooms)
  label: string | null
}

type SeatRow = {
  id: string
  invoice_no: string
  status: SeatBookingStatus
  total_amount: number
  starts_at: string
  created_at: string
  shared_spaces: { name: string } | null
}

type RoomRow = {
  id: string
  invoice_no: string
  status: SeatBookingStatus
  total_amount: number
  created_at: string
  organizations: { name: string } | null
  bookings: { starts_at: string; spaces: { name: string } | null }[]
}

// The latest seat and room invoices together, newest first; the desk can open any of them
export async function listRecentInvoices(status: 'pending_payment' | 'approved'): Promise<DeskRow[]> {
  const [seats, rooms] = await Promise.all([
    supabase
      .from('seat_bookings')
      .select('id, invoice_no, status, total_amount, starts_at, created_at, shared_spaces(name)')
      .eq('status', status)
      .order('created_at', { ascending: false })
      .limit(15),
    supabase
      .from('room_invoices')
      .select(
        'id, invoice_no, status, total_amount, created_at, organizations(name), bookings(starts_at, spaces(name))',
      )
      .eq('status', status)
      .order('created_at', { ascending: false })
      .limit(15),
  ])
  if (seats.error) throw seats.error
  if (rooms.error) throw rooms.error

  const seatRows: DeskRow[] = (seats.data as unknown as SeatRow[]).map((r) => ({
    id: r.id,
    invoice_no: r.invoice_no,
    status: r.status,
    total_amount: r.total_amount,
    starts_at: r.starts_at,
    created_at: r.created_at,
    kind: 'seat',
    label: r.shared_spaces?.name ?? null,
  }))
  const roomRows: DeskRow[] = (rooms.data as unknown as RoomRow[]).map((r) => {
    const first = [...r.bookings].sort((a, b) => a.starts_at.localeCompare(b.starts_at))[0]
    return {
      id: r.id,
      invoice_no: r.invoice_no,
      status: r.status,
      total_amount: r.total_amount,
      starts_at: first?.starts_at ?? r.created_at,
      created_at: r.created_at,
      kind: 'room',
      label: [r.organizations?.name, first?.spaces?.name].filter(Boolean).join(' · ') || null,
    }
  })
  return [...seatRows, ...roomRows].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 15)
}
