import { CircleCheck, CircleX, Loader2, WifiOff } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { type CheckInAnswer } from '@/lib/doorCheckIn'
import { locale } from '@/lib/format'
import { cn } from '@/lib/utils'

export type CheckInState =
  | { status: 'checking'; step?: 'location' | 'server' }
  | { status: 'invalid' }
  | { status: 'error' }
  | { status: 'answer'; answer: CheckInAnswer }

const time = (iso: string, language: string) =>
  new Date(iso).toLocaleTimeString(locale(language), { hour: '2-digit', minute: '2-digit' })

// The answer of a self check-in: green or red, always with an icon and words (never color alone)
export function CheckInResult({
  state,
  onScanAgain,
  onHome,
  homeLabel,
}: {
  state: CheckInState
  onScanAgain?: () => void
  onHome?: () => void
  homeLabel?: string
}) {
  const { t, i18n } = useTranslation()
  const lang = i18n.language

  if (state.status === 'checking') {
    return (
      <Card>
        <CardContent className="flex flex-col items-center gap-3 py-10 text-center" role="status">
          <Loader2 className="size-8 animate-spin text-muted-foreground" aria-hidden />
          <p className="font-medium">
            {t(state.step === 'location' ? 'user.checkin.locating' : 'user.checkin.checking')}
          </p>
          {state.step === 'location' && (
            <p className="text-sm text-muted-foreground">{t('user.checkin.locatingHelp')}</p>
          )}
        </CardContent>
      </Card>
    )
  }

  let tone: 'ok' | 'bad' | 'warn' = 'bad'
  let title = t('user.checkin.rejected')
  // note: what happened and what to do, in plain words. lines: who, which session, which room.
  let note = ''
  let lines: string[] = []

  if (state.status === 'answer') {
    const a = state.answer
    const sessionName = a.session?.title
    // Who, which session, and which room the door belongs to
    const who = [a.name, ...(sessionName ? [sessionName] : []), a.space.name]
    if (a.result === 'accepted') {
      tone = 'ok'
      title = t('user.checkin.accepted')
      note = t('user.checkin.acceptedAt', { time: time(a.at, lang) })
      lines = who
    } else {
      const values = { time: a.at ? time(a.at, lang) : '', distance: a.distance_m ?? '' }
      title = t(`user.checkin.reason.${a.reason}`, { ...values, defaultValue: t('user.checkin.rejected') })
      note = t(`user.checkin.explain.${a.reason}`, { ...values, defaultValue: '' })
      lines = who
      // Already checked in is good news, not a failure: they are in
      if (a.reason === 'already_checked_in') tone = 'ok'
      if (a.reason === 'wrong_session' && a.correct_session) {
        const room = a.correct_session.space?.name
        note +=
          ' ' + t('user.checkin.wrongSessionHelp', { name: a.correct_session.title ?? '' }) + (room ? ` · ${room}` : '')
      }
      if (a.reason === 'session_not_open' && a.next_session) {
        note +=
          ' ' +
          t('user.checkin.nextHere', { name: a.next_session.title ?? '', time: time(a.next_session.starts_at, lang) })
      }
    }
  } else {
    tone = 'warn'
    title = t(state.status === 'invalid' ? 'user.checkin.invalidTitle' : 'user.checkin.errorTitle')
    note = t(state.status === 'invalid' ? 'user.checkin.invalidLink' : 'user.checkin.error')
  }
  // The small label above the title says plainly whether the person got in
  const failed = state.status === 'answer' && tone === 'bad'

  const Icon = tone === 'ok' ? CircleCheck : tone === 'warn' ? WifiOff : CircleX
  return (
    <Card
      className={cn(
        'border-2',
        tone === 'ok' ? 'border-success' : tone === 'warn' ? 'border-warning' : 'border-destructive',
      )}
    >
      <CardContent
        className="flex flex-col items-center gap-4 py-8 text-center"
        role={tone === 'ok' ? 'status' : 'alert'}
      >
        <span
          className={cn(
            'flex size-16 items-center justify-center rounded-full',
            tone === 'ok' && 'bg-success text-success-foreground',
            tone === 'warn' && 'bg-warning text-warning-foreground',
            tone === 'bad' && 'bg-destructive text-white',
          )}
        >
          <Icon className="size-9" aria-hidden />
        </span>
        <div className="space-y-2">
          {failed && <p className="text-sm font-semibold text-destructive">{t('user.checkin.rejected')}</p>}
          <h2 className="text-xl font-bold tracking-tight">{title}</h2>
          {note && <p className="text-base">{note.trim()}</p>}
          {lines.length > 0 && (
            <div className="pt-1">
              {lines.map((line) => (
                <p key={line} className="text-sm text-muted-foreground">
                  {line}
                </p>
              ))}
            </div>
          )}
        </div>
        <div className="flex flex-wrap justify-center gap-2">
          {tone !== 'ok' && onScanAgain && <Button onClick={onScanAgain}>{t('user.checkin.scanAgain')}</Button>}
          {onHome && (
            <Button variant="outline" onClick={onHome}>
              {homeLabel ?? t('user.checkin.home')}
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  )
}
