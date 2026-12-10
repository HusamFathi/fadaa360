import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { FormFieldset, FormMessage, SubmitButton } from '@/components/auth/FormState'
import { PasswordInput } from '@/components/auth/PasswordInput'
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
    <form onSubmit={handleSubmit(submit)} noValidate>
      <FormFieldset busy={isSubmitting}>
        {formError && <FormMessage type="error">{t(formError)}</FormMessage>}
        <div className="space-y-2">
          <Label htmlFor="password">{t('admin.password.new')}</Label>
          <PasswordInput
            id="password"
            autoComplete="new-password"
            aria-invalid={!!errors.password}
            {...register('password')}
          />
          <p className="text-xs text-muted-foreground">{t('admin.password.rule')}</p>
          {errors.password && <p className="text-sm text-destructive">{t(errors.password.message ?? '')}</p>}
        </div>
        <div className="space-y-2">
          <Label htmlFor="confirm">{t('admin.password.confirm')}</Label>
          <PasswordInput
            id="confirm"
            autoComplete="new-password"
            aria-invalid={!!errors.confirm}
            {...register('confirm')}
          />
          {errors.confirm && <p className="text-sm text-destructive">{t(errors.confirm.message ?? '')}</p>}
        </div>
        <SubmitButton loading={isSubmitting} loadingLabel={t('auth.state.saving')}>
          {submitLabel}
        </SubmitButton>
      </FormFieldset>
    </form>
  )
}
