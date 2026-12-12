import { createBrowserRouter, Navigate } from 'react-router'
import { AppShell } from '@/components/layout/app-shell'
import { PublicOnly, RequireAuth, RequireRole } from '@/features/auth/guards'
import { RouteError } from './route-error'

/**
 * Pages are lazy-loaded: each role only downloads the screens it opens.
 * Access rules here mirror the API permission matrix (contract §6).
 */
export const router = createBrowserRouter([
  {
    errorElement: <RouteError />,
    children: [
      {
        element: <PublicOnly />,
        children: [
          { path: '/login', lazy: async () => ({ Component: (await import('@/features/auth/pages/login-page')).LoginPage }) },
          { path: '/register', lazy: async () => ({ Component: (await import('@/features/auth/pages/register-page')).RegisterPage }) },
        ],
      },
      {
        element: <RequireAuth />,
        children: [
          {
            element: <AppShell />,
            children: [
              { index: true, element: <Navigate to="/dashboard" replace /> },
              {
                path: '/dashboard',
                lazy: async () => ({ Component: (await import('@/features/dashboard/dashboard-page')).DashboardPage }),
              },
              {
                path: '/applications',
                lazy: async () => ({ Component: (await import('@/features/applications/pages/applications-page')).ApplicationsPage }),
              },
              {
                path: '/applications/new',
                element: <RequireRole roles={['CUSTOMER']} />,
                children: [
                  {
                    index: true,
                    lazy: async () => ({
                      Component: (await import('@/features/applications/pages/new-application-page')).NewApplicationPage,
                    }),
                  },
                ],
              },
              {
                path: '/applications/:id',
                lazy: async () => ({
                  Component: (await import('@/features/applications/pages/application-detail-page')).ApplicationDetailPage,
                }),
              },
              {
                path: '/users',
                element: <RequireRole roles={['ADMIN']} />,
                children: [
                  { index: true, lazy: async () => ({ Component: (await import('@/features/users/users-page')).UsersPage }) },
                ],
              },
              { path: '*', lazy: async () => ({ Component: (await import('./not-found')).NotFoundPage }) },
            ],
          },
        ],
      },
    ],
  },
])
