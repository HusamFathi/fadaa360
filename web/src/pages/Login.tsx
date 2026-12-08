import { useTranslation } from 'react-i18next'
import { Link, Navigate } from 'react-router'
import { AuthLayout } from '@/components/AuthLayout'
import { AuthCard } from '@/components/auth/AuthCard'
import { useAuth } from '@/lib/auth'

// Sign-in for attendees. Staff use /admin/login. A person with 2-step login is asked for the code on /app (the gate).
export default function Login() {
  const { t } = useTranslation()
  const { loading, session } = useAuth()

  if (!loading && session) return <Navigate to="/app" replace />

  return (
    <AuthLayout wide>
      <AuthCard
        mode="login"
        title={t('auth.login.title')}
        subtitle={t('auth.login.subtitle')}
        footer={
          <>
            {t('auth.login.noAccount')}{' '}
            <Link to="/signup" className="font-medium text-foreground underline-offset-4 hover:underline">
              {t('landing.createAccount')}
            </Link>
          </>
        }
      />
      <p className="mt-4 text-center text-sm">
        <Link to="/admin/login" className="font-medium text-white underline-offset-4 [text-shadow:0_1px_8px_rgb(0_0_0/0.9)] hover:underline">
          {t('auth.login.staff')}
        </Link>
      </p>
    </AuthLayout>
  )
}
