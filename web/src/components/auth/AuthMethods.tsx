import { zodResolver } from '@hookform/resolvers/zod'
import type { ReactNode } from 'react'
import { type Resolver, useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router'
import { z } from 'zod'
import { FormFieldset, SubmitButton } from '@/components/auth/FormState'
import { PasswordInput } from '@/components/auth/PasswordInput'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { normalizePhone } from '@/lib/phone'
import { supabase } from '@/lib/supabase'

export type AuthMode = 'login' | 'signup'
export type Sent = { key: string; email: string }
export type FormProps = { mode: AuthMode; onError: (key: string | null) => void; onSent: (sent: Sent) => void }

const MIN_LENGTH = 8
const redirectTo = () => `${window.location.origin}/app`

function emailPasswordSchema(mode: AuthMode) {
  const base = {
    password: z
      .string()
      .min(
        mode === 'signup' ? MIN_LENGTH : 1,
        mode === 'signup' ? 'auth.errors.passwordShort' : 'admin.errors.required',
      ),
    // Only the sign-up form has this field. On sign-in it must not be required, or the form
    // fails on a field nobody can see and the button seems to do nothing.
    confirm: mode === 'signup' ? z.string() : z.string().optional(),
  }
  return z
    .object({ email: z.email('admin.errors.email'), ...base })
    .refine((v) => mode === 'login' || v.password === v.confirm, {
      path: ['confirm'],
      message: 'admin.errors.passwordMismatch',
    })
}
function phonePasswordSchema(mode: AuthMode) {
  return z
    .object({
      phone: z.string().refine((v) => normalizePhone(v) !== null, 'auth.errors.phone'),
      password: z
        .string()
        .min(
          mode === 'signup' ? MIN_LENGTH : 1,
          mode === 'signup' ? 'auth.errors.passwordShort' : 'admin.errors.required',
        ),
      confirm: mode === 'signup' ? z.string() : z.string().optional(),
    })
    .refine((v) => mode === 'login' || v.password === v.confirm, {
      path: ['confirm'],
      message: 'admin.errors.passwordMismatch',
    })
}
const magicSchema = z.object({ email: z.email('admin.errors.email') })

// If validation fails on a field that is not on screen, say so instead of doing nothing
function onInvalidFactory(visible: string[], onError: (key: string | null) => void) {
  return (errors: Record<string, unknown>) => {
    if (!Object.keys(errors).some((name) => visible.includes(name))) onError('auth.login.error.error')
  }
}

type EmailValues = { email: string; password: string; confirm: string }
type PhoneValues = { phone: string; password: string; confirm: string }
type MagicValues = z.infer<typeof magicSchema>

function Field({
  id,
  label,
  help,
  error,
  children,
}: {
  id: string
  label: string
  help?: string
  error?: string
  children: ReactNode
}) {
  const { t } = useTranslation()
  return (
    <div className="space-y-2">
      <Label htmlFor={id}>{label}</Label>
      {children}
      {help && <p className="text-xs text-muted-foreground">{help}</p>}
      {error && <p className="text-sm text-destructive">{t(error)}</p>}
    </div>
  )
}

function EmailPasswordForm({ mode, onError, onSent }: FormProps) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<EmailValues>({
    resolver: zodResolver(emailPasswordSchema(mode)) as Resolver<EmailValues>,
    defaultValues: { email: '', password: '', confirm: '' },
  })

  async function onSubmit(values: EmailValues) {
    onError(null)
    if (mode === 'login') {
      const { error } = await supabase.auth.signInWithPassword({ email: values.email, password: values.password })
      if (!error) return navigate('/app', { replace: true })
      return onError(
        error.code === 'invalid_credentials'
          ? 'auth.login.error.invalid'
          : error.code === 'email_not_confirmed'
            ? 'auth.login.error.unconfirmed'
            : 'auth.login.error.error',
      )
    }
    const { data, error } = await supabase.auth.signUp({
      email: values.email,
      password: values.password,
      options: { emailRedirectTo: redirectTo() },
    })
    if (error) {
      return onError(
        error.code === 'user_already_exists'
          ? 'auth.signup.error.exists'
          : error.status === 429
            ? 'auth.signup.error.rate'
            : error.code === 'weak_password'
              ? 'auth.errors.passwordShort'
              : 'auth.signup.error.error',
      )
    }
    // "Confirm email" on: no session yet, the person must open the link first
    if (!data.session) return onSent({ key: 'auth.signup.checkEmail', email: values.email })
    void navigate('/app', { replace: true })
  }

  return (
    <form
      onSubmit={handleSubmit(
        onSubmit,
        onInvalidFactory(['email', 'password', ...(mode === 'signup' ? ['confirm'] : [])], onError),
      )}
      noValidate
    >
      <FormFieldset busy={isSubmitting}>
        <Field id="email" label={t('admin.login.email')} error={errors.email?.message}>
          <Input
            id="email"
            type="email"
            autoComplete={mode === 'login' ? 'username' : 'email'}
            dir="ltr"
            aria-invalid={!!errors.email}
            {...register('email')}
          />
        </Field>
        <Field
          id="password"
          label={t('admin.login.password')}
          help={mode === 'signup' ? t('auth.signup.passwordRule') : undefined}
          error={errors.password?.message}
        >
          <PasswordInput
            id="password"
            autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            aria-invalid={!!errors.password}
            {...register('password')}
          />
          {mode === 'login' && (
            <Link
              to="/forgot-password"
              className="inline-block text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
            >
              {t('auth.login.forgot')}
            </Link>
          )}
        </Field>
        {mode === 'signup' && (
          <Field id="confirm" label={t('admin.password.confirm')} error={errors.confirm?.message}>
            <PasswordInput
              id="confirm"
              autoComplete="new-password"
              aria-invalid={!!errors.confirm}
              {...register('confirm')}
            />
          </Field>
        )}
        <SubmitButton
          loading={isSubmitting}
          loadingLabel={t(mode === 'login' ? 'auth.state.signingIn' : 'auth.state.creating')}
        >
          {t(mode === 'login' ? 'admin.login.submit' : 'auth.signup.submit')}
        </SubmitButton>
      </FormFieldset>
    </form>
  )
}

