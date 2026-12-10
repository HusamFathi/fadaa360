import {
  BarChart3,
  Building2,
  ClipboardCheck,
  DoorOpen,
  HandCoins,
  LayoutDashboard,
  type LucideIcon,
  QrCode,
  UserCog,
  Users,
} from 'lucide-react'
import type { TeamRole } from '@/lib/auth'

export type NavItem = {
  to: string
  labelKey: string
  icon: LucideIcon
  // Roles that see this item. Leave out for everyone.
  roles?: TeamRole[]
  // Highlight the item only on this exact address
  end?: boolean
}

// Only pages that exist. New pages are added here as we build them.
export const NAV_ITEMS: NavItem[] = [
  { to: '/admin', labelKey: 'admin.nav.overview', icon: LayoutDashboard, end: true },
  { to: '/admin/desk', labelKey: 'admin.nav.desk', icon: HandCoins },
  { to: '/admin/organizations', labelKey: 'admin.nav.organizations', icon: Building2, roles: ['admin'] },
  { to: '/admin/spaces', labelKey: 'admin.nav.spaces', icon: DoorOpen, roles: ['admin'] },
  { to: '/admin/door', labelKey: 'admin.nav.door', icon: QrCode, roles: ['admin'] },
  { to: '/admin/attendance', labelKey: 'admin.nav.attendance', icon: ClipboardCheck, roles: ['admin'] },
  { to: '/admin/users', labelKey: 'admin.nav.users', icon: Users, roles: ['admin'] },
  { to: '/admin/stats', labelKey: 'admin.nav.stats', icon: BarChart3, roles: ['admin'] },
  { to: '/admin/staff', labelKey: 'admin.nav.staff', icon: UserCog, roles: ['admin'] },
]
