import { supabase } from '@/lib/supabase'

export const KINDS = ['room', 'meeting_room', 'desk', 'seat'] as const
export type SpaceKind = (typeof KINDS)[number]

export type Rentable = 'org_only' | 'individual'

// Rooms and meeting rooms are rented by organizations; desks and seats by individual people
export type Group = 'org' | 'individual'
export const GROUP_KINDS: Record<Group, SpaceKind[]> = {
  org: ['room', 'meeting_room'],
  individual: ['seat', 'desk'],
}
export const groupOf = (kind: SpaceKind): Group => (GROUP_KINDS.org.includes(kind) ? 'org' : 'individual')

// Individuals always book a seat; this says what kind of seat it is
export const SEAT_TYPES = ['desk', 'desktop', 'cozy', 'bean_bag'] as const
export type SeatType = (typeof SEAT_TYPES)[number]

export const IMAGES_BUCKET = 'space-images'
export const MAX_IMAGES = 8
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024
export const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp']

export const imageUrl = (path: string) => supabase.storage.from(IMAGES_BUCKET).getPublicUrl(path).data.publicUrl

export const PERIODS = ['hour', 'day', 'month'] as const
export type Period = (typeof PERIODS)[number]

// What a space can offer. The labels live in the locale files under admin.spaces.amenity.*
export const AMENITIES = [
  'whiteboard',
  'projector',
  'screen',
  'video_conf',
  'wifi',
  'ac',
  'power',
  'printer',
  'copy_machine',
  'coffee_break',
  'water',
  'locker',
] as const

// Extras that make sense for one person at a desk or chair (no board, screen or other room equipment)
export const INDIVIDUAL_AMENITIES: string[] = ['wifi', 'power', 'ac', 'printer', 'copy_machine', 'coffee_break', 'water', 'locker']

// Only rooms hold other spaces; desks and seats can sit inside one
export const CAN_HAVE_PARENT: SpaceKind[] = ['desk', 'seat']
export const CAN_BE_PARENT: SpaceKind[] = ['room', 'meeting_room']

export type SpacePrice = { id: string; period: Period; amount: number }

export type Space = {
  id: string
  parent_id: string | null
  kind: SpaceKind
  name: string
  capacity: number
  // Rooms only: desks (a desk with a chair, for a laptop) and chairs (chair only) individuals can use
  desk_count: number
  chair_count: number
  // Seats only: what kind of seat
  seat_type: SeatType | null
  rentable_to: Rentable
  active: boolean
  amenities: string[]
  // File paths in the images bucket; the first one is the cover
  images: string[]
  // Opening hours as HH:MM (rooms only)
  opens_at: string | null
  closes_at: string | null
  min_hours_per_day: number | null
  // Current prices only (the ones with no end date)
  prices: SpacePrice[]
}

export type SpaceInput = {
  kind: SpaceKind
  name: string
  parent_id: string | null
  capacity: number
  desk_count: number
  chair_count: number
  seat_type: SeatType | null
  active: boolean
  amenities: string[]
  images: string[]
  opens_at: string | null
  closes_at: string | null
  min_hours_per_day: number | null
  // Blank period = not offered
  prices: Partial<Record<Period, number>>
}

type SpaceRow = Omit<Space, 'prices'> & {
  space_prices: { id: string; period: Period; amount: number | string; valid_to: string | null }[]
}

export async function listSpaces(): Promise<Space[]> {
  const { data, error } = await supabase
    .from('spaces')
    .select(
      'id, parent_id, kind, name, capacity, desk_count, chair_count, seat_type, rentable_to, active, amenities, images, opens_at, closes_at, min_hours_per_day, space_prices(id, period, amount, valid_to)',
    )
    .order('created_at')
  if (error) throw error
  return (data as unknown as SpaceRow[]).map(({ space_prices, ...space }) => ({
    ...space,
    opens_at: space.opens_at?.slice(0, 5) ?? null,
    closes_at: space.closes_at?.slice(0, 5) ?? null,
    prices: space_prices
      .filter((p) => p.valid_to === null)
      .map((p) => ({ id: p.id, period: p.period, amount: Number(p.amount) })),
  }))
}

