import type { LucideIcon } from 'lucide-react'
import { Link } from 'react-router'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'

type Props = {
  label: string
  value?: string
  hint?: string
  icon: LucideIcon
  // Where the card leads, only for pages that exist
  to?: string
  loading?: boolean
}

// One number on the Overview page, with a short line under it
export function KpiCard({ label, value, hint, icon: Icon, to, loading }: Props) {
  const body = (
    <Card className={to ? 'transition-colors hover:bg-muted/50' : undefined}>
      <CardContent className="space-y-1">
        <div className="flex items-center justify-between gap-2 text-sm text-muted-foreground">
          <span>{label}</span>
          <Icon className="size-4" aria-hidden />
        </div>
        {loading ? (
          <Skeleton className="h-8 w-20" />
        ) : (
          <p className="text-2xl font-bold tabular-nums">{value}</p>
        )}
        {loading ? <Skeleton className="h-4 w-28" /> : <p className="text-sm text-muted-foreground">{hint ?? ' '}</p>}
      </CardContent>
    </Card>
  )
  return to ? (
    <Link to={to} className="block rounded-xl focus-visible:outline-2 focus-visible:outline-ring">
      {body}
    </Link>
  ) : (
    body
  )
}
