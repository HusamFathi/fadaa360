import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CalendarX2, ExternalLink, QrCode } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { Skeleton } from '@/components/ui/skeleton'
import { Switch } from '@/components/ui/switch'
import { type DoorSession, listDoorSessions, setSelfCheckIn } from '@/lib/doorSessions'
import { formatDateTime } from '@/lib/format'

// Admin: choose which sessions use self check-in, and open the door screen that shows the QR
export default function AdminDoor() {
  const { t, i18n } = useTranslation()
  const queryClient = useQueryClient()

  const sessions = useQuery({ queryKey: ['door-sessions'], queryFn: listDoorSessions })

  const toggle = useMutation({
    mutationFn: ({ id, on }: { id: string; on: boolean }) => setSelfCheckIn(id, on),
    onSuccess: (_, { on }) => {
      toast.success(t(on ? 'admin.door.onToast' : 'admin.door.offToast'))
      void queryClient.invalidateQueries({ queryKey: ['door-sessions'] })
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

      {sessions.isPending ? (
        <div className="grid gap-4 md:grid-cols-2">
          <Skeleton className="h-40" />
          <Skeleton className="h-40" />
        </div>
      ) : sessions.isError ? (
        <Alert variant="destructive">
          <AlertDescription>{t('admin.door.loadError')}</AlertDescription>
        </Alert>
      ) : sessions.data.length === 0 ? (
        <Empty className="border border-dashed">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <CalendarX2 />
            </EmptyMedia>
            <EmptyTitle>{t('admin.door.emptyTitle')}</EmptyTitle>
            <EmptyDescription>{t('admin.door.emptyHelp')}</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {sessions.data.map((s) => (
            <SessionCard
              key={s.id}
              session={s}
              language={i18n.language}
              busy={toggle.isPending && toggle.variables?.id === s.id}
              onToggle={(on) => toggle.mutate({ id: s.id, on })}
            />
          ))}
        </div>
      )}
    </div>
  )
}

function SessionCard({
  session: s,
  language,
  busy,
  onToggle,
}: {
  session: DoorSession
  language: string
  busy: boolean
  onToggle: (on: boolean) => void
}) {
  const { t } = useTranslation()
  // Read once per card: "live" does not need to flip while the page stays open
  const [now] = useState(() => Date.now())
  const live = new Date(s.starts_at).getTime() <= now
  const self = s.check_in_mode === 'self_scan'
  const basicOnly = s.identity_level !== 'basic'
  const name = s.title || s.programs?.name || t('admin.door.session')

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-start justify-between gap-3">
          <span className="min-w-0 truncate">{name}</span>
          {live ? (
            <Badge>{t('admin.door.live')}</Badge>
          ) : (
            <Badge variant="outline">{t('admin.door.startsAt', { time: formatDateTime(s.starts_at, language) })}</Badge>
          )}
        </CardTitle>
        {s.title && s.programs?.name && <CardDescription className="truncate">{s.programs.name}</CardDescription>}
      </CardHeader>
      <CardContent className="space-y-4">
        <label className="flex items-center justify-between gap-3 text-sm font-medium">
          {t(self ? 'admin.door.selfOn' : 'admin.door.selfOff')}
          <Switch checked={self} disabled={busy || (basicOnly && !self)} onCheckedChange={onToggle} />
        </label>
        {basicOnly && !self && <p className="text-sm text-muted-foreground">{t('admin.door.basicOnly')}</p>}
        {self && (
          <Button asChild className="w-full">
            <a href={`/door/${s.id}`} target="_blank" rel="noreferrer">
              <ExternalLink aria-hidden />
              {t('admin.door.open')}
            </a>
          </Button>
        )}
      </CardContent>
    </Card>
  )
}
