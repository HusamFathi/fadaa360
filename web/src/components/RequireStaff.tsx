import { Navigate, Outlet } from 'react-router'
import { type TeamRole, useAuth } from '@/lib/auth'

type Props = {
  // The 2-step page itself: an admin who has not done the second step may be here
  allowFirstStepOnly?: boolean
  // The change-password page itself: a person with a temporary password may be here
  allowMustChange?: boolean
  // Limit the area to some roles
  roles?: TeamRole[]
}

// Gate for everything behind the login.
// - not signed in, or signed in but not staff -> login
// - admin without the second step done -> /admin/mfa
// - temporary password still in use -> /admin/change-password
// - wrong role for this area -> /admin
export function RequireStaff({ allowFirstStepOnly = false, allowMustChange = false, roles }: Props) {
  const { loading, session, staff, aal } = useAuth()

  if (loading) return <div className="grid min-h-screen place-items-center text-muted-foreground">…</div>
  if (!session || !staff) return <Navigate to="/admin/login" replace />
  if (!allowFirstStepOnly && staff.team_role === 'admin' && aal !== 'aal2') {
    return <Navigate to="/admin/mfa" replace />
  }
  if (!allowMustChange && staff.must_change_password) {
    return <Navigate to="/admin/change-password" replace />
  }
  if (roles && !roles.includes(staff.team_role)) return <Navigate to="/admin" replace />
  return <Outlet />
}
