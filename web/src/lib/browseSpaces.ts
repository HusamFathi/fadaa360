import { type Period, PERIODS } from '@/lib/spaces'
import { listSharedSpaces, type SharedSpace } from '@/lib/sharedSpaces'

// What a signed-in person can book as an individual: the shared spaces the 360 team switched on.
// The database only returns active ones to a normal user.
export async function listAvailableSpaces(): Promise<SharedSpace[]> {
  const all = await listSharedSpaces()
  return all.filter((s) => s.active)
}

// "Most popular". Nothing records seat bookings yet, so for now it is the newest spaces first.
// Once seat bookings exist this becomes the most booked in the last 30 days.
export function popularSpaces(spaces: SharedSpace[], limit = 5): SharedSpace[] {
  return [...spaces].reverse().slice(0, limit)
}

// Seats still free. There is no seat booking yet, so every seat is free.
export const seatsLeft = (space: SharedSpace) => space.seat_count

// The periods this space offers, in the usual order
export const offeredPeriods = (space: SharedSpace): Period[] => PERIODS.filter((p) => space.prices[p] !== undefined)

// The lowest starting price to show on a card
export function startingPrice(space: SharedSpace): { period: Period; amount: number } | null {
  const first = offeredPeriods(space)[0]
  return first ? { period: first, amount: space.prices[first]! } : null
}

// Price for one seat: hours x hourly price, days x daily price or months x monthly price
export const quote = (space: SharedSpace, period: Period, quantity: number): number | null => {
  const unit = space.prices[period]
  return unit === undefined ? null : Math.round(unit * quantity * 1000) / 1000
}

export const hourOf = (time: string) => Number(time.slice(0, 2))
