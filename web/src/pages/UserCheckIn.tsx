import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { useNavigate, useSearchParams } from 'react-router'
import { CheckInResult } from '@/components/user/CheckInResult'
import { useDoorCheckIn } from '@/components/user/useDoorCheckIn'

// P14: opened by scanning the door QR with the phone camera (or from a link). Checks in at once.
// To try again, scan the door QR again: the scan button is on every screen of this area.
export default function UserCheckIn() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const { state, run, setState } = useDoorCheckIn()
  const started = useRef(false)

  const sessionId = params.get('s') ?? ''
  const code = params.get('c') ?? ''

  useEffect(() => {
    // Once per visit, even when React runs effects twice: every try is saved on the server
    if (started.current) return
    started.current = true
    if (!sessionId || !code) setState({ status: 'invalid' })
    else void run(sessionId, code)
  }, [sessionId, code, run, setState])

  return (
    <div className="mx-auto max-w-md space-y-4">
      <h1 className="text-2xl font-bold tracking-tight">{t('user.checkin.title')}</h1>
      {state && <CheckInResult state={state} onHome={() => navigate('/app', { replace: true })} />}
    </div>
  )
}
