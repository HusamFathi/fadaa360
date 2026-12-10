import { useQuery } from '@tanstack/react-query'
import { ArrowLeft, Copy, Users, WifiOff } from 'lucide-react'
import { QRCodeSVG } from 'qrcode.react'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useParams } from 'react-router'
import { toast } from 'sonner'
import logo from '@/assets/tanmia360-logo.jpg'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Progress } from '@/components/ui/progress'
import { Skeleton } from '@/components/ui/skeleton'
import { useAuth } from '@/lib/auth'
import { checkInUrl, type DoorCodeInfo, getDoorCode } from '@/lib/doorCheckIn'
import { countCheckIns } from '@/lib/doorSessions'
import { formatDateTime, formatNumber } from '@/lib/format'
import { floorKey } from '@/lib/spaces'

const SLOT_SECONDS = 30
// Answers that retrying will not change
const FATAL = ['space_inactive', 'not_found', 'forbidden', 'mfa_required', 'bad_request']
const FATAL_KEY: Record<string, string> = {
  space_inactive: 'door.inactive',
  not_found: 'door.notFound',
  bad_request: 'door.notFound',
  forbidden: 'door.forbidden',
  mfa_required: 'door.mfa',
}

// Asks the server for the code behind the QR, and again the moment it expires (every 30 seconds).
// On a network error it keeps showing the last code and retries every few seconds.
// Each answer also says which session is in the room now, so the screen follows the schedule by itself.
function useDoorCode(spaceId: string) {
  const [code, setCode] = useState<{ value: string; expiresAt: number } | null>(null)
  const [info, setInfo] = useState<DoorCodeInfo | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let stopped = false
    let timer: ReturnType<typeof setTimeout> | undefined

    async function load() {
      const res = await getDoorCode(spaceId)
      if (stopped) return
      if (!res.data) {
        setError(res.error)
        if (!FATAL.includes(res.error)) timer = setTimeout(load, 5000)
        return
      }
      setError(null)
      setInfo(res.data)
      setCode({ value: res.data.code, expiresAt: Date.now() + res.data.expires_in_ms })
      timer = setTimeout(load, Math.max(500, res.data.expires_in_ms))
    }

    void load()
    return () => {
      stopped = true
      clearTimeout(timer)
    }
  }, [spaceId])

  return { code, info, error }
}

