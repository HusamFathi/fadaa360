import { useQuery } from '@tanstack/react-query'
import { Building2, ChevronRight, Pencil } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { TotpCard } from '@/components/account/TotpCard'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Item, ItemActions, ItemContent, ItemDescription, ItemMedia, ItemTitle } from '@/components/ui/item'
import { EditProfileDialog } from '@/components/user/EditProfileDialog'
import { useUser } from '@/components/user/RequireUser'
import { formatDate } from '@/lib/format'
import { listMyOrgs } from '@/lib/orgs'

// The second place in the user area: their details and their security setting
export default function UserProfile() {
  const { t, i18n } = useTranslation()
  const { user, profile } = useUser()
  const [editing, setEditing] = useState(false)
  // The gate only lets finished profiles in, so the profile is here
  const me = profile!
  const orgs = useQuery({ queryKey: ['my-orgs', me.id], queryFn: () => listMyOrgs(me.id) })
  const orgCount = orgs.data?.length

  const details: { label: string; value: string | null; ltr?: boolean }[] = [
    { label: t('auth.profile.name'), value: me.full_name },
    { label: t('auth.profile.phone'), value: me.phone, ltr: true },
    { label: t('admin.login.email'), value: me.email || user.email || null, ltr: true },
    { label: t('user.profile.gender'), value: me.gender ? t(`user.profile.genders.${me.gender}`) : null },
    { label: t('user.profile.ageGroup'), value: me.age_group, ltr: true },
    {
      label: t('user.profile.city'),
      value: me.city ? t(`user.cities.${me.city}`, { defaultValue: me.city }) : null,
    },
    { label: t('user.home.memberSince'), value: formatDate(me.created_at, i18n.language) },
  ]

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">{t('user.nav.profile')}</h1>
        <p className="text-muted-foreground">{t('user.profile.pageHelp')}</p>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>{t('user.home.profile')}</CardTitle>
            <CardDescription>{t('user.home.profileHelp')}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <dl className="space-y-2.5 text-sm">
              {details.map((d) => (
                <div key={d.label} className="flex justify-between gap-4">
                  <dt className="text-muted-foreground">{d.label}</dt>
                  <dd className="min-w-0 truncate text-end" dir={d.ltr ? 'ltr' : undefined}>
                    {d.value || <span className="text-muted-foreground">—</span>}
                  </dd>
                </div>
              ))}
            </dl>
            <Button variant="outline" className="w-full" onClick={() => setEditing(true)}>
              <Pencil />
              {t('user.profile.edit')}
            </Button>
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>{t('user.org.title')}</CardTitle>
              <CardDescription>{t('user.org.profileHelp')}</CardDescription>
            </CardHeader>
            <CardContent>
              <Item asChild variant="outline" className="bg-card">
                <Link to="/app/profile/org">
                  <ItemMedia variant="icon" className="size-10 rounded-lg bg-accent text-accent-foreground">
                    <Building2 />
                  </ItemMedia>
                  <ItemContent>
                    <ItemTitle>{t('user.org.tileTitle')}</ItemTitle>
                    <ItemDescription>
                      {orgCount === undefined
                        ? '…'
                        : orgCount === 0
                          ? t('user.org.tileNone')
                          : t('user.org.tileCount', { count: orgCount })}
                    </ItemDescription>
                  </ItemContent>
                  <ItemActions>
                    {orgCount === 0 && <Badge>{t('user.org.add')}</Badge>}
                    <ChevronRight className="size-4 text-muted-foreground rtl:rotate-180" aria-hidden />
                  </ItemActions>
                </Link>
              </Item>
            </CardContent>
          </Card>
          <TotpCard userId={user.id} />
        </div>
      </div>

      <EditProfileDialog open={editing} onOpenChange={setEditing} user={user} profile={me} />
    </div>
  )
}
