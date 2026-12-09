import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router'
import { AuthLayout } from '@/components/AuthLayout'
import { NewPasswordForm } from '@/components/NewPasswordForm'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { supabase } from '@/lib/supabase'

type State = 'checking' | 'ready' | 'invalid'

// Step 2 of a reset: the email link lands here with a short-lived recovery session
// `area` decides where to go after: staff sign-in (default) or the normal sign-in
export default function ResetPassword({ area = 'admin' }: { area?: 'admin' | 'user' }) {
  const { t } = useTranslation()
  const base = area === 'user' ? '' : '/admin'
  const navigate = useNavigate()
  const [state, setState] = useState<State>('checking')

  useEffect(() => {
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY') setState('ready')
    })
    // If the link was already handled, or is bad, there is no event: look for a session after a moment
    const timer = setTimeout(async () => {
      const { data: s } = await supabase.auth.getSession()
      setState((prev) => (prev === 'checking' ? (s.session ? 'ready' : 'invalid') : prev))
    }, 1500)
    return () => {
      data.subscription.unsubscribe()
      clearTimeout(timer)
    }
  }, [])

  async function onSubmit(password: string): Promise<string | null> {
    const { error } = await supabase.auth.updateUser({ password })
    if (error) {
      return error.code === 'same_password' ? 'admin.password.error.same' : 'admin.password.error.generic'
    }
    await supabase.auth.signOut()
    navigate(`${base}/login`, { replace: true, state: { notice: 'passwordReset' } })
    return null
  }

  return (
    <AuthLayout>
      <Card>
        <CardHeader>
          <CardTitle>{t('admin.reset.title')}</CardTitle>
          <CardDescription>{t('admin.reset.subtitle')}</CardDescription>
        </CardHeader>
        <CardContent>
          {state === 'checking' && <p className="text-sm text-muted-foreground">{t('admin.mfa.loading')}</p>}
          {state === 'invalid' && (
            <div className="space-y-3">
              <Alert variant="destructive">
                <AlertDescription>{t('admin.reset.invalid')}</AlertDescription>
              </Alert>
              <Button asChild variant="outline" className="w-full">
                <Link to={`${base}/forgot-password`}>{t('admin.reset.askAgain')}</Link>
              </Button>
            </div>
          )}
          {state === 'ready' && <NewPasswordForm onSubmit={onSubmit} submitLabel={t('admin.reset.submit')} />}
        </CardContent>
      </Card>
    </AuthLayout>
  )
}