// P13: the screen at a room's entrance. Full screen, no menu: the room, the session in it now, a QR that
// changes every 30 seconds and how many people are in.
export default function DoorScreen() {
  const { t, i18n } = useTranslation()
  const { spaceId = '' } = useParams()
  const { staff } = useAuth()
  const { code, info, error } = useDoorCode(spaceId)

  const current = info?.session ?? null
  const inside = useQuery({
    queryKey: ['door-count', current?.id],
    queryFn: () => countCheckIns(current!.id),
    enabled: !!current,
    refetchInterval: 10_000,
  })

  // One tick a second drives the countdown
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [])
  const secondsLeft = code ? Math.max(0, Math.ceil((code.expiresAt - now) / 1000)) : 0

  const fatal = error && FATAL.includes(error) ? error : null
  const offline = !!error && !fatal
  const url = code ? checkInUrl(spaceId, code.value) : ''
  const floor = info?.space.floor != null ? floorKey(info.space.floor) : null

  async function copy() {
    await navigator.clipboard.writeText(url)
    toast.success(t('door.copied'))
  }

  return (
    <main className="grid min-h-svh content-center justify-items-center gap-6 bg-muted/40 p-6 lg:grid-cols-2 lg:gap-x-16 lg:gap-y-8 lg:px-16 xl:px-28">
      <div className="flex flex-col items-center gap-3 text-center lg:col-start-1 lg:row-start-1 lg:items-start lg:justify-self-start lg:self-end lg:text-start">
        <img src={logo} alt="" className="size-14 rounded-xl lg:size-20" />
        {!info ? (
          <Skeleton className="h-8 w-56" />
        ) : (
          <>
            <h1 className="text-2xl font-bold tracking-tight md:text-3xl lg:text-5xl">
              <span className="font-normal text-muted-foreground">{t('door.spaceLabel')} </span>
              {info.space.name}
            </h1>
            {floor && <p className="text-sm text-muted-foreground lg:text-lg">{t(floor.key, { n: floor.n })}</p>}
            {current ? (
              <div className="space-y-0.5">
                <p className="text-lg font-medium lg:text-2xl">
                  <span className="font-normal text-muted-foreground">{t('door.sessionLabel')} </span>
                  {current.title || t('admin.door.session')}
                </p>
                <p className="text-muted-foreground lg:text-lg">{formatDateTime(current.starts_at, i18n.language)}</p>
              </div>
            ) : (
              <div className="space-y-0.5">
                <p className="text-lg font-medium lg:text-2xl">{t('door.noSession')}</p>
                {info.next && (
                  <p className="text-muted-foreground lg:text-lg">
                    {t('door.next', {
                      name: info.next.title || t('admin.door.session'),
                      time: formatDateTime(info.next.starts_at, i18n.language),
                    })}
                  </p>
                )}
              </div>
            )}
          </>
        )}
      </div>

      {fatal ? (
        <Alert
          variant="destructive"
          className="max-w-md lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:justify-self-center"
        >
          <AlertDescription>{t(FATAL_KEY[fatal] ?? 'door.loadError')}</AlertDescription>
        </Alert>
      ) : (
        <Card className="w-full max-w-md lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:max-w-xl lg:justify-self-center">
          <CardContent className="flex flex-col items-center gap-5">
            <p className="text-center font-medium">{t('door.heading')}</p>
            {/* QR codes need dark modules on a light background, whatever the theme */}
            <div className="rounded-xl bg-white p-3 shadow-sm">
              {code ? (
                <QRCodeSVG
                  value={url}
                  size={420}
                  level="M"
                  marginSize={1}
                  title={t('door.scanTitle')}
                  className="h-auto w-72 max-w-full lg:w-[min(30rem,50svh)]"
                />
              ) : (
                <Skeleton className="size-72 max-w-full lg:size-[min(30rem,50svh)]" />
              )}
            </div>
            <p className="text-center text-sm text-muted-foreground">{t('door.step')}</p>
            {code && (
              <div className="w-full space-y-2" role="timer" aria-live="off">
                <Progress value={(secondsLeft / SLOT_SECONDS) * 100} aria-hidden />
                <p className="text-center text-xs text-muted-foreground">
                  {t('door.refreshIn', { seconds: formatNumber(secondsLeft, i18n.language) })}
                </p>
              </div>
            )}
            {current && !current.self_check_in && (
              <Alert>
                <AlertDescription>{t('door.deskOnly')}</AlertDescription>
              </Alert>
            )}
            {offline && (
              <Alert variant="destructive">
                <WifiOff aria-hidden />
                <AlertDescription>{t('door.offline')}</AlertDescription>
              </Alert>
            )}
          </CardContent>
        </Card>
      )}

      <div className="flex flex-wrap items-center justify-center gap-3 lg:col-start-1 lg:row-start-2 lg:justify-self-start lg:self-start">
        {current && inside.data !== undefined && (
          <span className="flex items-center gap-2 rounded-full bg-background px-4 py-2 text-sm font-medium shadow-sm">
            <Users className="size-4 text-primary" aria-hidden />
            {t('door.checkedIn')}: {formatNumber(inside.data, i18n.language)}
          </span>
        )}
        {code && (
          <Button variant="outline" onClick={() => void copy()}>
            <Copy aria-hidden />
            {t('door.copy')}
          </Button>
        )}
        <Button variant="ghost" asChild>
          <Link to={staff?.team_role === 'admin' ? '/admin/door' : '/admin'}>
            <ArrowLeft className="rtl:rotate-180" aria-hidden />
            {t('door.back')}
          </Link>
        </Button>
      </div>
    </main>
  )
}
