import { type Period, type SeatType } from '@/lib/spaces'
import { supabase } from '@/lib/supabase'

// A shared space is a group of seats that individual people can book, e.g. "Open Space".
// It has exactly one seat type (several types = several shared spaces), its own extras,
// opening hours and one price for every seat. People book it one by one.
export type SharedSpace = {
  id: string
  name: string
  floor: number
  images: string[]
  active: boolean
  // The 360 team switched booking on for this space
  booking_open: boolean
  seat_type: SeatType
  // How many seats it has (this is its capacity)
  seat_count: number
  // Extras included for the person, e.g. wifi or a coffee break
  amenities: string[]
  opens_at: string
  closes_at: string
  // One price for every seat, whatever its type. Empty = not offered for that period.
  prices: Partial<Record<Period, number>>
}

export type SharedSpaceInput = Omit<SharedSpace, 'id'>

type SharedRow = Omit<SharedSpace, 'prices' | 'opens_at' | 'closes_at'> & {
  opens_at: string | null
  closes_at: string | null
  price_hour: number | string | null
  price_day: number | string | null
  price_month: number | string | null
}

const num = (v: number | string | null) => (v === null ? undefined : Number(v))

export async function listSharedSpaces(): Promise<SharedSpace[]> {
  const { data, error } = await supabase
    .from('shared_spaces')
    .select(
      'id, name, floor, images, active, booking_open, seat_type, seat_count, amenities, opens_at, closes_at, price_hour, price_day, price_month',
    )
    .order('created_at')
  if (error) throw error
  return (data as unknown as SharedRow[]).map(
    ({ price_hour, price_day, price_month, opens_at, closes_at, ...rest }) => ({
      ...rest,
      opens_at: opens_at?.slice(0, 5) ?? '09:00',
      closes_at: closes_at?.slice(0, 5) ?? '17:00',
      prices: { hour: num(price_hour), day: num(price_day), month: num(price_month) },
    }),
  )
}

function sharedColumns(input: SharedSpaceInput) {
  const { prices, ...rest } = input
  return {
    ...rest,
    name: input.name.trim(),
    price_hour: prices.hour ?? null,
    price_day: prices.day ?? null,
    price_month: prices.month ?? null,
  }
}

export async function createSharedSpace(input: SharedSpaceInput) {
  const { error } = await supabase.from('shared_spaces').insert(sharedColumns(input))
  if (error) throw error
}

export async function updateSharedSpace(id: string, input: SharedSpaceInput) {
  const { error } = await supabase.from('shared_spaces').update(sharedColumns(input)).eq('id', id)
  if (error) throw error
}

export async function setSharedSpaceActive(id: string, active: boolean) {
  const { error } = await supabase.from('shared_spaces').update({ active }).eq('id', id)
  if (error) throw error
}
