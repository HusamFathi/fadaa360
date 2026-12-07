import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ImageOff, Users } from 'lucide-react'
import { Fragment, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { SpaceSheet } from '@/components/admin/SpaceSheet'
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
import { Card, CardContent, CardFooter } from '@/components/ui/card'
import { Switch } from '@/components/ui/switch'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  countFutureBookings,
  GROUP_KINDS,
  type Group,
  imageUrl,
  listSpaces,
  PERIODS,
  setSpaceActive,
  type Space,
} from '@/lib/spaces'

type SheetState = { group: Group; space: Space | null; key: number } | null

// Rooms and meeting rooms are for organizations (cards with pictures).
// Desks and seats are for individual people (a compact list grouped by room).
export default function AdminSpaces() {
  const { t } = useTranslation()
  const queryClient = useQueryClient()

  const [tab, setTab] = useState<Group>('org')
  const [sheet, setSheet] = useState<SheetState>(null)
  const [confirmOff, setConfirmOff] = useState<{
    space: Space
    bookings: number
  } | null>(null)
  const [error, setError] = useState<string | null>(null)

  const list = useQuery({ queryKey: ['spaces'], queryFn: listSpaces })
  const spaces = list.data ?? []
  const rooms = spaces.filter((s) => GROUP_KINDS.org.includes(s.kind))
  const seats = spaces.filter((s) => GROUP_KINDS.individual.includes(s.kind))

  const toggle = useMutation({
    mutationFn: ({ id, active }: { id: string; active: boolean }) => setSpaceActive(id, active),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['spaces'] }),
    onError: () => setError('admin.spaces.error.save'),
  })

  // Switching a space off asks first when people still have it booked
  const askBeforeOff = useMutation({
    mutationFn: async (space: Space) => ({
      space,
      bookings: await countFutureBookings(space.id),
    }),
    onSuccess: ({ space, bookings }) => {
      if (bookings === 0) toggle.mutate({ id: space.id, active: false })
      else setConfirmOff({ space, bookings })
    },
    onError: () => setError('admin.spaces.error.save'),
  })

  function onActiveChange(space: Space, active: boolean) {
    setError(null)
    if (active) toggle.mutate({ id: space.id, active: true })
    else askBeforeOff.mutate(space)
  }

  function openSheet(group: Group, space: Space | null) {
    setError(null)
    setSheet({ group, space, key: Date.now() })
  }

  function priceText(space: Space) {
    if (space.prices.length === 0) return '—'
    return PERIODS.flatMap((p) => {
      const price = space.prices.find((x) => x.period === p)
      return price ? [`${price.amount} / ${t(`admin.spaces.perShort.${p}`)}`] : []
    }).join(' · ')
  }

  const switchFor = (space: Space) => (
    <Switch
      checked={space.active}
      aria-label={t('admin.spaces.activeLabel')}
      disabled={toggle.isPending || askBeforeOff.isPending}
      onCheckedChange={(v) => onActiveChange(space, v)}
    />
  )

  // Seats grouped under their room; seats in no room come last
  const seatGroups = [
    ...rooms.map((room) => ({
      room,
      items: seats.filter((s) => s.parent_id === room.id),
    })),
    { room: null, items: seats.filter((s) => s.parent_id === null) },
  ].filter((g) => g.items.length > 0)

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-bold">{t('admin.spaces.title')}</h1>
        <Button onClick={() => openSheet(tab, null)}>{t(`admin.spaces.add.${tab}`)}</Button>
      </div>

      {(error || list.isError) && (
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
            {t('admin.spaces.tabs.individual')} ({seats.length})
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
            {rooms.map((room) => {
              const inside = seats.filter((s) => s.parent_id === room.id).length
              return (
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
                          {t(`admin.spaces.kinds.${room.kind}`)}
                          {inside > 0 && ` · ${t('admin.spaces.inside', { count: inside })}`}
                        </p>
                      </div>
                      <Badge variant="secondary" className="gap-1" dir="ltr">
                        <Users className="size-3" />
                        {room.capacity}
                      </Badge>
                    </div>
                    {(room.desk_count > 0 || room.chair_count > 0) && (
                      <div className="flex flex-wrap gap-1">
                        {room.desk_count > 0 && (
                          <Badge variant="outline">
                            {t('admin.spaces.desksShort', {
                              count: room.desk_count,
                            })}
                          </Badge>
                        )}
                        {room.chair_count > 0 && (
                          <Badge variant="outline">
                            {t('admin.spaces.chairsShort', {
                              count: room.chair_count,
                            })}
                          </Badge>
                        )}
                      </div>
                    )}
                    {room.amenities.length > 0 && (
                      <div className="flex flex-wrap gap-1">
                        {room.amenities.map((a) => (
                          <Badge key={a} variant="outline">
                            {t(`admin.spaces.amenity.${a}`, {
                              defaultValue: a,
                            })}
                          </Badge>
                        ))}
                      </div>
                    )}
                    <div dir="ltr" className="flex flex-wrap items-center gap-x-3 text-start text-sm">
                      {room.opens_at && room.closes_at && (
                        <span className="text-muted-foreground">
                          {room.opens_at} – {room.closes_at}
                        </span>
                      )}
                      <span className="font-medium">{priceText(room)}</span>
                      {room.min_hours_per_day && (
                        <span className="text-muted-foreground">
                          {t('admin.spaces.minShort', {
                            hours: room.min_hours_per_day,
                          })}
                        </span>
                      )}
                    </div>
                  </CardContent>
                  <CardFooter className="justify-between">
                    {switchFor(room)}
                    <Button variant="outline" size="sm" onClick={() => openSheet('org', room)}>
                      {t('admin.spaces.edit')}
                    </Button>
                  </CardFooter>
                </Card>
              )
            })}
          </div>
        </TabsContent>

        {/* Desks and seats: for individual people */}
        <TabsContent value="individual" className="mt-4">
          <div className="rounded-xl border bg-card">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-16" />
                  <TableHead>{t('admin.spaces.name')}</TableHead>
                  <TableHead>{t('admin.spaces.kind')}</TableHead>
                  <TableHead>{t('admin.spaces.amenities')}</TableHead>
                  <TableHead>{t('admin.spaces.prices')}</TableHead>
                  <TableHead>{t('admin.spaces.status')}</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {list.isLoading && (
                  <TableRow>
                    <TableCell colSpan={7} className="text-muted-foreground">
                      {t('admin.mfa.loading')}
                    </TableCell>
                  </TableRow>
                )}
                {list.isSuccess && seats.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={7} className="py-10 text-center text-muted-foreground">
                      {t('admin.spaces.empty.individual')}
                    </TableCell>
                  </TableRow>
                )}
                {seatGroups.map(({ room, items }) => (
                  <Fragment key={room?.id ?? 'none'}>
                    <TableRow className="bg-muted/50 hover:bg-muted/50">
                      <TableCell colSpan={7} className="text-sm font-semibold">
                        {room ? room.name : t('admin.spaces.shared')}
                        <span className="ms-2 font-normal text-muted-foreground">({items.length})</span>
                      </TableCell>
                    </TableRow>
                    {items.map((seat) => (
                      <TableRow key={seat.id} className={seat.active ? undefined : 'opacity-60'}>
                        <TableCell>
                          {seat.images[0] ? (
                            <img src={imageUrl(seat.images[0])} alt="" className="size-10 rounded-md object-cover" />
                          ) : (
                            <div className="flex size-10 items-center justify-center rounded-md bg-muted text-muted-foreground">
                              <ImageOff className="size-4" />
                            </div>
                          )}
                        </TableCell>
                        <TableCell className="font-medium">{seat.name}</TableCell>
                        <TableCell>
                          <Badge variant="secondary">{t(`admin.spaces.seatTypes.${seat.seat_type ?? 'desk'}`)}</Badge>
                        </TableCell>
                        <TableCell>
                          <div className="flex max-w-64 flex-wrap gap-1">
                            {seat.amenities.map((a) => (
                              <Badge key={a} variant="outline">
                                {t(`admin.spaces.amenity.${a}`, {
                                  defaultValue: a,
                                })}
                              </Badge>
                            ))}
                          </div>
                        </TableCell>
                        <TableCell dir="ltr" className="text-start text-sm">
                          {priceText(seat)}
                        </TableCell>
                        <TableCell>{switchFor(seat)}</TableCell>
                        <TableCell className="text-end">
                          <Button variant="outline" size="sm" onClick={() => openSheet('individual', seat)}>
                            {t('admin.spaces.edit')}
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </Fragment>
                ))}
              </TableBody>
            </Table>
          </div>
        </TabsContent>
      </Tabs>

      {sheet && (
        <SpaceSheet
          key={sheet.key}
          open
          onOpenChange={(open) => !open && setSheet(null)}
          group={sheet.group}
          space={sheet.space}
          spaces={spaces}
        />
      )}

      <AlertDialog open={!!confirmOff} onOpenChange={(open) => !open && setConfirmOff(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t('admin.spaces.offTitle', { name: confirmOff?.space.name })}</AlertDialogTitle>
            <AlertDialogDescription>
              {t('admin.spaces.offHelp', { count: confirmOff?.bookings })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t('admin.staff.cancel')}</AlertDialogCancel>
            <AlertDialogAction onClick={() => confirmOff && toggle.mutate({ id: confirmOff.space.id, active: false })}>
              {t('admin.spaces.offConfirm')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
