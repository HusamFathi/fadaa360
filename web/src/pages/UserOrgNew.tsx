import { zodResolver } from '@hookform/resolvers/zod'
import { useQueryClient } from '@tanstack/react-query'
import { ChevronLeft } from 'lucide-react'
import { useRef, useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { useTranslation } from 'react-i18next'
import { Link, useNavigate } from 'react-router'
import { toast } from 'sonner'
import { z } from 'zod'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { DocumentField } from '@/components/user/DocumentField'
import { useUser } from '@/components/user/RequireUser'
import { normalizePhone } from '@/lib/phone'
import { CITIES } from '@/lib/profile'
import {
  createOrg,
  DOC_SLOTS,
  DOC_TYPES,
  type DocSlot,
  INDUSTRIES,
  MAX_DOC_BYTES,
  ORG_TYPES,
  type OrgProgress,
  type OrgType,
  REQUIRED_DOCS,
} from '@/lib/orgs'

const OTHER = 'other'
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/

// A website typed without http(s) gets https:// in front. Returns null when it is not a web address.
function cleanWebsite(input: string): string | null {
  const text = input.trim()
  if (text === '') return ''
  const withScheme = /^https?:\/\//i.test(text) ? text : `https://${text}`
  try {
    const url = new URL(withScheme)
    return url.hostname.includes('.') ? withScheme : null
  } catch {
    return null
  }
}

const file = z.instanceof(File).nullable()
const schema = z
  .object({
    name: z.string().trim().min(2, 'user.org.errors.name').max(120, 'user.org.errors.name'),
    org_type: z.string().refine((v) => (ORG_TYPES as readonly string[]).includes(v), 'user.org.errors.type'),
    industry: z.string().min(1, 'user.org.errors.industry'),
    city_choice: z.string().min(1, 'user.org.errors.city'),
    city_other: z.string(),
    address: z.string().trim().max(200, 'user.org.errors.address'),
    contact_phone: z.string().refine((v) => normalizePhone(v) !== null, 'auth.errors.phone'),
    contact_email: z.string().trim().refine((v) => v === '' || EMAIL.test(v), 'admin.errors.email'),
    website: z.string().refine((v) => cleanWebsite(v) !== null, 'user.org.errors.website'),
    license: file,
    commercial_license: file,
    chamber_registration: file,
  })
  .superRefine((v, ctx) => {
    if (v.city_choice === OTHER && v.city_other.trim() === '') {
      ctx.addIssue({ code: 'custom', path: ['city_other'], message: 'admin.errors.required' })
    }
    const required = (ORG_TYPES as readonly string[]).includes(v.org_type) ? REQUIRED_DOCS[v.org_type as OrgType] : []
    for (const slot of DOC_SLOTS) {
      const f = v[slot]
      if (!f) {
        if (required.includes(slot)) ctx.addIssue({ code: 'custom', path: [slot], message: 'user.org.errors.docRequired' })
      } else if (!DOC_TYPES.includes(f.type)) {
        ctx.addIssue({ code: 'custom', path: [slot], message: 'user.org.errors.docType' })
      } else if (f.size > MAX_DOC_BYTES) {
        ctx.addIssue({ code: 'custom', path: [slot], message: 'user.org.errors.docSize' })
      }
    }
  })
type Values = z.infer<typeof schema>

// The page for adding an organization: basics, where it is, how to reach it, and its papers
export default function UserOrgNew() {
  const { t } = useTranslation()
  const { profile } = useUser()
  const me = profile!
  const navigate = useNavigate()
  const qc = useQueryClient()
  const [failure, setFailure] = useState<string | null>(null)
  // Remembers what was already saved if an upload fails, so trying again does not add a second organization
  const progress = useRef<OrgProgress>({ paths: {} })
  const {
    register,
    control,
    watch,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: '',
      org_type: '',
      industry: '',
      city_choice: '',
      city_other: '',
      address: '',
      contact_phone: '',
      contact_email: '',
      website: '',
      license: null,
      commercial_license: null,
      chamber_registration: null,
    },
  })
  const orgType = watch('org_type')
  const cityChoice = watch('city_choice')
  const required = (ORG_TYPES as readonly string[]).includes(orgType) ? REQUIRED_DOCS[orgType as OrgType] : []

  async function onSubmit(v: Values) {
    setFailure(null)
    const files: Partial<Record<DocSlot, File>> = {}
    for (const slot of DOC_SLOTS) if (v[slot]) files[slot] = v[slot]
    const result = await createOrg(
      me.id,
      {
        name: v.name,
        orgType: v.org_type as OrgType,
        industry: v.industry,
        city: v.city_choice === OTHER ? v.city_other.trim() : v.city_choice,
        address: v.address.trim() || null,
        contactPhone: normalizePhone(v.contact_phone) ?? v.contact_phone,
        contactEmail: v.contact_email.trim() || null,
        website: cleanWebsite(v.website) || null,
        files,
      },
      progress.current,
    )
    if (result) return setFailure(`user.org.errors.${result}`)
    await qc.invalidateQueries({ queryKey: ['my-orgs', me.id] })
    toast.success(t('user.org.added'))
    navigate('/app/profile/org', { replace: true })
  }

  const err = (name: keyof Values) => {
    const m = errors[name]?.message
    return m ? <p className="text-sm text-destructive">{t(m)}</p> : null
  }

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <Button asChild variant="ghost" size="sm" className="-ms-2">
          <Link to="/app/profile/org">
            <ChevronLeft className="rtl:rotate-180" />
            {t('user.org.title')}
          </Link>
        </Button>
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{t('user.org.addTitle')}</h1>
          <p className="text-muted-foreground">{t('user.org.addHelp')}</p>
        </div>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="mx-auto max-w-3xl space-y-6" noValidate>
        {failure && (
          <Alert variant="destructive">
            <AlertDescription>{t(failure)}</AlertDescription>
          </Alert>
        )}

        <Card>
          <CardHeader>
            <CardTitle>{t('user.org.sections.basics')}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="org_name">{t('user.org.name')}</Label>
              <Input id="org_name" aria-invalid={!!errors.name} {...register('name')} />
              {err('name')}
            </div>

            <div className="space-y-2">
              <Label>{t('user.org.type')}</Label>
              <Controller
                control={control}
                name="org_type"
                render={({ field }) => (
                  <RadioGroup value={field.value} onValueChange={field.onChange} className="grid gap-3 sm:grid-cols-2">
                    {ORG_TYPES.map((type) => (
                      <Label
                        key={type}
                        htmlFor={`type-${type}`}
                        className="flex cursor-pointer items-start gap-3 rounded-lg border p-3 font-normal has-[[data-state=checked]]:border-primary has-[[data-state=checked]]:bg-accent/50"
                      >
                        <RadioGroupItem id={`type-${type}`} value={type} className="mt-0.5" />
                        <span className="space-y-0.5">
                          <span className="block font-medium">{t(`user.org.types.${type}`)}</span>
                          <span className="block text-xs text-muted-foreground">{t(`user.org.typeHelp.${type}`)}</span>
                        </span>
                      </Label>
                    ))}
                  </RadioGroup>
                )}
              />
              {err('org_type')}
            </div>

            <div className="space-y-2">
              <Label htmlFor="industry">{t('user.org.industry')}</Label>
              <Controller
                control={control}
                name="industry"
                render={({ field }) => (
                  <Select value={field.value || undefined} onValueChange={field.onChange}>
                    <SelectTrigger id="industry" className="w-full" aria-invalid={!!errors.industry}>
                      <SelectValue placeholder={t('user.profile.choose')} />
                    </SelectTrigger>
                    <SelectContent>
                      {INDUSTRIES.map((i) => (
                        <SelectItem key={i} value={i}>
                          {t(`user.org.industries.${i}`)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
              {err('industry')}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t('user.org.sections.location')}</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="org_city">{t('user.profile.city')}</Label>
              <Controller
                control={control}
                name="city_choice"
                render={({ field }) => (
                  <Select value={field.value || undefined} onValueChange={field.onChange}>
                    <SelectTrigger id="org_city" className="w-full" aria-invalid={!!errors.city_choice}>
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
              {err('city_choice')}
            </div>
            {cityChoice === OTHER && (
              <div className="space-y-2">
                <Label htmlFor="org_city_other">{t('user.profile.cityName')}</Label>
                <Input id="org_city_other" aria-invalid={!!errors.city_other} {...register('city_other')} />
                {err('city_other')}
              </div>
            )}
            <div className={`space-y-2 ${cityChoice === OTHER ? 'sm:col-span-2' : ''}`}>
              <Label htmlFor="org_address">
                {t('user.org.address')} <span className="font-normal text-muted-foreground">({t('user.profile.optional')})</span>
              </Label>
              <Input id="org_address" autoComplete="street-address" aria-invalid={!!errors.address} {...register('address')} />
              {err('address')}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t('user.org.sections.contact')}</CardTitle>
            <CardDescription>{t('user.org.sections.contactHelp')}</CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="org_phone">{t('user.org.phone')}</Label>
              <Input
                id="org_phone"
                type="tel"
                inputMode="tel"
                dir="ltr"
                placeholder="09XXXXXXXX"
                aria-invalid={!!errors.contact_phone}
                {...register('contact_phone')}
              />
              {err('contact_phone')}
            </div>
            <div className="space-y-2">
              <Label htmlFor="org_email">
                {t('admin.login.email')} <span className="font-normal text-muted-foreground">({t('user.profile.optional')})</span>
              </Label>
              <Input id="org_email" type="email" dir="ltr" aria-invalid={!!errors.contact_email} {...register('contact_email')} />
              {err('contact_email')}
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="org_website">
                {t('user.org.website')} <span className="font-normal text-muted-foreground">({t('user.profile.optional')})</span>
              </Label>
              <Input id="org_website" dir="ltr" placeholder="example.ly" aria-invalid={!!errors.website} {...register('website')} />
              {err('website')}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>{t('user.org.sections.documents')}</CardTitle>
            <CardDescription>
              {orgType ? t(`user.org.docsHelp.${orgType}`) : t('user.org.docsHelp.none')} {t('user.org.docsLimit')}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {DOC_SLOTS.map((slot) => (
              <Controller
                key={slot}
                control={control}
                name={slot}
                render={({ field }) => (
                  <DocumentField
                    id={`doc-${slot}`}
                    label={t(`user.org.docs.${slot}`)}
                    required={required.includes(slot)}
                    file={field.value}
                    onChange={field.onChange}
                    error={errors[slot]?.message}
                  />
                )}
              />
            ))}
          </CardContent>
        </Card>

        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <Button asChild variant="outline">
            <Link to="/app/profile/org">{t('user.org.cancel')}</Link>
          </Button>
          <Button type="submit" size="lg" disabled={isSubmitting}>
            {isSubmitting ? t('auth.profile.saving') : t('user.org.submit')}
          </Button>
        </div>
      </form>
    </div>
  )
}