// Passwordless: Supabase emails a one-time link. On the sign-up page it also creates the account.
function MagicLinkForm({ mode, onError, onSent }: FormProps) {
  const { t } = useTranslation()
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<MagicValues>({ resolver: zodResolver(magicSchema) })

  async function onSubmit({ email }: MagicValues) {
    onError(null)
    const { error } = await supabase.auth.signInWithOtp({
      email,
      options: { emailRedirectTo: redirectTo(), shouldCreateUser: mode === 'signup' },
    })
    if (error?.status === 429) return onError('auth.signup.error.rate')
    // On sign-in an unknown email is refused by Supabase. Show the same message either way,
    // so the form cannot be used to find out who has an account.
    const refusedUnknown = mode === 'login' && error?.status === 422
    if (error && !refusedUnknown) return onError('auth.magic.error')
    onSent({ key: 'auth.magic.sent', email })
  }

  return (
    <form onSubmit={handleSubmit(onSubmit, onInvalidFactory(['email'], onError))} noValidate>
      <FormFieldset busy={isSubmitting}>
        <p className="text-sm text-muted-foreground">{t('auth.magic.help')}</p>
        <Field id="magic-email" label={t('admin.login.email')} error={errors.email?.message}>
          <Input
            id="magic-email"
            type="email"
            autoComplete="email"
            dir="ltr"
            aria-invalid={!!errors.email}
            {...register('email')}
          />
        </Field>
        <SubmitButton loading={isSubmitting} loadingLabel={t('auth.magic.sending')}>
          {t('auth.magic.submit')}
        </SubmitButton>
      </FormFieldset>
    </form>
  )
}

