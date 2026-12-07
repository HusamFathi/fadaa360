import { createBrowserRouter, Navigate } from 'react-router'
import { RequireStaff } from '@/components/RequireStaff'
import AdminHome from '@/pages/admin/AdminHome'
import AdminLogin from '@/pages/admin/AdminLogin'
import AdminMfa from '@/pages/admin/AdminMfa'

export const router = createBrowserRouter([
  { path: '/', element: <Navigate to="/admin/login" replace /> },
  { path: '/admin/login', Component: AdminLogin },
  {
    // Signed-in staff who still owe the second step
    element: <RequireStaff allowFirstStepOnly />,
    children: [{ path: '/admin/mfa', Component: AdminMfa }],
  },
  {
    element: <RequireStaff />,
    children: [{ path: '/admin', Component: AdminHome }],
  },
])
