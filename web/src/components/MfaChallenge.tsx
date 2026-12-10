import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { FormFieldset, FormLoading, FormMessage, SubmitButton } from '@/components/auth/FormState'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { supabase } from '@/lib/supabase'

// Asks for the 6-digit code of a person who turned on 2-step login
export function MfaChallenge({ onDone, onCancel }: { onDone: () => void; onCancel: () => void }) {
  const { t } = useTranslation()
  const [factorId, setFactorId] = useState<string | null>(null)
  const [code, setCode] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    void supabase.auth.mfa.listFactors().then(({ data, error: listError }) => {
      if (listError || !data?.totp[0]) return setError('admin.mfa.error.load')
      setError(null)
      setFactorId(data.totp[0].id)
    })
    // oxlint-disable-next-line react/exhaustive-effect-dependencies -- `attempt` is a retry counter that only re-runs this effect
  }, [attempt])

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!factorId) return
    setError(null)
    setBusy(true)
    const { error: verifyError } = await supabase.auth.mfa.challengeAndVerify({ factorId, code })
    if (verifyError) {
      setBusy(false)
      setError('admin.mfa.error.code')
      return
    }
    onDone()
  }

  // First load: nothing to type into until the factor is known
  if (!factorId && !error) return <FormLoading label={t('admin.mfa.loading')} />
  if (!factorId) {
    return (
      <div className="space-y-3">
        <FormMessage type="error">{t(error ?? 'admin.mfa.error.load')}</FormMessage>
        <Button
          type="button"
          variant="outline"
          className="w-full"
          onClick={() => {
            setError(null)
            setAttempt((n) => n + 1)
          }}
        >
          {t('auth.state.retry')}
        </Button>
        <Button type="button" variant="link" className="w-full" onClick={onCancel}>
          {t('admin.signOut')}
        </Button>
      </div>
    )
  }

  return (
    <form onSubmit={onSubmit}>
      <FormFieldset busy={busy}>
        {error && <FormMessage type="error">{t(error)}</FormMessage>}
        <div className="space-y-2">
          <Label htmlFor="mfa-code">{t('admin.mfa.code')}</Label>
          <Input
            id="mfa-code"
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
        <Button type="button" variant="link" className="w-full" onClick={onCancel}>
          {t('admin.signOut')}
        </Button>
      </FormFieldset>
    </form>
  )
}