// Mobile number + password, no SMS code. Needs the Phone provider turned on in Supabase with
// "Confirm phone" off, otherwise Supabase refuses and the message below is shown.
function PhoneForm({ mode, onError }: FormProps) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<PhoneValues>({
    resolver: zodResolver(phonePasswordSchema(mode)) as Resolver<PhoneValues>,
    defaultValues: { phone: '', password: '', confirm: '' },
  })

  async function onSubmit(values: PhoneValues) {
    onError(null)
    const phone = normalizePhone(values.phone) ?? values.phone
    const { data, error } =
      mode === 'login'
        ? await supabase.auth.signInWithPassword({ phone, password: values.password })
        : await supabase.auth.signUp({ phone, password: values.password })
    if (error) {
      return onError(
        error.code === 'invalid_credentials'
          ? 'auth.phone.error.invalid'
          : error.code === 'user_already_exists' || error.code === 'phone_exists'
            ? 'auth.phone.error.exists'
            : error.status === 429
              ? 'auth.signup.error.rate'
              : error.code === 'weak_password'
                ? 'auth.errors.passwordShort'
                : 'auth.phone.error.unavailable',
      )
    }
    // No session after sign-up means the project still asks for an SMS code, which we do not use
    if (!data.session) return onError('auth.phone.error.unavailable')
    void navigate('/app', { replace: true })
  }

  return (
    <form
      onSubmit={handleSubmit(
        onSubmit,
        onInvalidFactory(['phone', 'password', ...(mode === 'signup' ? ['confirm'] : [])], onError),
      )}
      noValidate
    >
      <FormFieldset busy={isSubmitting}>
        <Field
          id="auth-phone"
          label={t('auth.profile.phone')}
          help={t('auth.phone.help')}
          error={errors.phone?.message}
        >
          <Input
            id="auth-phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            dir="ltr"
            placeholder="09XXXXXXXX"
            aria-invalid={!!errors.phone}
            {...register('phone')}
          />
        </Field>
        <Field
          id="phone-password"
          label={t('admin.login.password')}
          help={mode === 'signup' ? t('auth.signup.passwordRule') : undefined}
          error={errors.password?.message}
        >
          <PasswordInput
            id="phone-password"
            autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            aria-invalid={!!errors.password}
            {...register('password')}
          />
        </Field>
        {mode === 'signup' && (
          <Field id="phone-confirm" label={t('admin.password.confirm')} error={errors.confirm?.message}>
            <PasswordInput
              id="phone-confirm"
              autoComplete="new-password"
              aria-invalid={!!errors.confirm}
              {...register('confirm')}
            />
          </Field>
        )}
        <SubmitButton
          loading={isSubmitting}
          loadingLabel={t(mode === 'login' ? 'auth.state.signingIn' : 'auth.state.creating')}
        >
          {t(mode === 'login' ? 'admin.login.submit' : 'auth.signup.submit')}
        </SubmitButton>
      </FormFieldset>
    </form>
  )
}

// The three form tabs shared by the sign-in and sign-up pages: password, magic link, phone
export function MethodTabs(props: FormProps) {
  const { t } = useTranslation()
  return (
    <Tabs defaultValue="password" onValueChange={() => props.onError(null)}>
      <TabsList className="w-full">
        <TabsTrigger value="password">{t('auth.tabs.password')}</TabsTrigger>
        <TabsTrigger value="magic">{t('auth.tabs.magic')}</TabsTrigger>
        <TabsTrigger value="phone">{t('auth.tabs.phone')}</TabsTrigger>
      </TabsList>
      <TabsContent value="password" className="pt-3">
        <EmailPasswordForm {...props} />
      </TabsContent>
      <TabsContent value="magic" className="pt-3">
        <MagicLinkForm {...props} />
      </TabsContent>
      <TabsContent value="phone" className="pt-3">
        <PhoneForm {...props} />
      </TabsContent>
    </Tabs>
  )
}
