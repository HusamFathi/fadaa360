import { useQuery } from '@tanstack/react-query'
import { Building2, ChevronRight, DoorOpen, Plus } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { useUser } from '@/components/user/RequireUser'
import { listMyOrgs, type OrgStatus } from '@/lib/orgs'

const STATUS_VARIANT: Record<OrgStatus, 'secondary' | 'default' | 'destructive'> = {
  pending: 'secondary',
  verified: 'default',
  rejected: 'destructive',
}

// On the home page: the person's organizations and their status, or the way to add one
export function MyOrgCard() {
  const { t } = useTranslation()
  const { profile } = useUser()
  const me = profile!
  const orgs = useQuery({ queryKey: ['my-orgs', me.id], queryFn: () => listMyOrgs(me.id) })

  if (orgs.isPending) return <Skeleton className="h-20 w-full rounded-xl" />
  // A failed load should not shout on the home page; the full list is one tap away
  if (orgs.isError) return null

  if (orgs.data.length === 0) {
    return (
      <Card className="bg-gradient-to-b from-accent/60 to-card">
        <CardContent className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <Building2 className="size-5" aria-hidden />
            </span>
            <div className="min-w-0">
              <p className="font-semibold">{t('user.org.emptyTitle')}</p>
              <p className="text-sm text-muted-foreground">{t('user.org.emptyHelp')}</p>
            </div>
          </div>
          <Button asChild>
            <Link to="/app/profile/org/new">
              <Plus />
              {t('user.org.add')}
            </Link>
          </Button>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card>
      <CardContent className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 font-semibold">
            <Building2 className="size-4 text-primary" aria-hidden />
            {t('user.org.title')}
          </h2>
          <Button asChild variant="ghost" size="sm">
            <Link to="/app/profile/org">
              {t('user.home.manage')}
              <ChevronRight className="rtl:rotate-180" />
            </Link>
          </Button>
        </div>
        <ul className="divide-y">
          {orgs.data.map((o) => (
            <li key={o.id} className="flex items-center justify-between gap-3 py-2 first:pt-0 last:pb-0">
              <span className="min-w-0 truncate font-medium">{o.name}</span>
              <Badge variant={STATUS_VARIANT[o.status]}>{t(`user.org.status.${o.status}`)}</Badge>
            </li>
          ))}
        </ul>
        {orgs.data.some((o) => o.status === 'verified') && (
          <Button asChild className="w-full">
            <Link to="/app/rooms">
              <DoorOpen />
              {t('user.rooms.bookRoom')}
            </Link>
          </Button>
        )}
      </CardContent>
    </Card>
  )
}
