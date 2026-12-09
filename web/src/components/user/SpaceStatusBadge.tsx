import { CircleCheck, CircleX, Clock3, Hourglass } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Badge } from '@/components/ui/badge'
import type { SpaceStatus } from '@/lib/browseSpaces'
import { cn } from '@/lib/utils'

const LOOK: Record<SpaceStatus, { icon: typeof CircleCheck; className: string }> = {
  bookable: { icon: CircleCheck, className: 'border-transparent bg-success text-success-foreground' },
  soon: { icon: Hourglass, className: 'border-transparent bg-info text-info-foreground' },
  full: { icon: CircleX, className: 'border-transparent bg-destructive text-white' },
  unavailable: { icon: Clock3, className: 'border-border bg-background text-muted-foreground' },
}

// Says in words, with an icon, whether this space can be booked
export function SpaceStatusBadge({ status, className }: { status: SpaceStatus; className?: string }) {
  const { t } = useTranslation()
  const { icon: Icon, className: look } = LOOK[status]
  return (
    <Badge className={cn(look, className)}>
      <Icon />
      {t(`user.spaces.status.${status}`)}
    </Badge>
  )
}
