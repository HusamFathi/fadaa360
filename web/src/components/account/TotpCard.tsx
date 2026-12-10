import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { FormFieldset, FormLoading, FormMessage, SubmitButton } from '@/components/auth/FormState'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { supabase } from '@/lib/supabase'

type Setup = { factorId: string; qr: string; secret: string }

// Optional 2-step login for attendees: an authenticator app code after the password or Google sign-in
export function TotpCard({ userId }: { userId: string }) {
  const { t } = useTranslation()
  const qc = useQueryClient()
  const [setup, setSetup] = useState<Setup | null>(null)
  const [code, setCode] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  // What just worked, shown until the next action
  const [done, setDone] = useState<string | null>(null)

  const factors = useQuery({
    queryKey: ['mfa-factors', userId],
    queryFn: async () => {
      const { data, error: listError } = await supabase.auth.mfa.listFactors()
      if (listError) throw listError
      return data
    },
  })
  const enabled = (factors.data?.totp.length ?? 0) > 0

  async function start() {
    setError(null)
    setDone(null)
    setBusy(true)
    // Remove half-finished setups from an earlier visit first
    for (const f of factors.data?.all ?? []) {
      if (f.factor_type === 'totp' && f.status === 'unverified') {
        await supabase.auth.mfa.unenroll({ factorId: f.id })
      }
    }
    const { data, error: enrollError } = await supabase.auth.mfa.enroll({
      factorType: 'totp',
      friendlyName: `360space-${Date.now()}`,
    })
    setBusy(false)
    if (enrollError || !data) return setError('auth.totp.error.start')
    setSetup({ factorId: data.id, qr: data.totp.qr_code, secret: data.totp.secret })
  }

  async function confirm(e: React.FormEvent) {
    e.preventDefault()
    if (!setup) return
    setError(null)
    setBusy(true)
    const { error: verifyError } = await supabase.auth.mfa.challengeAndVerify({ factorId: setup.factorId, code })
    setBusy(false)
    if (verifyError) return setError('admin.mfa.error.code')
    setSetup(null)
    setCode('')
    await qc.invalidateQueries({ queryKey: ['mfa-factors', userId] })
    setDone('auth.totp.enabled')
  }

  async function turnOff() {
    const factor = factors.data?.totp[0]
    if (!factor) return
    setError(null)
    setDone(null)
    setBusy(true)
    const { error: offError } = await supabase.auth.mfa.unenroll({ factorId: factor.id })
    setBusy(false)
    if (offError) return setError('auth.totp.error.stop')
    await qc.invalidateQueries({ queryKey: ['mfa-factors', userId] })
    setDone('auth.totp.disabled')
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between gap-2">
          <CardTitle>{t('auth.totp.title')}</CardTitle>
          {factors.isSuccess && (
            <Badge variant={enabled ? 'default' : 'secondary'}>{t(enabled ? 'auth.totp.on' : 'auth.totp.off')}</Badge>
          )}
        </div>
        <CardDescription>{t('auth.totp.help')}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {error && <FormMessage type="error">{t(error)}</FormMessage>}
        {done && !error && <FormMessage type="success">{t(done)}</FormMessage>}
        {factors.isPending ? (
          <FormLoading label={t('admin.mfa.loading')} />
        ) : factors.isError ? (
          <div className="space-y-3">
            <FormMessage type="error">{t('admin.mfa.error.load')}</FormMessage>
            <Button type="button" variant="outline" className="w-full" onClick={() => void factors.refetch()}>
              {t('auth.state.retry')}
            </Button>
          </div>
        ) : setup ? (
          <form onSubmit={confirm}>
            <FormFieldset busy={busy}>
              <img src={setup.qr} alt="" className="mx-auto size-44 rounded-md border bg-white p-2" />
              <p className="text-center text-xs text-muted-foreground">{t('admin.mfa.secretHelp')}</p>
              <p dir="ltr" className="break-all rounded-md bg-muted p-2 text-center font-mono text-xs">
                {setup.secret}
              </p>
              <div className="space-y-2">
                <Label htmlFor="totp-code">{t('admin.mfa.code')}</Label>
                <Input
                  id="totp-code"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  dir="ltr"
                  className="text-center font-mono text-lg tracking-widest"
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                />
              </div>
              <div className="flex gap-2">
                <SubmitButton
                  className="flex-1"
                  loading={busy}
                  loadingLabel={t('auth.state.saving')}
                  disabled={code.length !== 6}
                >
                  {t('auth.totp.confirm')}
                </SubmitButton>
                <Button type="button" variant="outline" onClick={() => setSetup(null)}>
                  {t('auth.totp.cancel')}
                </Button>
              </div>
            </FormFieldset>
          </form>
        ) : enabled ? (
          <SubmitButton
            type="button"
            variant="outline"
            loading={busy}
            loadingLabel={t('auth.state.working')}
            onClick={() => void turnOff()}
          >
            {t('auth.totp.turnOff')}
          </SubmitButton>
        ) : (
          <SubmitButton
            type="button"
            variant="outline"
            loading={busy}
            loadingLabel={t('auth.state.working')}
            onClick={() => void start()}
          >
            {t('auth.totp.turnOn')}
          </SubmitButton>
        )}
      </CardContent>
    </Card>
  )
}
