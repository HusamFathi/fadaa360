import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { SpaceCard } from '@/components/admin/SpaceCard'
import { SharedSpaceDialog } from '@/components/admin/SharedSpaceDialog'
import { SpaceDialog } from '@/components/admin/SpaceDialog'
import { Alert, AlertDescription } from '@/components/ui/alert'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from '@/components/ui/empty'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { listSharedSpaces, setSharedSpaceActive, type SharedSpace } from '@/lib/sharedSpaces'
import {
  countFutureBookings,
  countKey,
  floorKey,
  type Group,
  imageUrl,
  listSpaces,
  PERIODS,
  ROOM_SEATING,
  setSpaceActive,
  type Space,
} from '@/lib/spaces'

type SpaceForm = { space: Space | null; key: number } | null
type SharedForm = { sharedSpace: SharedSpace | null; key: number } | null
// Something being switched off that people still have booked
type ConfirmOff = { name: string; bookings: number; run: () => void } | null

// Rooms and meeting rooms are for organizations (cards with pictures).
// Shared spaces are named groups of seats that individual people book.
export default function AdminSpaces() {
  const { t } = useTranslation()
  const queryClient = useQueryClient()

  const [tab, setTab] = useState<Group>('org')
  const [spaceForm, setSpaceForm] = useState<SpaceForm>(null)
  const [sharedForm, setSharedForm] = useState<SharedForm>(null)
  const [confirmOff, setConfirmOff] = useState<ConfirmOff>(null)
  const [error, setError] = useState<string | null>(null)

  const list = useQuery({ queryKey: ['spaces'], queryFn: listSpaces })
  const sharedList = useQuery({ queryKey: ['shared_spaces'], queryFn: listSharedSpaces })
  const spaces = list.data ?? []
  const sharedSpaces = sharedList.data ?? []
  const rooms = spaces
  const loadFailed = list.isError || sharedList.isError

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ['spaces'] })
    void queryClient.invalidateQueries({ queryKey: ['shared_spaces'] })
  }

  const toggleSpace = useMutation({
    mutationFn: ({ id, active }: { id: string; active: boolean }) => setSpaceActive(id, active),
    onSuccess: refresh,
    onError: () => setError('admin.spaces.error.save'),
  })
  const toggleShared = useMutation({
    mutationFn: ({ id, active }: { id: string; active: boolean }) => setSharedSpaceActive(id, active),
    onSuccess: refresh,
    onError: () => setError('admin.spaces.error.save'),
  })

  // Switching something off asks first when people still have it booked
  const askBeforeOff = useMutation({
    mutationFn: async (item: { name: string; spaceIds: string[]; run: () => void }) => ({
      item,
      bookings: await countFutureBookings(item.spaceIds),
    }),
    onSuccess: ({ item, bookings }) => {
      if (bookings === 0) item.run()
      else setConfirmOff({ name: item.name, bookings, run: item.run })
    },
    onError: () => setError('admin.spaces.error.save'),
  })

  const busy = toggleSpace.isPending || toggleShared.isPending || askBeforeOff.isPending

  function onSpaceActive(space: Space, active: boolean) {
    setError(null)
    const run = () => toggleSpace.mutate({ id: space.id, active })
    if (active) run()
    else askBeforeOff.mutate({ name: space.name, spaceIds: [space.id], run })
  }

  function onSharedActive(shared: SharedSpace, active: boolean) {
    setError(null)
    const run = () => toggleShared.mutate({ id: shared.id, active })
    if (active) run()
    else
      askBeforeOff.mutate({
        name: shared.name,
        spaceIds: [shared.id],
        run,
      })
  }

  function openSpaceForm(space: Space | null) {
    setError(null)
    setSpaceForm({ space, key: Date.now() })
  }

  function openSharedForm(sharedSpace: SharedSpace | null) {
    setError(null)
    setSharedForm({ sharedSpace, key: Date.now() })
  }

  function floorText(n: number) {
    const f = floorKey(n)
    return t(f.key, { n: f.n })
  }

  function sharedPriceText(shared: SharedSpace) {
    const parts = PERIODS.flatMap((p) => {
      const amount = shared.prices[p]
      return amount === undefined
        ? []
        : [`${amount} ${t('admin.spaces.currencyShort')} / ${t(`admin.spaces.perShort.${p}`)}`]
    })
    return parts.length === 0 ? '—' : parts.join(' · ')
  }

  function priceText(space: Space) {
    if (space.prices.length === 0) return '—'
    return PERIODS.flatMap((p) => {
      const price = space.prices.find((x) => x.period === p)
      return price ? [`${price.amount} ${t('admin.spaces.currencyShort')} / ${t(`admin.spaces.perShort.${p}`)}`] : []
    }).join(' · ')
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-bold">{t('admin.spaces.title')}</h1>
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => openSpaceForm(null)}>{t('admin.spaces.add.org')}</Button>
          <Button variant="outline" onClick={() => openSharedForm(null)}>
            {t('admin.shared.add')}
          </Button>
        </div>
      </div>

      {(error || loadFailed) && (
        <Alert variant="destructive">
          <AlertDescription>{t(error ?? 'admin.spaces.error.load')}</AlertDescription>
        </Alert>
      )}

      <Tabs value={tab} onValueChange={(v) => setTab(v as Group)}>
        <TabsList>
          <TabsTrigger value="org">
            {t('admin.spaces.tabs.org')} ({rooms.length})
          </TabsTrigger>
          <TabsTrigger value="individual">
            {t('admin.shared.tab')} ({sharedSpaces.length})
          </TabsTrigger>
        </TabsList>

        {/* Rooms and meeting rooms: for organizations */}
        <TabsContent value="org" className="mt-4">
          {list.isLoading && <p className="text-muted-foreground">{t('admin.mfa.loading')}</p>}
          {list.isSuccess && rooms.length === 0 && (
            <p className="rounded-xl border bg-card py-10 text-center text-muted-foreground">
              {t('admin.spaces.empty.org')}
            </p>
          )}
          <div className="grid auto-rows-fr gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {rooms.map((room) => (
              <SpaceCard
                key={room.id}
                image={room.images[0] ? imageUrl(room.images[0]) : undefined}
                name={room.name}
                subtitle={`${t(`admin.spaces.kinds.${room.kind}`)} · ${floorText(room.floor)}`}
                count={room.capacity}
                chips={[
                  ...ROOM_SEATING.filter((k) => room[countKey(k)] > 0).map((k) => ({
                    label: `${t(`admin.spaces.seatTypes.${k}`)}: ${room[countKey(k)]}`,
                    variant: 'secondary' as const,
                  })),
                  ...room.amenities.map((a) => ({
                    label: t(`admin.spaces.amenity.${a}`, { defaultValue: a }),
                    variant: 'outline' as const,
                  })),
                ]}
                meta={[
                  room.opens_at && room.closes_at ? `${room.opens_at}–${room.closes_at}` : '',
                  priceText(room),
                  room.min_hours_per_day ? t('admin.spaces.minShort', { hours: room.min_hours_per_day }) : '',
                ]}
                active={room.active}
                busy={busy}
                switchLabel={t('admin.spaces.activeLabel')}
                onToggle={(v) => onSpaceActive(room, v)}
                onEdit={() => openSpaceForm(room)}
              />
            ))}
          </div>
        </TabsContent>

        {/* Shared spaces: named groups of seats for individual people */}
        <TabsContent value="individual" className="mt-4 space-y-4">
          {(list.isLoading || sharedList.isLoading) && (
            <p className="text-muted-foreground">{t('admin.mfa.loading')}</p>
          )}
          {sharedList.isSuccess && sharedSpaces.length === 0 && (
            <Empty className="border border-dashed">
              <EmptyHeader>
                <EmptyTitle>{t('admin.shared.emptyTitle')}</EmptyTitle>
                <EmptyDescription>{t('admin.shared.emptyHelp')}</EmptyDescription>
              </EmptyHeader>
              <Button onClick={() => openSharedForm(null)}>{t('admin.shared.add')}</Button>
            </Empty>
          )}

          <div className="grid auto-rows-fr gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {sharedSpaces.map((shared) => (
              <SpaceCard
                key={shared.id}
                image={shared.images[0] ? imageUrl(shared.images[0]) : undefined}
                name={shared.name}
                subtitle={`${floorText(shared.floor)} · ${t('admin.shared.seatsCount', { count: shared.seat_count })}`}
                count={shared.seat_count}
                chips={[
                  {
                    label: `${t(`admin.spaces.seatTypes.${shared.seat_type}`)}: ${shared.seat_count}`,
                    variant: 'secondary' as const,
                  },
                  ...shared.amenities.map((a) => ({
                    label: t(`admin.spaces.amenity.${a}`, { defaultValue: a }),
                    variant: 'outline' as const,
                  })),
                ]}
                meta={[
                  shared.opens_at && shared.closes_at ? `${shared.opens_at}–${shared.closes_at}` : '',
                  sharedPriceText(shared),
                ]}
                active={shared.active}
                busy={busy}
                switchLabel={t('admin.shared.activeLabel')}
                onToggle={(v) => onSharedActive(shared, v)}
                onEdit={() => openSharedForm(shared)}
              />
            ))}
          </div>
        </TabsContent>
      </Tabs>

      {spaceForm && (
        <SpaceDialog
          key={spaceForm.key}
          open
          onOpenChange={(open) => !open && setSpaceForm(null)}
          space={spaceForm.space}
        />
      )}

      {sharedForm && (
        <SharedSpaceDialog
          key={sharedForm.key}
          open
          onOpenChange={(open) => !open && setSharedForm(null)}
          sharedSpace={sharedForm.sharedSpace}
        />
      )}

      <AlertDialog open={!!confirmOff} onOpenChange={(open) => !open && setConfirmOff(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('admin.spaces.offTitle', { name: confirmOff?.name })}</AlertDialogTitle>
            <AlertDialogDescription>
              {t('admin.spaces.offHelp', { count: confirmOff?.bookings })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('admin.staff.cancel')}</AlertDialogCancel>
            <AlertDialogAction onClick={() => confirmOff?.run()}>{t('admin.spaces.offConfirm')}</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
