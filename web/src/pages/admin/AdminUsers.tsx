import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Download, Search } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useSearchParams } from 'react-router'
import { toast } from 'sonner'
import { type Credentials, TempPasswordDialog } from '@/components/admin/TempPasswordDialog'
import { UserActionsMenu } from '@/components/admin/UserActionsMenu'
import { UserEditDialog } from '@/components/admin/UserEditDialog'
import { UserSheet } from '@/components/admin/UserSheet'
import { UserStatusBadge } from '@/components/admin/UserStatusBadge'
import { Alert, AlertDescription } from '@/components/ui/alert'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from '@/components/ui/empty'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Pagination,
  PaginationContent,
  PaginationItem,
  PaginationNext,
  PaginationPrevious,
} from '@/components/ui/pagination'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { formatDate, formatNumber, initials } from '@/lib/format'
import { anonymizeUser, resetUserPassword, setUserActive } from '@/lib/staffAdmin'
import {
  exportUsersCsv,
  listUserCities,
  listUsers,
  makeStaff,
  PAGE_SIZE,
  type UserAction,
  type UserFilters,
  type UserRow,
  type UserTab,
} from '@/lib/users'

const TABS: UserTab[] = ['all', 'account', 'noAccount', 'suspended']
const ALL = 'all'
type StaffRole = 'admin' | 'receptionist' | 'me'
type Confirm = { action: Exclude<UserAction, 'edit'>; user: UserRow }

