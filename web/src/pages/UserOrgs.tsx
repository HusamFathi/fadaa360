import { useQuery } from '@tanstack/react-query'
import { Building2, Check, ChevronLeft, ClipboardCheck, DoorOpen, Plus } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { Item, ItemActions, ItemContent, ItemDescription, ItemGroup, ItemMedia, ItemTitle } from '@/components/ui/item'
import { Skeleton } from '@/components/ui/skeleton'
import { useUser } from '@/components/user/RequireUser'
import { formatDate } from '@/lib/format'
import { DOC_SLOTS, listMyOrgs, type OrgStatus } from '@/lib/orgs'

const STATUS_VARIANT: Record<OrgStatus, 'secondary' | 'default' | 'destructive'> = {
  pending: 'secondary',
  verified: 'default',
  rejected: 'destructive',
}

// "My organizations": the person's organizations, and the way to add one
export default function UserOrgs() {
  const { t, i18n } = useTranslation()
  const { profile } = useUser()
  const me = profile!
  const orgs = useQuery({ queryKey: ['my-orgs', me.id], queryFn: () => listMyOrgs(me.id) })

  const steps = [
    { icon: Plus, text: t('user.org.step1') },
    { icon: ClipboardCheck, text: t('user.org.step2') },
    { icon: DoorOpen, text: t('user.org.step3') },
  ]

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <Button asChild variant="ghost" size="sm" className="-ms-2">
          <Link to="/app/profile">
            <ChevronLeft className="rtl:rotate-180" />
            {t('user.nav.profile')}
          </Link>
        </Button>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">{t('user.org.title')}</h1>
            <p className="text-muted-foreground">{t('user.org.subtitle')}</p>
          </div>
          {orgs.data && orgs.data.length > 0 && (
            <Button asChild>
              <Link to="/app/profile/org/new">
                <Plus />
                {t('user.org.add')}
              </Link>
            </Button>
          )}
        </div>
      </div>

      {orgs.isPending ? (
        <Skeleton className="h-20 w-full" />
      ) : orgs.isError ? (
        <p className="text-sm text-destructive">{t('user.home.loadError')}</p>
      ) : orgs.data.length === 0 ? (
        <Card className="overflow-hidden bg-gradient-to-b from-accent/60 to-card">
          <CardContent className="space-y-6">
            <Empty>
              <EmptyHeader>
                <EmptyMedia
                  variant="icon"
                  className="size-14 rounded-2xl bg-primary text-primary-foreground [&_svg:not([class*='size-'])]:size-7"
                >
                  <Building2 />
                </EmptyMedia>
                <EmptyTitle className="text-xl">{t('user.org.emptyTitle')}</EmptyTitle>
                <EmptyDescription>{t('user.org.emptyHelp')}</EmptyDescription>
              </EmptyHeader>
              <EmptyContent>
                <Button asChild size="lg">
                  <Link to="/app/profile/org/new">
                    <Plus />
                    {t('user.org.add')}
                  </Link>
                </Button>
              </EmptyContent>
            </Empty>
            <ol className="mx-auto grid w-full max-w-3xl gap-3 text-start text-sm text-muted-foreground sm:grid-cols-3">
              {steps.map(({ icon: Icon, text }, i) => (
                <li key={text} className="flex items-start gap-2.5 rounded-lg bg-background/70 p-3">
                  <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-accent text-xs font-semibold text-accent-foreground">
                    {i + 1}
                  </span>
                  <span className="flex-1">{text}</span>
                  <Icon className="mt-0.5 size-4 shrink-0" aria-hidden />
                </li>
              ))}
            </ol>
          </CardContent>
        </Card>
      ) : (
        <ItemGroup className="gap-3">
          {orgs.data.map((o) => (
            <Item key={o.id} variant="outline" className="bg-card">
              <ItemMedia variant="icon" className="size-10 rounded-lg bg-accent text-accent-foreground">
                <Building2 />
              </ItemMedia>
              <ItemContent>
                <ItemTitle>{o.name}</ItemTitle>
                <ItemDescription>
                  {[
                    o.org_type && t(`user.org.types.${o.org_type}`),
                    o.industry && t(`user.org.industries.${o.industry}`, { defaultValue: o.industry }),
                    o.city && t(`user.cities.${o.city}`, { defaultValue: o.city }),
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </ItemDescription>
                <ItemDescription>
                  {t(`user.org.role.${o.role}`)} · {formatDate(o.created_at, i18n.language)}
                </ItemDescription>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {DOC_SLOTS.map((slot) => (
                    <Badge
                      key={slot}
                      variant={o.docs[slot] ? 'secondary' : 'outline'}
                      className={o.docs[slot] ? '' : 'text-muted-foreground'}
                    >
                      {o.docs[slot] && <Check />}
                      {t(`user.org.docs.${slot}`)}
                    </Badge>
                  ))}
                </div>
                {o.status === 'pending' && <ItemDescription>{t('user.org.pendingHelp')}</ItemDescription>}
                {o.status === 'rejected' && (
                  <div className="space-y-1 pt-1 text-sm">
                    <p className="text-muted-foreground">{t('user.org.rejectedHelp')}</p>
                    {o.rejection_reason && (
                      <p className="rounded-lg border border-destructive/30 bg-destructive/5 p-2">
                        <span className="block text-xs text-muted-foreground">{t('user.org.rejectionReason')}</span>
                        {o.rejection_reason}
                      </p>
                    )}
                  </div>
                )}
              </ItemContent>
              <ItemActions>
                <Badge variant={STATUS_VARIANT[o.status]}>{t(`user.org.status.${o.status}`)}</Badge>
              </ItemActions>
            </Item>
          ))}
        </ItemGroup>
      )}
    </div>
  )
}
