import { useTranslation } from 'react-i18next'
import { Link, Navigate } from 'react-router'
import { AuthLayout } from '@/components/AuthLayout'
import { AuthCard } from '@/components/auth/AuthCard'
import { useAuth } from '@/lib/auth'

// Public sign-up. Name, phone and consent are asked next, on /account.
export default function Signup() {
  const { t } = useTranslation()
  const { loading, session } = useAuth()

  if (!loading && session) return <Navigate to="/account" replace />

  return (
    <AuthLayout wide>
      <AuthCard
        mode="signup"
        title={t('auth.signup.title')}
        subtitle={t('auth.signup.subtitle')}
        footer={
          <>
            {t('auth.signup.haveAccount')}{' '}
            <Link to="/login" className="font-medium text-foreground underline-offset-4 hover:underline">
              {t('auth.login.title')}
            </Link>
          </>
        }
      />
    </AuthLayout>
  )
}