// Every ordinary user: attendees, subscribers, organization members, walk-ins.
// Team members are on the Staff page, which is a different list.
export default function AdminUsers() {
  const { t, i18n } = useTranslation()
  const lang = i18n.language
  const queryClient = useQueryClient()
  const [params] = useSearchParams()

  const initialTab = params.get('tab')
  const [tab, setTab] = useState<UserTab>(TABS.includes(initialTab as UserTab) ? (initialTab as UserTab) : 'all')
  const [searchText, setSearchText] = useState('')
  const [search, setSearch] = useState('')
  const [gender, setGender] = useState(ALL)
  const [city, setCity] = useState(ALL)
  const [page, setPage] = useState(0)

  const [selected, setSelected] = useState<UserRow | null>(null)
  const [editing, setEditing] = useState<UserRow | null>(null)
  const [confirm, setConfirm] = useState<Confirm | null>(null)
  const [staffRole, setStaffRole] = useState<StaffRole>('receptionist')
  const [credentials, setCredentials] = useState<Credentials | null>(null)
  const [error, setError] = useState<string | null>(null)

  const filters: UserFilters = { tab, search, gender: gender === ALL ? '' : gender, city: city === ALL ? '' : city }
  const list = useQuery({ queryKey: ['users', filters, page], queryFn: () => listUsers(filters, page) })
  const cities = useQuery({ queryKey: ['user_cities'], queryFn: listUserCities })

  const rows = list.data?.rows ?? []
  const total = list.data?.total ?? 0
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const hasFilter = search !== '' || gender !== ALL || city !== ALL

  const changed = () => {
    void queryClient.invalidateQueries({ queryKey: ['users'] })
    void queryClient.invalidateQueries({ queryKey: ['user_cities'] })
    void queryClient.invalidateQueries({ queryKey: ['user_detail'] })
    void queryClient.invalidateQueries({ queryKey: ['admin_overview'] })
    void queryClient.invalidateQueries({ queryKey: ['staff'] })
  }

  const run = useMutation({
    mutationFn: async ({ action, user }: Confirm) => {
      switch (action) {
        case 'reset': {
          const res = await resetUserPassword(user.id)
          if (res.error !== undefined) return { error: res.error }
          setCredentials({ name: user.full_name, email: user.email ?? '', password: res.data.temp_password })
          return {}
        }
        case 'suspend':
        case 'reactivate': {
          const res = await setUserActive(user.id, action === 'reactivate')
          return res.error !== undefined ? { error: res.error } : { toast: `admin.users.done.${action}` }
        }
        case 'anonymize': {
          const res = await anonymizeUser(user.id)
          return res.error !== undefined ? { error: res.error } : { toast: 'admin.users.done.anonymize' }
        }
        case 'staff':
          return (await makeStaff(user.id, staffRole))
            ? { toast: 'admin.users.done.staff' }
            : { error: 'update_failed' }
      }
    },
    onSuccess: (res, vars) => {
      setConfirm(null)
      if (res.error) return setError(`admin.users.error.${res.error}`)
      if (res.toast) toast.success(t(res.toast, { name: vars.user.full_name }))
      // The panel shows a person who may now be gone from this list or changed
      if (vars.action !== 'reset') setSelected(null)
      changed()
    },
    onError: () => {
      setConfirm(null)
      setError('admin.users.error.unknown')
    },
  })

  const exportCsv = useMutation({
    mutationFn: () => exportUsersCsv(filters),
    onSuccess: (blob) => {
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `users-${new Date().toISOString().slice(0, 10)}.csv`
      a.click()
      URL.revokeObjectURL(url)
    },
    onError: () => setError('admin.users.error.export'),
  })

  function onAction(user: UserRow, action: UserAction) {
    setError(null)
    if (action === 'edit') return setEditing(user)
    // Reactivating and password resets are safe; the rest ask first
    setConfirm({ action, user })
  }

  function resetPage<T>(setter: (v: T) => void) {
    return (v: T) => {
      setter(v)
      setPage(0)
    }
  }

  const confirmTitle = confirm && t(`admin.users.confirm.${confirm.action}.title`, { name: confirm.user.full_name })

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold">{t('admin.users.title')}</h1>
          <p className="text-sm text-muted-foreground">{t('admin.users.subtitle')}</p>
        </div>
        <Button variant="outline" disabled={exportCsv.isPending || total === 0} onClick={() => exportCsv.mutate()}>
          <Download />
          {t('admin.users.export')}
        </Button>
      </div>

      {(error || list.isError) && (
        <Alert variant="destructive">
          <AlertDescription>{t(error ?? 'admin.users.error.load')}</AlertDescription>
        </Alert>
      )}

      <Tabs
        value={tab}
        onValueChange={(v) => {
          setTab(v as UserTab)
          setPage(0)
        }}
      >
        <TabsList className="h-auto flex-wrap">
          {TABS.map((x) => (
            <TabsTrigger key={x} value={x}>
              {t(`admin.users.tabs.${x}`)}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      {/* Filters */}
      <form
        className="flex flex-wrap items-end gap-3"
        onSubmit={(e) => {
          e.preventDefault()
          setSearch(searchText.trim())
          setPage(0)
        }}
      >
        <div className="min-w-56 flex-1 space-y-1">
          <Label htmlFor="user-search">{t('admin.users.search')}</Label>
          <div className="relative">
            <Search className="pointer-events-none absolute inset-y-0 start-2.5 my-auto size-4 text-muted-foreground" />
            <Input
              id="user-search"
              className="ps-8"
              value={searchText}
              placeholder={t('admin.users.searchPlaceholder')}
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
        <div className="w-40 space-y-1">
          <Label>{t('admin.users.genderLabel')}</Label>
          <Select value={gender} onValueChange={resetPage(setGender)}>
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>{t('admin.users.any')}</SelectItem>
              <SelectItem value="male">{t('admin.users.gender.male')}</SelectItem>
              <SelectItem value="female">{t('admin.users.gender.female')}</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="w-44 space-y-1">
          <Label>{t('admin.users.city')}</Label>
          <Select value={city} onValueChange={resetPage(setCity)}>
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>{t('admin.users.any')}</SelectItem>
              {(cities.data ?? []).map((c) => (
                <SelectItem key={c} value={c}>
                  {c}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        {hasFilter && (
          <Button
            type="button"
            variant="ghost"
            onClick={() => {
              setSearchText('')
              setSearch('')
              setGender(ALL)
              setCity(ALL)
              setPage(0)
            }}
          >
            {t('admin.users.clear')}
          </Button>
        )}
      </form>

      {/* The list */}
      {list.isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 5 }, (_, i) => (
            <Skeleton key={i} className="h-12 w-full" />
          ))}
        </div>
      ) : rows.length === 0 && !list.isError ? (
        <Empty className="border border-dashed">
          <EmptyHeader>
            <EmptyTitle>{t(hasFilter ? 'admin.users.noMatch' : 'admin.users.emptyTitle')}</EmptyTitle>
            <EmptyDescription>{t(hasFilter ? 'admin.users.noMatchHelp' : 'admin.users.emptyHelp')}</EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <div className="rounded-xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t('admin.staff.name')}</TableHead>
                <TableHead>{t('admin.users.phone')}</TableHead>
                <TableHead>{t('admin.users.city')}</TableHead>
                <TableHead>{t('admin.users.orgs')}</TableHead>
                <TableHead>{t('admin.users.activity')}</TableHead>
                <TableHead>{t('admin.users.joinedShort')}</TableHead>
                <TableHead>{t('admin.users.statusLabel')}</TableHead>
                <TableHead className="w-12" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((u) => (
                <TableRow key={u.id} className="cursor-pointer" onClick={() => setSelected(u)}>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <Avatar className="size-8">
                        <AvatarFallback>{initials(u.full_name)}</AvatarFallback>
                      </Avatar>
                      <div className="min-w-0">
                        <button
                          type="button"
                          className="block truncate text-start font-medium hover:underline focus-visible:underline"
                          onClick={(e) => {
                            e.stopPropagation()
                            setSelected(u)
                          }}
                        >
                          {u.full_name}
                        </button>
                        {!u.auth_user_id && !u.anonymized_at && (
                          <span className="text-xs text-muted-foreground">{t('admin.users.noAccount')}</span>
                        )}
                      </div>
                    </div>
                  </TableCell>
                  <TableCell dir="ltr" className="text-start">
                    {u.phone ?? '—'}
                  </TableCell>
                  <TableCell>{u.city ?? '—'}</TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-1">
                      {u.org_members.length === 0 && '—'}
                      {u.org_members.slice(0, 2).map((m, i) => (
                        <Badge key={m.organizations?.id ?? i} variant="secondary">
                          {m.organizations?.name}
                        </Badge>
                      ))}
                      {u.org_members.length > 2 && <Badge variant="outline">+{u.org_members.length - 2}</Badge>}
                    </div>
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {t('admin.users.activityValue', {
                      regs: formatNumber(u.registrations[0]?.count ?? 0, lang),
                      books: formatNumber(u.bookings[0]?.count ?? 0, lang),
                    })}
                  </TableCell>
                  <TableCell className="whitespace-nowrap">{formatDate(u.created_at, lang)}</TableCell>
                  <TableCell>
                    <UserStatusBadge user={u} />
                  </TableCell>
                  <TableCell onClick={(e) => e.stopPropagation()}>
                    <UserActionsMenu user={u} onAction={(a) => onAction(u, a)} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {total > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
          <span>{t('admin.users.count', { count: total, formatted: formatNumber(total, lang) })}</span>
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

      <UserSheet user={selected} onClose={() => setSelected(null)} onAction={onAction} />
      {editing && <UserEditDialog key={editing.id} user={editing} onClose={() => setEditing(null)} />}
      <TempPasswordDialog credentials={credentials} onClose={() => setCredentials(null)} />

      {/* Confirm an action on one person */}
      <AlertDialog open={!!confirm} onOpenChange={(open) => !open && setConfirm(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{confirmTitle}</AlertDialogTitle>
            <AlertDialogDescription>
              {confirm && t(`admin.users.confirm.${confirm.action}.help`, { name: confirm.user.full_name })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          {confirm?.action === 'staff' && (
            <div className="space-y-2">
              <Label>{t('admin.staff.role')}</Label>
              <Select value={staffRole} onValueChange={(v) => setStaffRole(v as StaffRole)}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {(['admin', 'receptionist', 'me'] as const).map((r) => (
                    <SelectItem key={r} value={r}>
                      {t(`admin.roles.${r}`)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          <AlertDialogFooter>
            <AlertDialogCancel>{t('admin.staff.cancel')}</AlertDialogCancel>
            <AlertDialogAction
              variant={confirm?.action === 'anonymize' || confirm?.action === 'suspend' ? 'destructive' : 'default'}
              disabled={run.isPending}
              onClick={(e) => {
                e.preventDefault()
                if (confirm) run.mutate(confirm)
              }}
            >
              {run.isPending ? t('admin.staff.creating') : confirm && t(`admin.users.confirm.${confirm.action}.button`)}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  )
}
