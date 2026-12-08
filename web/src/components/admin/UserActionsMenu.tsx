import { Ban, KeyRound, MoreHorizontal, Pencil, ShieldCheck, Trash2, UserCheck } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { availableActions, type UserAction, type UserRow } from '@/lib/users'

const ICONS = {
  edit: Pencil,
  reset: KeyRound,
  suspend: Ban,
  reactivate: UserCheck,
  staff: ShieldCheck,
  anonymize: Trash2,
} as const

// The admin actions on one user, as a "…" menu used in the table rows and in the detail panel
export function UserActionsMenu({ user, onAction }: { user: UserRow; onAction: (action: UserAction) => void }) {
  const { t } = useTranslation()
  const actions = availableActions(user)
  if (actions.length === 0) return null
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={t('admin.users.actions.menu', { name: user.full_name })}>
          <MoreHorizontal />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        {actions.map((action) => {
          const Icon = ICONS[action]
          const danger = action === 'anonymize' || action === 'suspend'
          return (
            <span key={action}>
              {action === 'anonymize' && <DropdownMenuSeparator />}
              <DropdownMenuItem variant={danger ? 'destructive' : 'default'} onSelect={() => onAction(action)}>
                <Icon />
                {t(`admin.users.actions.${action}`)}
              </DropdownMenuItem>
            </span>
          )
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
