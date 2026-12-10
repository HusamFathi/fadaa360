import { useQuery } from '@tanstack/react-query'
import { Building2, Search } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSearchParams } from 'react-router'
import { OrgReviewDialog } from '@/components/admin/OrgReviewDialog'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationNext,
  PaginationPrevious,
} from '@/components/ui/pagination'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { type AdminOrg, countAdminOrgs, listAdminOrgs, ORG_TABS, PAGE_SIZE } from '@/lib/adminOrgs'
import { formatDate, formatNumber } from '@/lib/format'
import type { OrgStatus } from '@/lib/orgs'

// Organizations that asked to book rooms. The 360 team accepts or rejects them here.
export default function AdminOrganizations() {
  const { t, i18n } = useTranslation()
  const lang = i18n.language
  const [params] = useSearchParams()

  const initialTab = params.get('tab')
  const [tab, setTab] = useState<OrgStatus>(
    ORG_TABS.includes(initialTab as OrgStatus) ? (initialTab as OrgStatus) : 'pending',
  )
  const [searchText, setSearchText] = useState('')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(0)
  const [selectedId, setSelectedId] = useState<string | null>(null)

  const list = useQuery({
    queryKey: ['admin-orgs', tab, search, page],
    queryFn: () => listAdminOrgs(tab, search, page),
  })
  const counts = useQuery({ queryKey: ['admin-org-counts'], queryFn: countAdminOrgs })

  const rows = list.data?.rows ?? []
  const total = list.data?.total ?? 0
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  // The panel always shows the latest data of the row, so a decision updates it by itself
  const selected: AdminOrg | null = rows.find((o) => o.id === selectedId) ?? null

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">{t('admin.orgs.title')}</h1>
        <p className="text-sm text-muted-foreground">{t('admin.orgs.subtitle')}</p>
      </div>

      {(list.isError || counts.isError) && (
        <Alert variant="destructive">
          <AlertDescription>{t('admin.orgs.error.load')}</AlertDescription>
        </Alert>
      )}

      <Tabs
        value={tab}
        onValueChange={(v) => {
          setTab(v as OrgStatus)
          setPage(0)
        }}
      >
        <TabsList className="h-auto flex-wrap">
          {ORG_TABS.map((x) => (
            <TabsTrigger key={x} value={x}>
              {t(`admin.orgs.tabs.${x}`)}
              {counts.data && (
                <Badge
                  variant={x === 'pending' && counts.data.pending > 0 ? 'default' : 'secondary'}
                  className="ms-1.5 tabular-nums"
                >
                  {formatNumber(counts.data[x], lang)}
                </Badge>
              )}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      <form
        className="flex flex-wrap items-end gap-3"
        onSubmit={(e) => {
          e.preventDefault()
          setSearch(searchText.trim())
          setPage(0)
        }}
      >
        <div className="min-w-56 flex-1 space-y-1 sm:max-w-sm">
          <Label htmlFor="org-search">{t('admin.orgs.search')}</Label>
          <div className="relative">
            <Search className="pointer-events-none absolute inset-y-0 start-2.5 my-auto size-4 text-muted-foreground" />
            <Input
              id="org-search"
              className="ps-8"
              value={searchText}
              placeholder={t('admin.orgs.searchPlaceholder')}
              onChange={(e) => setSearchText(e.target.value)}
              onBlur={() => {
                if (searchText.trim() !== search) {
                  setSearch(searchText.trim())
                  setPage(0)
                }
              }}
            />
          </div>
        </div>
        {search && (
          <Button
            type="button"
            variant="ghost"
            onClick={() => {
              setSearchText('')
              setSearch('')
              setPage(0)
            }}
          >
            {t('admin.users.clear')}
          </Button>
        )}
      </form>

      {list.isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-12 w-full" />
          ))}
        </div>
      ) : rows.length === 0 && !list.isError ? (
        <Empty className="border border-dashed">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <Building2 />
            </EmptyMedia>
            <EmptyTitle>{t(search ? 'admin.orgs.noMatch' : `admin.orgs.empty.${tab}`)}</EmptyTitle>
            <EmptyDescription>{t(search ? 'admin.orgs.noMatchHelp' : `admin.orgs.emptyHelp.${tab}`)}</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <div className="rounded-xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t('admin.orgs.name')}</TableHead>
                <TableHead className="hidden md:table-cell">{t('admin.orgs.type')}</TableHead>
                <TableHead className="hidden lg:table-cell">{t('admin.orgs.industry')}</TableHead>
                <TableHead>{t('admin.orgs.submittedBy')}</TableHead>
                <TableHead className="hidden sm:table-cell">{t('admin.orgs.members')}</TableHead>
                <TableHead className="whitespace-nowrap">{t('admin.orgs.submitted')}</TableHead>
                <TableHead className="w-24" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((o) => (
                <TableRow key={o.id} className="cursor-pointer" onClick={() => setSelectedId(o.id)}>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <Avatar className="size-8 rounded-lg">
                        <AvatarFallback className="rounded-lg">
                          <Building2 className="size-4" aria-hidden />
                        </AvatarFallback>
                      </Avatar>
                      <button
                        type="button"
                        className="block max-w-48 truncate text-start font-medium hover:underline focus-visible:underline"
                        onClick={(e) => {
                          e.stopPropagation()
                          setSelectedId(o.id)
                        }}
                      >
                        {o.name}
                      </button>
                    </div>
                  </TableCell>
                  <TableCell className="hidden md:table-cell">
                    {o.org_type ? t(`user.org.types.${o.org_type}`) : '—'}
                  </TableCell>
                  <TableCell className="hidden lg:table-cell">
                    {o.industry ? t(`user.org.industries.${o.industry}`, { defaultValue: o.industry }) : '—'}
                  </TableCell>
                  <TableCell>{o.creator?.full_name ?? '—'}</TableCell>
                  <TableCell className="hidden tabular-nums sm:table-cell">
                    {formatNumber(o.org_members.length, lang)}
                  </TableCell>
                  <TableCell className="whitespace-nowrap">{formatDate(o.created_at, lang)}</TableCell>
                  <TableCell onClick={(e) => e.stopPropagation()}>
                    <Button
                      size="sm"
                      variant={o.status === 'pending' ? 'default' : 'outline'}
                      onClick={() => setSelectedId(o.id)}
                    >
                      {t(o.status === 'pending' ? 'admin.orgs.review' : 'admin.orgs.view')}
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {total > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
          <span>{t('admin.orgs.count', { count: total, formatted: formatNumber(total, lang) })}</span>
          <Pagination className="mx-0 w-auto">
            <PaginationContent>
              <PaginationItem>
                <PaginationPrevious
                  href="#"
                  text={t('admin.users.prev')}
                  aria-disabled={page === 0}
                  className={page === 0 ? 'pointer-events-none opacity-50' : undefined}
                  onClick={(e) => {
                    e.preventDefault()
                    setPage((p) => Math.max(0, p - 1))
                  }}
                />
              </PaginationItem>
              <PaginationItem>
                <span className="px-2 tabular-nums">
                  {t('admin.users.pageOf', { page: formatNumber(page + 1, lang), pages: formatNumber(pages, lang) })}
                </span>
              </PaginationItem>
              <PaginationItem>
                <PaginationNext
                  href="#"
                  text={t('admin.users.next')}
                  aria-disabled={page + 1 >= pages}
                  className={page + 1 >= pages ? 'pointer-events-none opacity-50' : undefined}
                  onClick={(e) => {
                    e.preventDefault()
                    setPage((p) => Math.min(pages - 1, p + 1))
                  }}
                />
              </PaginationItem>
            </PaginationContent>
          </Pagination>
        </div>
      )}

      <OrgReviewDialog org={selected} onClose={() => setSelectedId(null)} />
    </div>
  )
}
