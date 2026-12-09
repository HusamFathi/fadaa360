import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { z } from 'zod'
import { AuthLayout } from '@/components/AuthLayout'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { supabase } from '@/lib/supabase'

const schema = z.object({ email: z.email('admin.errors.email') })
type Values = z.infer<typeof schema>

// Step 1 of a reset: ask for the email. The answer is the same whether or not the email exists.
// `area` picks which sign-in the link goes back to: staff (default) or a normal user
export default function ForgotPassword({ area = 'admin' }: { area?: 'admin' | 'user' }) {
  const { t } = useTranslation()
  const isUser = area === 'user'
  const [sent, setSent] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<Values>({ resolver: zodResolver(schema) })

  async function onSubmit({ email }: Values) {
    setFormError(null)
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}${isUser ? '' : '/admin'}/reset-password`,
    })
    if (error?.status === 429) {
      setFormError('admin.forgot.error.rate')
      return
    }
    setSent(true)
  }

  return (
    <AuthLayout>
      <Card>
        <CardHeader>
          <CardTitle>{t('admin.forgot.title')}</CardTitle>
          <CardDescription>{t('admin.forgot.subtitle')}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {sent ? (
            <Alert>
              <AlertDescription>{t(isUser ? 'auth.forgot.sent' : 'admin.forgot.sent')}</AlertDescription>
            </Alert>
          ) : (
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
              {formError && (
                <Alert variant="destructive">
                  <AlertDescription>{t(formError)}</AlertDescription>
                </Alert>
              )}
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
              <Button type="submit" className="w-full" disabled={isSubmitting}>
                {isSubmitting ? t('admin.forgot.submitting') : t('admin.forgot.submit')}
              </Button>
            </form>
          )}
          {!isUser && <p className="text-center text-sm text-muted-foreground">{t('admin.forgot.askAdmin')}</p>}
          <Button asChild variant="link" className="w-full">
            <Link to={isUser ? '/login' : '/admin/login'}>{t('admin.forgot.back')}</Link>
          </Button>
        </CardContent>
      </Card>
    </AuthLayout>
  )
}
