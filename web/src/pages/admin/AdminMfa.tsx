import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Navigate, useNavigate } from 'react-router'
import { AuthLayout } from '@/components/AuthLayout'
import { FormFieldset, FormLoading, FormMessage, SubmitButton } from '@/components/auth/FormState'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useAuth } from '@/lib/auth'
import { supabase } from '@/lib/supabase'

type Mode = 'loading' | 'enroll' | 'verify' | 'error'

// Second login step for admins: first time scan a QR code, afterwards just type the current code
export default function AdminMfa() {
  const { t } = useTranslation()
  const { staff, aal, refresh, signOut } = useAuth()
  const navigate = useNavigate()
  const [mode, setMode] = useState<Mode>('loading')
  const [factorId, setFactorId] = useState('')
  const [qr, setQr] = useState('')
  const [secret, setSecret] = useState('')
  const [code, setCode] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const started = useRef(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (started.current) return
    started.current = true
    void (async () => {
      const { data, error: listError } = await supabase.auth.mfa.listFactors()
      if (listError) return setMode('error')
      const verified = data.totp[0]
      if (verified) {
        setFactorId(verified.id)
        return setMode('verify')
      }
      // Remove half-finished setups from an earlier visit, then start a fresh one
      for (const f of data.all) {
        if (f.factor_type === 'totp' && f.status === 'unverified') {
          await supabase.auth.mfa.unenroll({ factorId: f.id })
        }
      }
      const enrolled = await supabase.auth.mfa.enroll({
        factorType: 'totp',
        friendlyName: `360space-${Date.now()}`,
      })
      if (enrolled.error) return setMode('error')
      setFactorId(enrolled.data.id)
      setQr(enrolled.data.totp.qr_code)
      setSecret(enrolled.data.totp.secret)
      setMode('enroll')
    })()
    // oxlint-disable-next-line react/exhaustive-effect-dependencies -- `attempt` is a retry counter that only re-runs this effect
  }, [attempt])

  function retry() {
    // Run the load again (the guard above only stops the double run of React's dev mode)
    started.current = false
    setMode('loading')
    setAttempt((n) => n + 1)
  }

  // Only admins need this step, and it is done once the session is at the second level
  if (staff && (staff.team_role !== 'admin' || aal === 'aal2')) return <Navigate to="/admin" replace />

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setBusy(true)
    const { error: verifyError } = await supabase.auth.mfa.challengeAndVerify({ factorId, code })
    if (verifyError) {
      setBusy(false)
      setError('admin.mfa.error.code')
      return
    }
    await refresh()
    void navigate('/admin', { replace: true })
  }

  return (
    <AuthLayout>
      <Card>
        <CardHeader>
          <CardTitle>{t(mode === 'enroll' ? 'admin.mfa.setupTitle' : 'admin.mfa.verifyTitle')}</CardTitle>
          <CardDescription>{t(mode === 'enroll' ? 'admin.mfa.setupHelp' : 'admin.mfa.verifyHelp')}</CardDescription>
        </CardHeader>
        <CardContent>
          {mode === 'loading' && <FormLoading label={t('admin.mfa.loading')} />}
          {mode === 'error' && (
            <div className="space-y-3">
              <FormMessage type="error">{t('admin.mfa.error.load')}</FormMessage>
              <Button type="button" variant="outline" className="w-full" onClick={retry}>
                {t('auth.state.retry')}
              </Button>
            </div>
          )}
          {(mode === 'enroll' || mode === 'verify') && (
            <form onSubmit={onSubmit}>
              <FormFieldset busy={busy}>
                {mode === 'enroll' && (
                  <div className="space-y-3">
                    <img src={qr} alt="" className="mx-auto size-44 rounded-md border bg-white p-2" />
                    <p className="text-center text-xs text-muted-foreground">{t('admin.mfa.secretHelp')}</p>
                    <p dir="ltr" className="break-all rounded-md bg-muted p-2 text-center font-mono text-xs">
                      {secret}
                    </p>
                  </div>
                )}
                {error && <FormMessage type="error">{t(error)}</FormMessage>}
                <div className="space-y-2">
                  <Label htmlFor="code">{t('admin.mfa.code')}</Label>
                  <Input
                    id="code"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    dir="ltr"
                    className="text-center font-mono text-lg tracking-widest"
                    value={code}
                    onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                    autoFocus
                  />
                </div>
                <SubmitButton loading={busy} loadingLabel={t('admin.mfa.submitting')} disabled={code.length !== 6}>
                  {t('admin.mfa.submit')}
                </SubmitButton>
              </FormFieldset>
            </form>
          )}
          <Button variant="link" className="mt-2 w-full" onClick={() => void signOut()}>
            {t('admin.signOut')}
          </Button>
        </CardContent>
      </Card>
    </AuthLayout>
  )
}
