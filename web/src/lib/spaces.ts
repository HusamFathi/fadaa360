import { supabase } from '@/lib/supabase'

// Rooms and meeting rooms are rented by organizations
export const KINDS = ['room', 'meeting_room'] as const
export type SpaceKind = (typeof KINDS)[number]

export type Rentable = 'org_only' | 'individual'

// The two tabs on the page: rooms (organizations) and shared spaces (individuals)
export type Group = 'org' | 'individual'

// Seat types. Rooms and shared spaces both count how many of each they have.
// Rooms also have a plain chair; shared spaces do not.
export const SEAT_TYPES = ['desk', 'desktop', 'cozy', 'outdoor'] as const
export type SeatType = (typeof SEAT_TYPES)[number]
export const ROOM_SEATING = [...SEAT_TYPES, 'chair'] as const
export type RoomSeating = (typeof ROOM_SEATING)[number]
export type CountKey<K extends string> = `${K}_count`
export const countKey = <K extends string>(kind: K) => `${kind}_count` as CountKey<K>

export const MIN_FLOOR = -5
export const MAX_FLOOR = 100
// Translation key and value for a floor number: ground, floor N or basement N
export const floorKey = (floor: number) =>
  floor === 0
    ? { key: 'admin.spaces.floorName.ground', n: 0 }
    : floor > 0
      ? { key: 'admin.spaces.floorName.up', n: floor }
      : { key: 'admin.spaces.floorName.down', n: -floor }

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

// Extras every shared space has. They are set once for all shared spaces.
export const SHARED_SPACE_AMENITIES: string[] = [
  'wifi',
  'ac',
  'power',
  'printer',
  'copy_machine',
  'coffee_break',
  'water',
  'locker',
]

export type SpacePrice = { id: string; period: Period; amount: number }

export type Space = {
  id: string
  kind: SpaceKind
  name: string
  // Worked out by the database: all seats added together
  capacity: number
  // 0 = ground floor, negative = basement
  floor: number
  rentable_to: Rentable
  active: boolean
  amenities: string[]
  // File paths in the images bucket; the first one is the cover
  images: string[]
  // Opening hours as HH:MM
  opens_at: string | null
  closes_at: string | null
  min_hours_per_day: number | null
  // Current prices only (the ones with no end date)
  prices: SpacePrice[]
} & Record<CountKey<RoomSeating>, number>

export type SpaceInput = {
  kind: SpaceKind
  name: string
  floor: number
  active: boolean
  amenities: string[]
  images: string[]
  opens_at: string | null
  closes_at: string | null
  min_hours_per_day: number | null
  // Blank period = not offered
  prices: Partial<Record<Period, number>>
} & Record<CountKey<RoomSeating>, number>

type SpaceRow = Omit<Space, 'prices'> & {
  space_prices: { id: string; period: Period; amount: number | string; valid_to: string | null }[]
}

export async function listSpaces(): Promise<Space[]> {
  const { data, error } = await supabase
    .from('spaces')
    .select(
      'id, kind, name, capacity, desk_count, desktop_count, cozy_count, outdoor_count, chair_count, floor, rentable_to, active, amenities, images, opens_at, closes_at, min_hours_per_day, space_prices(id, period, amount, valid_to)',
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
    desk_count: input.desk_count,
    desktop_count: input.desktop_count,
    cozy_count: input.cozy_count,
    outdoor_count: input.outdoor_count,
    chair_count: input.chair_count,
    floor: input.floor,
    rentable_to: 'org_only',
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

// Bookings that have not ended and are still alive. Used to warn before switching spaces off.
export async function countFutureBookings(spaceIds: string[]): Promise<number> {
  if (spaceIds.length === 0) return 0
  const { count, error } = await supabase
    .from('bookings')
    .select('id', { count: 'exact', head: true })
    .in('space_id', spaceIds)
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

// Deletes pictures from storage, but only those no space or shared space uses any more
export async function removeUnusedImages(paths: string[]) {
  const unused: string[] = []
  for (const path of paths) {
    const used = await Promise.all(
      (['spaces', 'shared_spaces'] as const).map((table) =>
        supabase.from(table).select('id', { count: 'exact', head: true }).contains('images', [path]),
      ),
    )
    if (used.every((r) => !r.error && r.count === 0)) unused.push(path)
  }
  if (unused.length > 0) await supabase.storage.from(IMAGES_BUCKET).remove(unused)
}
