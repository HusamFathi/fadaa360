import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Alert, AlertDescription } from '@/components/ui/alert'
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

  useEffect(() => {
    void supabase.auth.mfa.listFactors().then(({ data, error: listError }) => {
      if (listError || !data?.totp[0]) return setError('admin.mfa.error.load')
      setFactorId(data.totp[0].id)
    })
  }, [])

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

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      {error && (
        <Alert variant="destructive">
          <AlertDescription>{t(error)}</AlertDescription>
        </Alert>
      )}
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
      <Button type="submit" className="w-full" disabled={busy || !factorId || code.length !== 6}>
        {busy ? t('admin.mfa.submitting') : t('admin.mfa.submit')}
      </Button>
      <Button type="button" variant="link" className="w-full" onClick={onCancel}>
        {t('admin.signOut')}
      </Button>
    </form>
  )
}
