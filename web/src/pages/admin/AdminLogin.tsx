import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { Link, Navigate, useLocation, useNavigate } from 'react-router'
import { z } from 'zod'
import { AuthLayout } from '@/components/AuthLayout'
import { FormFieldset, FormMessage, SubmitButton } from '@/components/auth/FormState'
import { PasswordInput } from '@/components/auth/PasswordInput'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { useAuth } from '@/lib/auth'

const schema = z.object({
  email: z.email('admin.errors.email'),
  password: z.string().min(1, 'admin.errors.required'),
})
type Values = z.infer<typeof schema>

export default function AdminLogin() {
  const { t } = useTranslation()
  const { loading, staff, signIn } = useAuth()
  const navigate = useNavigate()
  const notice = (useLocation().state as { notice?: string } | null)?.notice
  const [formError, setFormError] = useState<string | null>(null)
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<Values>({ resolver: zodResolver(schema) })

  // Already signed in as staff: skip the form (the guard sends admins to the 2-step screen)
  if (!loading && staff) return <Navigate to="/admin" replace />

  async function onSubmit(values: Values) {
    setFormError(null)
    const result = await signIn(values.email, values.password)
    if (result === 'ok') {
      void navigate('/admin', { replace: true })
    } else {
      setFormError(`admin.login.error.${result}`)
    }
  }

  return (
    <AuthLayout>
      <Card>
        <CardHeader>
          <CardTitle>{t('admin.login.title')}</CardTitle>
          <CardDescription>{t('admin.login.subtitle')}</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit(onSubmit)} noValidate>
            <FormFieldset busy={isSubmitting}>
              {notice === 'passwordReset' && !formError && (
                <FormMessage type="success">{t('admin.login.passwordResetDone')}</FormMessage>
              )}
              {formError && <FormMessage type="error">{t(formError)}</FormMessage>}
              <div className="space-y-2">
                <Label htmlFor="email">{t('admin.login.email')}</Label>
                <Input
                  id="email"
                  type="email"
                  autoComplete="username"
                  dir="ltr"
                  aria-invalid={!!errors.email}
                  {...register('email')}
                />
                {errors.email && <p className="text-sm text-destructive">{t(errors.email.message ?? '')}</p>}
              </div>
              <div className="space-y-2">
                <Label htmlFor="password">{t('admin.login.password')}</Label>
                <PasswordInput
                  id="password"
                  autoComplete="current-password"
                  aria-invalid={!!errors.password}
                  {...register('password')}
                />
                {errors.password && <p className="text-sm text-destructive">{t(errors.password.message ?? '')}</p>}
              </div>
              <SubmitButton loading={isSubmitting} loadingLabel={t('admin.login.submitting')}>
                {t('admin.login.submit')}
              </SubmitButton>
              <div className="text-center">
                <Link
                  to="/admin/forgot-password"
                  className="text-sm text-muted-foreground underline-offset-4 hover:underline"
                >
                  {t('admin.login.forgot')}
                </Link>
              </div>
            </FormFieldset>
          </form>
        </CardContent>
      </Card>
    </AuthLayout>
  )
}
