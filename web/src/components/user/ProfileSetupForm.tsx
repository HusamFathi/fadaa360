import { zodResolver } from '@hookform/resolvers/zod'
import type { User } from '@supabase/supabase-js'
import { useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { z } from 'zod'
import { FormFieldset, FormMessage, SubmitButton } from '@/components/auth/FormState'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { normalizePhone } from '@/lib/phone'
import { AGE_GROUPS, CITIES, GENDERS, type MyProfile, saveMyProfile } from '@/lib/profile'

const OTHER = 'other'

const schema = z
  .object({
    full_name: z.string().trim().min(1, 'admin.errors.required'),
    phone: z.string().refine((v) => normalizePhone(v) !== null, 'auth.errors.phone'),
    gender: z.string(),
    age_group: z.string(),
    city_choice: z.string(),
    city_other: z.string(),
    consent: z.boolean(),
    needsConsent: z.boolean(),
  })
  .superRefine((v, ctx) => {
    if (v.city_choice === OTHER && v.city_other.trim() === '') {
      ctx.addIssue({ code: 'custom', path: ['city_other'], message: 'admin.errors.required' })
    }
    if (v.needsConsent && !v.consent) {
      ctx.addIssue({ code: 'custom', path: ['consent'], message: 'auth.errors.consent' })
    }
  })
type Values = z.infer<typeof schema>

// A stored city is either one of the list or something the person typed
function cityDefaults(city: string | null | undefined) {
  if (!city) return { city_choice: '', city_other: '' }
  return (CITIES as readonly string[]).includes(city)
    ? { city_choice: city, city_other: '' }
    : { city_choice: OTHER, city_other: city }
}

// The profile form, used for the first setup and for editing later. Name and mobile number are needed
// (the front desk finds a registration by them). Gender, age group and city are optional and only used
// for anonymous program statistics. The consent box shows only while consent is still missing.
export function ProfileSetupForm({
  user,
  existing,
  needsConsent,
  submitLabel,
  onSaved,
}: {
  user: User
  existing: MyProfile | null
  needsConsent: boolean
  submitLabel: string
  onSaved: () => void
}) {
  const { t } = useTranslation()
  const [formError, setFormError] = useState<string | null>(null)
  const meta = user.user_metadata as { full_name?: string; name?: string }
  const {
    register,
    control,
    watch,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      full_name: existing?.full_name ?? meta.full_name ?? meta.name ?? '',
      phone: existing?.phone ?? (user.phone ? `+${user.phone.replace(/^\+/, '')}` : ''),
      gender: existing?.gender ?? '',
      age_group: existing?.age_group ?? '',
      ...cityDefaults(existing?.city),
      consent: false,
      needsConsent,
    },
  })
  const cityChoice = watch('city_choice')

  async function onSubmit(values: Values) {
    setFormError(null)
    const city = values.city_choice === OTHER ? values.city_other.trim() : values.city_choice
    const failure = await saveMyProfile({
      authUserId: user.id,
      email: user.email || null, // phone-only accounts have an empty email
      fullName: values.full_name.trim(),
      phone: normalizePhone(values.phone) ?? values.phone,
      gender: values.gender || null,
      ageGroup: values.age_group || null,
      city: city || null,
      existing,
      needsConsent,
    })
    if (failure) return setFormError(`auth.profile.error.${failure}`)
    onSaved()
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate>
      <FormFieldset busy={isSubmitting}>
        {formError && <FormMessage type="error">{t(formError)}</FormMessage>}

        <div className="grid gap-4 sm:grid-cols-2">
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
            {errors.phone && <p className="text-sm text-destructive">{t(errors.phone.message ?? '')}</p>}
          </div>
        </div>
        <p className="-mt-2 text-xs text-muted-foreground">{t('auth.profile.phoneHelp')}</p>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label>
              {t('user.profile.gender')}{' '}
              <span className="font-normal text-muted-foreground">({t('user.profile.optional')})</span>
            </Label>
            <Controller
              control={control}
              name="gender"
              render={({ field }) => (
                <RadioGroup value={field.value} onValueChange={field.onChange} className="flex gap-5 pt-1.5">
                  {GENDERS.map((g) => (
                    <div key={g} className="flex items-center gap-2">
                      <RadioGroupItem id={`gender-${g}`} value={g} />
                      <Label htmlFor={`gender-${g}`} className="font-normal">
                        {t(`user.profile.genders.${g}`)}
                      </Label>
                    </div>
                  ))}
                </RadioGroup>
              )}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="age_group">
              {t('user.profile.ageGroup')}{' '}
              <span className="font-normal text-muted-foreground">({t('user.profile.optional')})</span>
            </Label>
            <Controller
              control={control}
              name="age_group"
              render={({ field }) => (
                <Select value={field.value || undefined} onValueChange={field.onChange}>
                  <SelectTrigger id="age_group" className="w-full">
                    <SelectValue placeholder={t('user.profile.choose')} />
                  </SelectTrigger>
                  <SelectContent>
                    {AGE_GROUPS.map((a) => (
                      <SelectItem key={a} value={a}>
                        <span dir="ltr">{a}</span>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="city_choice">
              {t('user.profile.city')}{' '}
              <span className="font-normal text-muted-foreground">({t('user.profile.optional')})</span>
            </Label>
            <Controller
              control={control}
              name="city_choice"
              render={({ field }) => (
                <Select value={field.value || undefined} onValueChange={field.onChange}>
                  <SelectTrigger id="city_choice" className="w-full">
                    <SelectValue placeholder={t('user.profile.choose')} />
                  </SelectTrigger>
                  <SelectContent>
                    {CITIES.map((c) => (
                      <SelectItem key={c} value={c}>
                        {t(`user.cities.${c}`)}
                      </SelectItem>
                    ))}
                    <SelectItem value={OTHER}>{t('user.profile.otherCity')}</SelectItem>
                  </SelectContent>
                </Select>
              )}
            />
          </div>
          {cityChoice === OTHER && (
            <div className="space-y-2">
              <Label htmlFor="city_other">{t('user.profile.cityName')}</Label>
              <Input id="city_other" aria-invalid={!!errors.city_other} {...register('city_other')} />
              {errors.city_other && <p className="text-sm text-destructive">{t(errors.city_other.message ?? '')}</p>}
            </div>
          )}
        </div>

        {needsConsent && (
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
        )}

        <SubmitButton loading={isSubmitting} loadingLabel={t('auth.profile.saving')}>
          {submitLabel}
        </SubmitButton>
      </FormFieldset>
    </form>
  )
}
