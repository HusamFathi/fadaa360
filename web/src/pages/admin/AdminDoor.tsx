import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { DoorOpen, ExternalLink, QrCode } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import { type DoorRoom, type DoorSession, listDoorRooms, setSelfCheckIn, setSessionRoom } from '@/lib/doorSessions'
import { formatDateTime } from '@/lib/format'
import { floorKey } from '@/lib/spaces'

const KEY = ['door-rooms']

// Admin: every room has its own door and its own QR. Open a room's door screen, choose which of its
// sessions use self check-in, and put sessions that have no room yet into one.
export default function AdminDoor() {
  const { t, i18n } = useTranslation()
  const queryClient = useQueryClient()
  const data = useQuery({ queryKey: KEY, queryFn: listDoorRooms })

  const refresh = () => void queryClient.invalidateQueries({ queryKey: KEY })

  const toggle = useMutation({
    mutationFn: ({ id, on }: { id: string; on: boolean }) => setSelfCheckIn(id, on),
    onSuccess: (_, { on }) => {
      toast.success(t(on ? 'admin.door.onToast' : 'admin.door.offToast'))
      refresh()
    },
    onError: () => toast.error(t('admin.door.saveError')),
  })
  const place = useMutation({
    mutationFn: ({ id, spaceId }: { id: string; spaceId: string }) => setSessionRoom(id, spaceId),
    onSuccess: () => {
      toast.success(t('admin.door.roomSaved'))
      refresh()
    },
    onError: () => toast.error(t('admin.door.saveError')),
  })

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{t('admin.door.title')}</h1>
        <p className="text-muted-foreground">{t('admin.door.subtitle')}</p>
      </div>

      <Alert>
        <QrCode aria-hidden />
        <AlertDescription>{t('admin.door.how')}</AlertDescription>
      </Alert>

      {data.isPending ? (
        <div className="grid gap-4 md:grid-cols-2">
          <Skeleton className="h-40" />
          <Skeleton className="h-40" />
        </div>
      ) : data.isError ? (
        <Alert variant="destructive">
          <AlertDescription>{t('admin.door.loadError')}</AlertDescription>
        </Alert>
      ) : (
        <>
          {data.data.unassigned.length > 0 && (
            <section className="space-y-3">
              <div>
                <h2 className="text-lg font-semibold">{t('admin.door.noRoomTitle')}</h2>
                <p className="text-sm text-muted-foreground">{t('admin.door.noRoomHelp')}</p>
              </div>
              <Card>
                <CardContent className="divide-y">
                  {data.data.unassigned.map((s) => (
                    <div key={s.id} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                      <SessionInfo session={s} language={i18n.language} />
                      <Select
                        disabled={place.isPending && place.variables?.id === s.id}
                        onValueChange={(spaceId) => place.mutate({ id: s.id, spaceId })}
                      >
                        <SelectTrigger className="w-56" aria-label={t('admin.door.chooseRoom')}>
                          <SelectValue placeholder={t('admin.door.chooseRoom')} />
                        </SelectTrigger>
                        <SelectContent>
                          {data.data.rooms.map((r) => (
                            <SelectItem key={r.id} value={r.id}>
                              {r.name}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  ))}
                </CardContent>
              </Card>
            </section>
          )}

          {data.data.rooms.length === 0 ? (
            <Empty className="border border-dashed">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <DoorOpen />
                </EmptyMedia>
                <EmptyTitle>{t('admin.door.emptyTitle')}</EmptyTitle>
                <EmptyDescription>{t('admin.door.emptyHelp')}</EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {data.data.rooms.map((room) => (
                <RoomCard
                  key={room.id}
                  room={room}
                  language={i18n.language}
                  busyId={toggle.isPending ? toggle.variables?.id : undefined}
                  onToggle={(id, on) => toggle.mutate({ id, on })}
                />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  )
}

function SessionInfo({ session: s, language }: { session: DoorSession; language: string }) {
  const { t } = useTranslation()
  // Read once per row: "live" does not need to flip while the page stays open
  const [now] = useState(() => Date.now())
  const live = new Date(s.starts_at).getTime() <= now
  return (
    <div className="min-w-0 space-y-1">
      <p className="truncate text-sm font-medium">{s.title || s.programs?.name || t('admin.door.session')}</p>
      {live ? (
        <Badge>{t('admin.door.live')}</Badge>
      ) : (
        <Badge variant="outline">{t('admin.door.startsAt', { time: formatDateTime(s.starts_at, language) })}</Badge>
      )}
    </div>
  )
}

function RoomCard({
  room,
  language,
  busyId,
  onToggle,
}: {
  room: DoorRoom
  language: string
  busyId?: string
  onToggle: (id: string, on: boolean) => void
}) {
  const { t } = useTranslation()
  const floor = room.floor != null ? floorKey(room.floor) : null
  return (
    <Card>
      <CardHeader>
        <CardTitle className="min-w-0 truncate">{room.name}</CardTitle>
        {floor && <CardDescription>{t(floor.key, { n: floor.n })}</CardDescription>}
      </CardHeader>
      <CardContent className="space-y-4">
        {room.sessions.length === 0 ? (
          <p className="text-sm text-muted-foreground">{t('admin.door.noSessions')}</p>
        ) : (
          <div className="divide-y">
            {room.sessions.map((s) => {
              const self = s.check_in_mode === 'self_scan'
              const basicOnly = s.identity_level !== 'basic'
              return (
                <div key={s.id} className="space-y-2 py-3 first:pt-0 last:pb-0">
                  <div className="flex items-center justify-between gap-3">
                    <SessionInfo session={s} language={language} />
                    <label className="flex shrink-0 items-center gap-2 text-sm">
                      {t(self ? 'admin.door.selfOn' : 'admin.door.selfOff')}
                      <Switch
                        checked={self}
                        disabled={busyId === s.id || (basicOnly && !self)}
                        onCheckedChange={(on) => onToggle(s.id, on)}
                      />
                    </label>
                  </div>
                  {basicOnly && !self && <p className="text-xs text-muted-foreground">{t('admin.door.basicOnly')}</p>}
                </div>
              )
            })}
          </div>
        )}
        <Button asChild className="w-full">
          <a href={`/door/${room.id}`} target="_blank" rel="noreferrer">
            <ExternalLink aria-hidden />
            {t('admin.door.open')}
          </a>
        </Button>
      </CardContent>
    </Card>
  )
}
