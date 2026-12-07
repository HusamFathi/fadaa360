import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { type NewPasswordValues, newPasswordSchema } from '@/lib/password'

type Props = {
  // Returns a translation key if it failed, or null on success
  onSubmit: (password: string) => Promise<string | null>
  submitLabel: string
}

export function NewPasswordForm({ onSubmit, submitLabel }: Props) {
  const { t } = useTranslation()
  const [formError, setFormError] = useState<string | null>(null)
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<NewPasswordValues>({ resolver: zodResolver(newPasswordSchema) })

  async function submit(values: NewPasswordValues) {
    setFormError(null)
    setFormError(await onSubmit(values.password))
  }

  return (
    <form onSubmit={handleSubmit(submit)} className="space-y-4" noValidate>
      {formError && (
        <Alert variant="destructive">
          <AlertDescription>{t(formError)}</AlertDescription>
        </Alert>
      )}
      <div className="space-y-2">
        <Label htmlFor="password">{t('admin.password.new')}</Label>
        <Input
          id="password"
          type="password"
          autoComplete="new-password"
          dir="ltr"
          aria-invalid={!!errors.password}
          {...register('password')}
        />
        <p className="text-xs text-muted-foreground">{t('admin.password.rule')}</p>
        {errors.password && <p className="text-sm text-destructive">{t(errors.password.message ?? '')}</p>}
      </div>
      <div className="space-y-2">
        <Label htmlFor="confirm">{t('admin.password.confirm')}</Label>
        <Input
          id="confirm"
          type="password"
          autoComplete="new-password"
          dir="ltr"
          aria-invalid={!!errors.confirm}
          {...register('confirm')}
        />
        {errors.confirm && <p className="text-sm text-destructive">{t(errors.confirm.message ?? '')}</p>}
      </div>
      <Button type="submit" className="w-full" disabled={isSubmitting}>
        {submitLabel}
      </Button>
    </form>
  )
}
