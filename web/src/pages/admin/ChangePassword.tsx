import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { toast } from 'sonner'
import { AuthLayout } from '@/components/AuthLayout'
import { NewPasswordForm } from '@/components/NewPasswordForm'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { useAuth } from '@/lib/auth'
import { supabase } from '@/lib/supabase'

// Forced after a login with a temporary password (new staff, or an admin reset)
export default function ChangePassword() {
  const { t } = useTranslation()
  const { staff, refresh, signOut } = useAuth()
  const navigate = useNavigate()

  async function onSubmit(password: string): Promise<string | null> {
    const { error } = await supabase.auth.updateUser({ password })
    if (error) {
      return error.code === 'same_password' ? 'admin.password.error.same' : 'admin.password.error.generic'
    }
    if (staff) {
      const { error: flagError } = await supabase
        .from('profiles')
        .update({ must_change_password: false })
        .eq('id', staff.id)
      if (flagError) return 'admin.password.error.generic'
    }
    await refresh()
    toast.success(t('auth.state.passwordChanged'))
    void navigate('/admin', { replace: true })
    return null
  }

  return (
    <AuthLayout>
      <Card>
        <CardHeader>
          <CardTitle>{t('admin.change.title')}</CardTitle>
          <CardDescription>{t('admin.change.subtitle')}</CardDescription>
        </CardHeader>
        <CardContent>
          <NewPasswordForm onSubmit={onSubmit} submitLabel={t('admin.change.submit')} />
          <Button variant="link" className="mt-2 w-full" onClick={() => void signOut()}>
            {t('admin.signOut')}
          </Button>
        </CardContent>
      </Card>
    </AuthLayout>
  )
}
