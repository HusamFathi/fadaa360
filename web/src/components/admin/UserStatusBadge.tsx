import { Ban, CircleCheck, Eraser } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Badge } from '@/components/ui/badge'
import type { UserRow } from '@/lib/users'

// Always an icon and a word, never color alone
export function UserStatusBadge({ user }: { user: UserRow }) {
  const { t } = useTranslation()
  if (user.anonymized_at) {
    return (
      <Badge variant="secondary">
        <Eraser />
        {t('admin.users.status.anonymized')}
      </Badge>
    )
  }
  if (!user.is_active) {
    return (
      <Badge variant="destructive">
        <Ban />
        {t('admin.users.status.suspended')}
      </Badge>
    )
  }
  return (
    <Badge variant="outline">
      <CircleCheck />
      {t('admin.users.status.active')}
    </Badge>
  )
}
