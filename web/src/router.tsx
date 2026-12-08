import { createBrowserRouter, Navigate } from 'react-router'
import { AdminLayout, type RouteHandle } from '@/components/admin/AdminLayout'
import { RequireStaff } from '@/components/RequireStaff'
import AdminHome from '@/pages/admin/AdminHome'
import AdminLogin from '@/pages/admin/AdminLogin'
import AdminMfa from '@/pages/admin/AdminMfa'
import AdminSpaces from '@/pages/admin/AdminSpaces'
import AdminStaff from '@/pages/admin/AdminStaff'
import AdminUsers from '@/pages/admin/AdminUsers'
import ChangePassword from '@/pages/admin/ChangePassword'
import ForgotPassword from '@/pages/admin/ForgotPassword'
import ResetPassword from '@/pages/admin/ResetPassword'

const homeHandle: RouteHandle = { crumbs: [{ key: 'admin.nav.overview' }] }
const spacesHandle: RouteHandle = {
  crumbs: [{ key: 'admin.nav.overview', to: '/admin' }, { key: 'admin.nav.spaces' }],
}
const usersHandle: RouteHandle = {
  crumbs: [{ key: 'admin.nav.overview', to: '/admin' }, { key: 'admin.nav.users' }],
}
const staffHandle: RouteHandle = {
  crumbs: [{ key: 'admin.nav.overview', to: '/admin' }, { key: 'admin.nav.staff' }],
}

export const router = createBrowserRouter([
  { path: '/', element: <Navigate to="/admin/login" replace /> },
  { path: '/admin/login', Component: AdminLogin },
  { path: '/admin/forgot-password', Component: ForgotPassword },
  { path: '/admin/reset-password', Component: ResetPassword },
  {
    // Signed-in staff who still owe the second step
    element: <RequireStaff allowFirstStepOnly />,
    children: [{ path: '/admin/mfa', Component: AdminMfa }],
  },
  {
    // Signed in with a temporary password: must set a new one before anything else
    element: <RequireStaff allowMustChange />,
    children: [{ path: '/admin/change-password', Component: ChangePassword }],
  },
  {
    // Everything inside the admin frame
    element: <RequireStaff />,
    children: [
      {
        Component: AdminLayout,
        children: [
          { path: '/admin', Component: AdminHome, handle: homeHandle },
          {
            element: <RequireStaff roles={['admin']} />,
            children: [
              { path: '/admin/spaces', Component: AdminSpaces, handle: spacesHandle },
              { path: '/admin/users', Component: AdminUsers, handle: usersHandle },
              { path: '/admin/staff', Component: AdminStaff, handle: staffHandle },
            ],
          },
        ],
      },
    ],
  },
])
