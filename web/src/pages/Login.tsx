import { useTranslation } from 'react-i18next'
import { Link, Navigate, useLocation } from 'react-router'
import { AuthLayout } from '@/components/AuthLayout'
import { AuthCard } from '@/components/auth/AuthCard'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Separator } from '@/components/ui/separator'
import { useAuth } from '@/lib/auth'

// Sign-in for attendees. Staff use /admin/login. A person with 2-step login is asked for the code on /app (the gate).
export default function Login() {
  const { t } = useTranslation()
  const { loading, session } = useAuth()
  // Set by the reset-password page after a successful change
  const notice = (useLocation().state as { notice?: string } | null)?.notice

  if (!loading && session) return <Navigate to="/app" replace />

  return (
    <AuthLayout wide>
      {notice === 'passwordReset' && (
        <Alert className="mb-4">
          <AlertDescription>{t('admin.login.passwordResetDone')}</AlertDescription>
        </Alert>
      )}
      <AuthCard
        mode="login"
        title={t('auth.login.title')}
        subtitle={t('auth.login.subtitle')}
        footer={
          <div className="space-y-3">
            <p>
              {t('auth.login.noAccount')}{' '}
              <Link to="/signup" className="font-medium text-foreground underline-offset-4 hover:underline">
                {t('landing.bookNow')}
              </Link>
            </p>
            <Separator />
            <p>
              <Link to="/admin/login" className="font-medium text-foreground underline-offset-4 hover:underline">
                {t('auth.login.staff')}
              </Link>
            </p>
          </div>
        }
      />
    </AuthLayout>
  )
}
