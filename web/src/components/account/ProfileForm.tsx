import { zodResolver } from '@hookform/resolvers/zod'
import type { User } from '@supabase/supabase-js'
import { useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { z } from 'zod'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { normalizePhone } from '@/lib/phone'
import { type MyProfile, saveMyProfile } from '@/lib/profile'

const schema = z.object({
  full_name: z.string().trim().min(1, 'admin.errors.required'),
  phone: z.string().refine((v) => normalizePhone(v) !== null, 'auth.errors.phone'),
  consent: z.boolean().refine((v) => v, 'auth.errors.consent'),
})
type Values = z.infer<typeof schema>

// Last sign-up step for everyone, whether they came by Google or by email:
// name, mobile number (saved as typed, no SMS code) and the consent.
export function ProfileForm({ user, existing, onSaved }: { user: User; existing: MyProfile | null; onSaved: () => void }) {
  const { t } = useTranslation()
  const [formError, setFormError] = useState<string | null>(null)
  const meta = user.user_metadata as { full_name?: string; name?: string }
  const {
    register,
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      full_name: existing?.full_name ?? meta.full_name ?? meta.name ?? '',
      phone: existing?.phone ?? (user.phone ? `+${user.phone.replace(/^\+/, '')}` : ''),
      consent: false,
    },
  })

  async function onSubmit(values: Values) {
    setFormError(null)
    const failure = await saveMyProfile({
      authUserId: user.id,
      email: user.email || null, // phone-only accounts have an empty email
      fullName: values.full_name.trim(),
      phone: normalizePhone(values.phone) ?? values.phone,
      existing,
    })
    if (failure) return setFormError(`auth.profile.error.${failure}`)
    onSaved()
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
      {formError && (
        <Alert variant="destructive">
          <AlertDescription>{t(formError)}</AlertDescription>
        </Alert>
      )}
      <div className="space-y-2">
        <Label htmlFor="full_name">{t('auth.profile.name')}</Label>
        <Input id="full_name" autoComplete="name" aria-invalid={!!errors.full_name} {...register('full_name')} />
        {errors.full_name && <p className="text-sm text-destructive">{t(errors.full_name.message ?? '')}</p>}
      </div>
      <div className="space-y-2">
        <Label htmlFor="phone">{t('auth.profile.phone')}</Label>
        <Input
          id="phone"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          dir="ltr"
          placeholder="09XXXXXXXX"
          aria-invalid={!!errors.phone}
          {...register('phone')}
        />
        <p className="text-xs text-muted-foreground">{t('auth.profile.phoneHelp')}</p>
        {errors.phone && <p className="text-sm text-destructive">{t(errors.phone.message ?? '')}</p>}
      </div>
      <div className="space-y-2">
        <div className="flex items-start gap-3">
          <Controller
            control={control}
            name="consent"
            render={({ field }) => (
              <Checkbox
                id="consent"
                className="mt-1"
                checked={field.value}
                onCheckedChange={(v) => field.onChange(v === true)}
                aria-invalid={!!errors.consent}
              />
            )}
          />
          <Label htmlFor="consent" className="text-sm leading-relaxed font-normal">
            {t('auth.profile.consent')}
          </Label>
        </div>
        {errors.consent && <p className="text-sm text-destructive">{t(errors.consent.message ?? '')}</p>}
      </div>
      <Button type="submit" className="w-full" disabled={isSubmitting}>
        {isSubmitting ? t('auth.profile.saving') : t('auth.profile.submit')}
      </Button>
    </form>
  )
}
