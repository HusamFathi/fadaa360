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
import { checkInUrl, getDoorCode } from '@/lib/doorCheckIn'
import { countCheckIns, getDoorSession } from '@/lib/doorSessions'
import { formatDateTime, formatNumber } from '@/lib/format'

const SLOT_SECONDS = 30
// Answers that retrying will not change
const FATAL = ['not_self_scan', 'session_ended', 'not_found', 'forbidden', 'mfa_required', 'bad_request']
const FATAL_KEY: Record<string, string> = {
  not_self_scan: 'door.notSelf',
  session_ended: 'door.ended',
  not_found: 'door.notFound',
  bad_request: 'door.notFound',
  forbidden: 'door.forbidden',
  mfa_required: 'door.mfa',
}

// Asks the server for the code behind the QR, and again the moment it expires (every 30 seconds).
// On a network error it keeps showing the last code and retries every few seconds.
function useDoorCode(sessionId: string) {
  const [code, setCode] = useState<{ value: string; expiresAt: number } | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let stopped = false
    let timer: ReturnType<typeof setTimeout> | undefined

    async function load() {
      const res = await getDoorCode(sessionId)
      if (stopped) return
      if (!res.data) {
        setError(res.error)
        if (!FATAL.includes(res.error)) timer = setTimeout(load, 5000)
        return
      }
      setError(null)
      setCode({ value: res.data.code, expiresAt: Date.now() + res.data.expires_in_ms })
      timer = setTimeout(load, Math.max(500, res.data.expires_in_ms))
    }

    void load()
    return () => {
      stopped = true
      clearTimeout(timer)
    }
  }, [sessionId])

  return { code, error }
}

// P13: the screen at the entrance. Full screen, no menu: the session, a QR that changes every 30 seconds
// and how many people are in.
export default function DoorScreen() {
  const { t, i18n } = useTranslation()
  const { sessionId = '' } = useParams()
  const { staff } = useAuth()
  const { code, error } = useDoorCode(sessionId)

  const session = useQuery({ queryKey: ['door-session', sessionId], queryFn: () => getDoorSession(sessionId) })
  const inside = useQuery({
    queryKey: ['door-count', sessionId],
    queryFn: () => countCheckIns(sessionId),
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
  const title = session.data?.title || session.data?.programs?.name || t('admin.door.session')
  const url = code ? checkInUrl(sessionId, code.value) : ''

  async function copy() {
    await navigator.clipboard.writeText(url)
    toast.success(t('door.copied'))
  }

  return (
    <main className="flex min-h-svh flex-col items-center justify-center gap-6 bg-muted/40 p-6">
      <div className="flex flex-col items-center gap-3 text-center">
        <img src={logo} alt="" className="size-14 rounded-xl" />
        {session.isPending ? (
          <Skeleton className="h-8 w-56" />
        ) : (
          <>
            <h1 className="text-2xl font-bold tracking-tight md:text-3xl">{title}</h1>
            {session.data && (
              <p className="text-muted-foreground">{formatDateTime(session.data.starts_at, i18n.language)}</p>
            )}
          </>
        )}
      </div>

      {fatal ? (
        <Alert variant="destructive" className="max-w-md">
          <AlertDescription>{t(FATAL_KEY[fatal] ?? 'door.loadError')}</AlertDescription>
        </Alert>
      ) : (
        <Card className="w-full max-w-md">
          <CardContent className="flex flex-col items-center gap-5">
            <p className="text-center font-medium">{t('door.heading')}</p>
            {/* QR codes need dark modules on a light background, whatever the theme */}
            <div className="rounded-xl bg-white p-3 shadow-sm">
              {code ? (
                <QRCodeSVG value={url} size={288} level="M" marginSize={1} title={t('door.scanTitle')} className="max-w-full" />
              ) : (
                <Skeleton className="size-72 max-w-full" />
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
            {offline && (
              <Alert variant="destructive">
                <WifiOff aria-hidden />
                <AlertDescription>{t('door.offline')}</AlertDescription>
              </Alert>
            )}
          </CardContent>
        </Card>
      )}

      <div className="flex flex-wrap items-center justify-center gap-3">
        {inside.data !== undefined && (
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
