import { Fragment } from 'react'
import { useTranslation } from 'react-i18next'
import { Link, Outlet, useMatches } from 'react-router'
import { AppSidebar } from '@/components/admin/AppSidebar'
import { UserMenu } from '@/components/admin/UserMenu'
import { ViewAsAttendeeButton } from '@/components/admin/ViewAsAttendeeButton'
import { LangToggle } from '@/components/LangToggle'
import { ThemeToggle } from '@/components/ThemeToggle'
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/ui/breadcrumb'
import { Separator } from '@/components/ui/separator'
import { SidebarInset, SidebarProvider, SidebarTrigger } from '@/components/ui/sidebar'

export type Crumb = { key: string; to?: string }
// Routes describe their breadcrumb in route.handle
export type RouteHandle = { crumbs?: Crumb[] }

// The frame around every admin page: sidebar, header with breadcrumb, and the page itself
export function AdminLayout() {
  const { t } = useTranslation()
  const matches = useMatches()
  const crumbs =
    [...matches]
      .reverse()
      .map((m) => (m.handle as RouteHandle | undefined)?.crumbs)
      .find(Boolean) ?? []

  return (
    <SidebarProvider>
      <AppSidebar />
      <SidebarInset>
        <header className="flex h-14 shrink-0 items-center gap-2 border-b px-4">
          <SidebarTrigger className="-ms-1 rtl:rotate-180" />
          <Separator
            orientation="vertical"
            className="me-2 data-[orientation=vertical]:h-4 data-[orientation=vertical]:self-center"
          />
          <Breadcrumb className="min-w-0 flex-1">
            <BreadcrumbList>
              {crumbs.map((crumb, index) => {
                const last = index === crumbs.length - 1
                return (
                  <Fragment key={crumb.key}>
                    <BreadcrumbItem>
                      {last || !crumb.to ? (
                        <BreadcrumbPage>{t(crumb.key)}</BreadcrumbPage>
                      ) : (
                        <BreadcrumbLink asChild>
                          <Link to={crumb.to}>{t(crumb.key)}</Link>
                        </BreadcrumbLink>
                      )}
                    </BreadcrumbItem>
                    {!last && <BreadcrumbSeparator className="rtl:rotate-180" />}
                  </Fragment>
                )
              })}
            </BreadcrumbList>
          </Breadcrumb>
          <ViewAsAttendeeButton />
          <ThemeToggle />
          <LangToggle />
          <UserMenu />
        </header>
        <div className="flex-1 p-4 md:p-6">
          <Outlet />
        </div>
      </SidebarInset>
    </SidebarProvider>
  )
}
