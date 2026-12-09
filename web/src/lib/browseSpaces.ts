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

// Turn this on when the booking functions exist. Until then no space can be booked yet.
export const BOOKING_OPEN = false

// Can this space be booked?
//   bookable    people can book it now
//   soon        it will be bookable, but booking is not open yet
//   full        every seat is taken
//   unavailable it has no price, so it cannot be booked
export type SpaceStatus = 'bookable' | 'soon' | 'full' | 'unavailable'

export function spaceStatus(space: SharedSpace): SpaceStatus {
  if (offeredPeriods(space).length === 0) return 'unavailable'
  if (seatsLeft(space) < 1) return 'full'
  return BOOKING_OPEN ? 'bookable' : 'soon'
}

const minutesOf = (time: string) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5))

// Is the space inside its opening hours right now? Returns the time to show next to it.
export function openState(space: SharedSpace, now: Date): { open: boolean; time: string } {
  const minutes = now.getHours() * 60 + now.getMinutes()
  const open = minutes >= minutesOf(space.opens_at) && minutes < minutesOf(space.closes_at)
  return { open, time: open ? space.closes_at : space.opens_at }
}
