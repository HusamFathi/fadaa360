import { createBrowserRouter, Navigate } from 'react-router'
import { AdminLayout, type RouteHandle } from '@/components/admin/AdminLayout'
import { RequireStaff } from '@/components/RequireStaff'
import { RequireUser } from '@/components/user/RequireUser'
import { UserLayout } from '@/components/user/UserLayout'
import Landing from '@/pages/Landing'
import Login from '@/pages/Login'
import Setup from '@/pages/Setup'
import Signup from '@/pages/Signup'
import UserHome from '@/pages/UserHome'
import UserOrgNew from '@/pages/UserOrgNew'
import UserOrgs from '@/pages/UserOrgs'
import UserProfile from '@/pages/UserProfile'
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
  { path: '/', Component: Landing },
  { path: '/signup', Component: Signup },
  { path: '/login', Component: Login },
  { path: '/account', element: <Navigate to="/app" replace /> },
  {
    // Step 2 of sign-up: name, phone, optional details, consent
    element: <RequireUser stage="setup" />,
    children: [{ path: '/setup', Component: Setup }],
  },
  {
    // The main screen of a normal user (plain page, no illustrated background)
    element: <RequireUser stage="app" />,
    children: [
      {
        Component: UserLayout,
        children: [
          { path: '/app', Component: UserHome },
          { path: '/app/profile', Component: UserProfile },
          { path: '/app/profile/org', Component: UserOrgs },
          { path: '/app/profile/org/new', Component: UserOrgNew },
        ],
      },
    ],
  },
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
