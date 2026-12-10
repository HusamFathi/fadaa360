import { useMutation, useQuery } from '@tanstack/react-query'
import { Download, Search } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Alert, AlertDescription } from '@/components/ui/alert'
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
import {
  ATTENDANCE_PAGE_SIZE,
  type AttendanceFilters,
  type AttendancePeriod,
  countBySpace,
  exportAttendanceCsv,
  listAttendance,
  listSessionOptions,
  listSpaceOptions,
  PERIODS,
} from '@/lib/attendance'
import { formatDate, formatDateTime, formatNumber, initials } from '@/lib/format'
import { floorKey } from '@/lib/spaces'

const ALL = 'all'

// Everyone who checked in, with the space they came to and the session they attended.
// Filter by space, session, period or name; the strip on top shows how many came to each space.
export default function AdminAttendance() {
  const { t, i18n } = useTranslation()
  const lang = i18n.language

  const [searchText, setSearchText] = useState('')
  const [search, setSearch] = useState('')
  const [period, setPeriod] = useState<AttendancePeriod>('all')
  const [spaceId, setSpaceId] = useState(ALL)
  const [sessionId, setSessionId] = useState(ALL)
  const [page, setPage] = useState(0)
  const [exportFailed, setExportFailed] = useState(false)

  const filters: AttendanceFilters = {
    search,
    period,
    spaceId: spaceId === ALL ? '' : spaceId,
    sessionId: sessionId === ALL ? '' : sessionId,
  }

  const list = useQuery({ queryKey: ['attendance', filters, page], queryFn: () => listAttendance(filters, page) })
  const bySpace = useQuery({ queryKey: ['attendance_by_space', period], queryFn: () => countBySpace(period) })
  const spaces = useQuery({ queryKey: ['attendance_spaces'], queryFn: listSpaceOptions })
  const sessions = useQuery({
    queryKey: ['attendance_sessions', filters.spaceId],
    queryFn: () => listSessionOptions(filters.spaceId),
  })

  const rows = list.data?.rows ?? []
  const total = list.data?.total ?? 0
  const pages = Math.max(1, Math.ceil(total / ATTENDANCE_PAGE_SIZE))
  const hasFilter = search !== '' || period !== 'all' || spaceId !== ALL || sessionId !== ALL

  const exportCsv = useMutation({
    mutationFn: () => exportAttendanceCsv(filters),
    onSuccess: (blob) => {
      setExportFailed(false)
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `attendance-${new Date().toISOString().slice(0, 10)}.csv`
      a.click()
      URL.revokeObjectURL(url)
    },
    onError: () => setExportFailed(true),
  })

  function chooseSpace(id: string) {
    setSpaceId(id)
    // A session belongs to one space: start again from "all sessions"
    setSessionId(ALL)
    setPage(0)
  }
  function resetPage<T>(setter: (v: T) => void) {
    return (v: T) => {
      setter(v)
      setPage(0)
    }
  }

  const everyone = (bySpace.data ?? []).reduce((sum, s) => sum + s.count, 0)

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold">{t('admin.attendance.title')}</h1>
          <p className="text-sm text-muted-foreground">{t('admin.attendance.subtitle')}</p>
        </div>
        <Button variant="outline" disabled={exportCsv.isPending || total === 0} onClick={() => exportCsv.mutate()}>
          <Download />
          {t('admin.attendance.export')}
        </Button>
      </div>

      {(list.isError || exportFailed) && (
        <Alert variant="destructive">
          <AlertDescription>
            {t(exportFailed ? 'admin.attendance.exportError' : 'admin.attendance.loadError')}
          </AlertDescription>
        </Alert>
      )}

      {/* How many came to each space: click one to see only that space */}
      <div className="flex flex-wrap gap-2" role="group" aria-label={t('admin.attendance.bySpace')}>
        <Button
          size="sm"
          variant={spaceId === ALL ? 'default' : 'outline'}
          aria-pressed={spaceId === ALL}
          onClick={() => chooseSpace(ALL)}
        >
          {t('admin.attendance.allSpaces')} · {formatNumber(everyone, lang)}
        </Button>
        {(bySpace.data ?? []).map((s) => (
          <Button
            key={s.spaceId ?? 'none'}
            size="sm"
            variant={spaceId === s.spaceId ? 'default' : 'outline'}
            aria-pressed={spaceId === s.spaceId}
            disabled={!s.spaceId}
            onClick={() => s.spaceId && chooseSpace(s.spaceId)}
          >
            {s.name ?? t('admin.attendance.noRoom')} · {formatNumber(s.count, lang)}
          </Button>
        ))}
      </div>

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
          <Label htmlFor="attendance-search">{t('admin.attendance.search')}</Label>
          <div className="relative">
            <Search className="pointer-events-none absolute inset-y-0 start-2.5 my-auto size-4 text-muted-foreground" />
            <Input
              id="attendance-search"
              className="ps-8"
              value={searchText}
              placeholder={t('admin.attendance.searchPlaceholder')}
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
        <div className="w-44 space-y-1">
          <Label>{t('admin.attendance.period')}</Label>
          <Select value={period} onValueChange={resetPage((v: string) => setPeriod(v as AttendancePeriod))}>
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {PERIODS.map((p) => (
                <SelectItem key={p} value={p}>
                  {t(`admin.attendance.periods.${p}`)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="w-52 space-y-1">
          <Label>{t('admin.attendance.space')}</Label>
          <Select value={spaceId} onValueChange={chooseSpace}>
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>{t('admin.attendance.allSpaces')}</SelectItem>
              {(spaces.data ?? []).map((s) => (
                <SelectItem key={s.id} value={s.id}>
                  {s.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="w-60 space-y-1">
          <Label>{t('admin.attendance.session')}</Label>
          <Select value={sessionId} onValueChange={resetPage(setSessionId)}>
            <SelectTrigger className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>{t('admin.attendance.allSessions')}</SelectItem>
              {(sessions.data ?? []).map((s) => (
                <SelectItem key={s.id} value={s.id}>
                  {s.title || s.programs?.name || t('admin.door.session')} · {formatDate(s.starts_at, lang)}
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
              setPeriod('all')
              setSpaceId(ALL)
              setSessionId(ALL)
              setPage(0)
            }}
          >
            {t('admin.attendance.clear')}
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
            <EmptyTitle>{t(hasFilter ? 'admin.attendance.noMatch' : 'admin.attendance.emptyTitle')}</EmptyTitle>
            <EmptyDescription>
              {t(hasFilter ? 'admin.attendance.noMatchHelp' : 'admin.attendance.emptyHelp')}
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <div className="rounded-xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>{t('admin.attendance.person')}</TableHead>
                <TableHead>{t('admin.attendance.space')}</TableHead>
                <TableHead>{t('admin.attendance.session')}</TableHead>
                <TableHead>{t('admin.attendance.checkedIn')}</TableHead>
                <TableHead>{t('admin.attendance.method')}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((r) => {
                const person = r.registrations.profiles
                const session = r.registrations.sessions
                const floor = session.spaces?.floor != null ? floorKey(session.spaces.floor) : null
                const sessionName = session.title || session.programs?.name || t('admin.door.session')
                return (
                  <TableRow key={r.id}>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <Avatar className="size-8">
                          <AvatarFallback>{initials(person.full_name)}</AvatarFallback>
                        </Avatar>
                        <div className="min-w-0">
                          <p className="truncate font-medium">{person.full_name}</p>
                          <p dir="ltr" className="truncate text-start text-xs text-muted-foreground">
                            {person.phone ?? person.email ?? '—'}
                          </p>
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      {session.spaces ? (
                        <>
                          <p className="font-medium">{session.spaces.name}</p>
                          {floor && <p className="text-xs text-muted-foreground">{t(floor.key, { n: floor.n })}</p>}
                        </>
                      ) : (
                        <span className="text-muted-foreground">{t('admin.attendance.noRoom')}</span>
                      )}
                    </TableCell>
                    <TableCell>
                      <p className="font-medium">{sessionName}</p>
                      <p className="text-xs text-muted-foreground">
                        {session.title && session.programs?.name ? `${session.programs.name} · ` : ''}
                        {formatDateTime(session.starts_at, lang)}
                      </p>
                    </TableCell>
                    <TableCell className="whitespace-nowrap">{formatDateTime(r.checked_in_at, lang)}</TableCell>
                    <TableCell>
                      <Badge variant={r.method === 'self_scan' ? 'secondary' : 'outline'}>
                        {t(`admin.attendance.methods.${r.method}`)}
                      </Badge>
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        </div>
      )}

      {total > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
          <span>{t('admin.attendance.count', { count: total, formatted: formatNumber(total, lang) })}</span>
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
    </div>
  )
}
