import { Navigate, Outlet } from 'react-router'
import { useAuth } from '@/lib/auth'

// Gate for everything behind the login.
// - not signed in, or signed in but not staff -> login
// - admin without the second step done -> /admin/mfa (unless this is the mfa page itself)
export function RequireStaff({ allowFirstStepOnly = false }: { allowFirstStepOnly?: boolean }) {
  const { loading, session, staff, aal } = useAuth()

  if (loading) return <div className="grid min-h-screen place-items-center text-muted-foreground">…</div>
  if (!session || !staff) return <Navigate to="/admin/login" replace />
  if (!allowFirstStepOnly && staff.team_role === 'admin' && aal !== 'aal2') {
    return <Navigate to="/admin/mfa" replace />
  }
  return <Outlet />
}