function spaceColumns(input: SpaceInput) {
  return {
    kind: input.kind,
    name: input.name.trim(),
    parent_id: input.parent_id,
    capacity: input.capacity,
    desk_count: input.desk_count,
    chair_count: input.chair_count,
    seat_type: input.seat_type,
    rentable_to: groupOf(input.kind) === 'org' ? 'org_only' : 'individual',
    active: input.active,
    amenities: input.amenities,
    images: input.images,
    opens_at: input.opens_at,
    closes_at: input.closes_at,
    min_hours_per_day: input.min_hours_per_day,
  }
}

// Brings the stored prices of one space in line with the form: blank removes, a number adds or updates
async function syncPrices(spaceId: string, wanted: SpaceInput['prices'], current: SpacePrice[]) {
  for (const period of PERIODS) {
    const amount = wanted[period]
    const existing = current.find((p) => p.period === period)
    if (amount === undefined) {
      if (existing) {
        const { error } = await supabase.from('space_prices').delete().eq('id', existing.id)
        if (error) throw error
      }
    } else if (existing) {
      if (existing.amount !== amount) {
        const { error } = await supabase.from('space_prices').update({ amount }).eq('id', existing.id)
        if (error) throw error
      }
    } else {
      const { error } = await supabase.from('space_prices').insert({ space_id: spaceId, period, amount })
      if (error) throw error
    }
  }
}

export async function updateSpace(space: Space, input: SpaceInput) {
  const { error } = await supabase.from('spaces').update(spaceColumns(input)).eq('id', space.id)
  if (error) throw error
  await syncPrices(space.id, input.prices, space.prices)
}

// Creates one space per name, all with the same settings and prices
export async function createSpaces(input: SpaceInput, names: string[]) {
  const rows = names.map((name) => spaceColumns({ ...input, name }))
  const { data, error } = await supabase.from('spaces').insert(rows).select('id')
  if (error) throw error
  for (const created of data) await syncPrices(created.id, input.prices, [])
}

export async function setSpaceActive(id: string, active: boolean) {
  const { error } = await supabase.from('spaces').update({ active }).eq('id', id)
  if (error) throw error
}

// Bookings that have not ended and are still alive. Used to warn before switching a space off.
export async function countFutureBookings(spaceId: string): Promise<number> {
  const { count, error } = await supabase
    .from('bookings')
    .select('id', { count: 'exact', head: true })
    .eq('space_id', spaceId)
    .gt('ends_at', new Date().toISOString())
    .in('status', ['pending_payment', 'pending_approval', 'approved'])
  if (error) throw error
  return count ?? 0
}

// Uploads new pictures and returns their paths. Every file gets its own random name.
export async function uploadSpaceImages(files: File[]): Promise<string[]> {
  const paths: string[] = []
  for (const file of files) {
    const ext = file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg'
    const path = `${crypto.randomUUID()}.${ext}`
    const { error } = await supabase.storage.from(IMAGES_BUCKET).upload(path, file, { contentType: file.type })
    if (error) {
      await supabase.storage.from(IMAGES_BUCKET).remove(paths)
      throw error
    }
    paths.push(path)
  }
  return paths
}

// Deletes pictures from storage, but only those no space uses any more (several spaces can share one)
export async function removeUnusedImages(paths: string[]) {
  const unused: string[] = []
  for (const path of paths) {
    const { count, error } = await supabase
      .from('spaces')
      .select('id', { count: 'exact', head: true })
      .contains('images', [path])
    if (!error && count === 0) unused.push(path)
  }
  if (unused.length > 0) await supabase.storage.from(IMAGES_BUCKET).remove(unused)
}
