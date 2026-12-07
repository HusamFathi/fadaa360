import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ImageOff, Users } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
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
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardFooter, CardHeader } from '@/components/ui/card'
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from '@/components/ui/empty'
import { Switch } from '@/components/ui/switch'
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

  const switchFor = (space: Space) => (
    <Switch
      checked={space.active}
      aria-label={t('admin.spaces.activeLabel')}
      disabled={busy}
      onCheckedChange={(v) => onSpaceActive(space, v)}
    />
  )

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
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {rooms.map((room) => (
              <Card key={room.id} className={`overflow-hidden pt-0 ${room.active ? '' : 'opacity-60'}`}>
                <div className="aspect-video bg-muted">
                  {room.images[0] ? (
                    <img src={imageUrl(room.images[0])} alt="" className="size-full object-cover" />
                  ) : (
                    <div className="flex size-full items-center justify-center text-muted-foreground">
                      <ImageOff className="size-8" />
                    </div>
                  )}
                </div>
                <CardContent className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h2 className="font-semibold">{room.name}</h2>
                      <p className="text-sm text-muted-foreground">
                        {t(`admin.spaces.kinds.${room.kind}`)} · {floorText(room.floor)}
                      </p>
                    </div>
                    <Badge variant="secondary" className="gap-1" dir="ltr">
                      <Users className="size-3" />
                      {room.capacity}
                    </Badge>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {ROOM_SEATING.filter((k) => room[countKey(k)] > 0).map((k) => (
                      <Badge key={k} variant="secondary">
                        {t(`admin.spaces.seatTypes.${k}`)}: {room[countKey(k)]}
                      </Badge>
                    ))}
                  </div>
                  {room.amenities.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {room.amenities.map((a) => (
                        <Badge key={a} variant="outline">
                          {t(`admin.spaces.amenity.${a}`, { defaultValue: a })}
                        </Badge>
                      ))}
                    </div>
                  )}
                  <div className="flex flex-wrap items-center gap-x-3 text-start text-sm">
                    {room.opens_at && room.closes_at && (
                      <span dir="ltr" className="text-muted-foreground">
                        {room.opens_at} – {room.closes_at}
                      </span>
                    )}
                    <span className="font-medium">{priceText(room)}</span>
                    {room.min_hours_per_day && (
                      <span className="text-muted-foreground">
                        {t('admin.spaces.minShort', { hours: room.min_hours_per_day })}
                      </span>
                    )}
                  </div>
                </CardContent>
                <CardFooter className="justify-between">
                  {switchFor(room)}
                  <Button variant="outline" size="sm" onClick={() => openSpaceForm(room)}>
                    {t('admin.spaces.edit')}
                  </Button>
                </CardFooter>
              </Card>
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

          {sharedSpaces.map((shared) => {
            return (
              <Card key={shared.id} className={shared.active ? undefined : 'opacity-60'}>
                <CardHeader className="flex flex-row flex-wrap items-center gap-3">
                  {shared.images[0] ? (
                    <img src={imageUrl(shared.images[0])} alt="" className="size-14 rounded-md object-cover" />
                  ) : (
                    <div className="flex size-14 items-center justify-center rounded-md bg-muted text-muted-foreground">
                      <ImageOff className="size-5" />
                    </div>
                  )}
                  <div className="min-w-0 flex-1 space-y-1">
                    <h2 className="font-semibold">{shared.name}</h2>
                    <p className="text-sm text-muted-foreground">
                      {floorText(shared.floor)} · {t('admin.shared.seatsCount', { count: shared.seat_count })}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Switch
                      checked={shared.active}
                      aria-label={t('admin.shared.activeLabel')}
                      disabled={busy}
                      onCheckedChange={(v) => onSharedActive(shared, v)}
                    />
                    <Button variant="outline" size="sm" onClick={() => openSharedForm(shared)}>
                      {t('admin.spaces.edit')}
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="space-y-2">
                  <div className="flex flex-wrap gap-1">
                    <Badge variant="secondary">
                      {t(`admin.spaces.seatTypes.${shared.seat_type}`)}: {shared.seat_count}
                    </Badge>
                    {shared.amenities.map((a) => (
                      <Badge key={a} variant="outline">
                        {t(`admin.spaces.amenity.${a}`, { defaultValue: a })}
                      </Badge>
                    ))}
                  </div>
                  <p className="text-sm text-muted-foreground">
                    {shared.opens_at} – {shared.closes_at}
                  </p>
                  <p className="text-sm font-medium">{sharedPriceText(shared)}</p>
                </CardContent>
              </Card>
            )
          })}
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
