import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { LangToggle } from '@/components/LangToggle'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { type TeamRole, useAuth } from '@/lib/auth'
import { createStaff, resetStaffPassword } from '@/lib/staffAdmin'
import { supabase } from '@/lib/supabase'

const ROLES: TeamRole[] = ['admin', 'coordinator', 'receptionist', 'me']

type StaffRow = {
  id: string
  full_name: string
  email: string | null
  team_role: TeamRole
  must_change_password: boolean
}
type Credentials = { name: string; email: string; password: string }

// P11: staff and roles. Admins add staff and reset passwords; both give a temporary password shown once.
export default function AdminStaff() {
  const { t } = useTranslation()
  const { staff: me } = useAuth()
  const queryClient = useQueryClient()

  const [addOpen, setAddOpen] = useState(false)
  const [email, setEmail] = useState('')
  const [fullName, setFullName] = useState('')
  const [role, setRole] = useState<TeamRole>('receptionist')
  const [error, setError] = useState<string | null>(null)
  const [resetTarget, setResetTarget] = useState<StaffRow | null>(null)
  const [credentials, setCredentials] = useState<Credentials | null>(null)
  const [copied, setCopied] = useState(false)

  const list = useQuery({
    queryKey: ['staff'],
    queryFn: async (): Promise<StaffRow[]> => {
      const { data, error: listError } = await supabase
        .from('profiles')
        .select('id, full_name, email, team_role, must_change_password')
        .eq('is_team_member', true)
        .order('created_at')
      if (listError) throw listError
      return data as StaffRow[]
    },
  })

  const add = useMutation({
    mutationFn: async () => createStaff({ email: email.trim(), full_name: fullName.trim(), team_role: role }),
    onSuccess: (res) => {
      if (res.error !== undefined) return setError(`admin.staff.error.${res.error}`)
      setAddOpen(false)
      setCredentials({ name: fullName.trim(), email: res.data.email, password: res.data.temp_password })
      setEmail('')
      setFullName('')
      setRole('receptionist')
      void queryClient.invalidateQueries({ queryKey: ['staff'] })
    },
  })

  const reset = useMutation({
    mutationFn: async (row: StaffRow) => ({ row, res: await resetStaffPassword(row.id) }),
    onSuccess: ({ row, res }) => {
      setResetTarget(null)
      if (res.error !== undefined) return setError(`admin.staff.error.${res.error}`)
      setCredentials({ name: row.full_name, email: row.email ?? '', password: res.data.temp_password })
      void queryClient.invalidateQueries({ queryKey: ['staff'] })
    },
  })

  function openAdd() {
    setError(null)
    setAddOpen(true)
  }

  async function copyPassword() {
    if (!credentials) return
    await navigator.clipboard.writeText(credentials.password)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const canSubmit = email.trim() !== '' && fullName.trim() !== '' && !add.isPending

  return (
    <main className="mx-auto max-w-4xl space-y-6 p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <Button asChild variant="link" className="h-auto p-0">
            <Link to="/admin">{t('admin.staff.back')}</Link>
          </Button>
          <h1 className="text-2xl font-semibold">{t('admin.staff.title')}</h1>
        </div>
        <div className="flex items-center gap-2">
          <LangToggle />
          <Button onClick={openAdd}>{t('admin.staff.add')}</Button>
        </div>
      </div>

      {error && !addOpen && (
        <Alert variant="destructive">
          <AlertDescription>{t(error)}</AlertDescription>
        </Alert>
      )}

      <div className="rounded-xl border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{t('admin.staff.name')}</TableHead>
              <TableHead>{t('admin.login.email')}</TableHead>
              <TableHead>{t('admin.staff.role')}</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {list.isLoading && (
              <TableRow>
                <TableCell colSpan={4} className="text-muted-foreground">
                  {t('admin.mfa.loading')}
                </TableCell>
              </TableRow>
            )}
            {list.data?.map((row) => (
              <TableRow key={row.id}>
                <TableCell className="font-medium">{row.full_name}</TableCell>
                <TableCell dir="ltr" className="text-start">
                  {row.email}
                </TableCell>
                <TableCell>
                  {t(`admin.roles.${row.team_role}`)}
                  {row.must_change_password && (
                    <span className="ms-2 text-xs text-muted-foreground">({t('admin.staff.tempPassword')})</span>
                  )}
                </TableCell>
                <TableCell className="text-end">
                  {row.id !== me?.id && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setError(null)
                        setResetTarget(row)
                      }}
                    >
                      {t('admin.staff.reset')}
                    </Button>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      {/* Add staff */}
      <Dialog open={addOpen} onOpenChange={setAddOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('admin.staff.add')}</DialogTitle>
            <DialogDescription>{t('admin.staff.addHelp')}</DialogDescription>
          </DialogHeader>
          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault()
              setError(null)
              add.mutate()
            }}
          >
            {error && (
              <Alert variant="destructive">
                <AlertDescription>{t(error)}</AlertDescription>
              </Alert>
            )}
            <div className="space-y-2">
              <Label htmlFor="staff-name">{t('admin.staff.name')}</Label>
              <Input id="staff-name" value={fullName} onChange={(e) => setFullName(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="staff-email">{t('admin.login.email')}</Label>
              <Input
                id="staff-email"
                type="email"
                dir="ltr"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label>{t('admin.staff.role')}</Label>
              <Select value={role} onValueChange={(v) => setRole(v as TeamRole)}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ROLES.map((r) => (
                    <SelectItem key={r} value={r}>
                      {t(`admin.roles.${r}`)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <DialogFooter>
              <Button type="submit" disabled={!canSubmit}>
                {add.isPending ? t('admin.staff.creating') : t('admin.staff.create')}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Confirm reset */}
      <Dialog open={!!resetTarget} onOpenChange={(open) => !open && setResetTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('admin.staff.reset')}</DialogTitle>
            <DialogDescription>
              {t('admin.staff.resetConfirm', { name: resetTarget?.full_name })}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setResetTarget(null)}>
              {t('admin.staff.cancel')}
            </Button>
            <Button disabled={reset.isPending} onClick={() => resetTarget && reset.mutate(resetTarget)}>
              {reset.isPending ? t('admin.staff.creating') : t('admin.staff.reset')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Temporary password, shown once */}
      <Dialog open={!!credentials} onOpenChange={(open) => !open && setCredentials(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('admin.staff.credentialsTitle')}</DialogTitle>
            <DialogDescription>{t('admin.staff.credentialsHelp', { name: credentials?.name })}</DialogDescription>
          </DialogHeader>
          {credentials && (
            <div className="space-y-3">
              <div className="space-y-1">
                <p className="text-xs text-muted-foreground">{t('admin.login.email')}</p>
                <p dir="ltr" className="rounded-md bg-muted p-2 text-start font-mono text-sm">
                  {credentials.email}
                </p>
              </div>
              <div className="space-y-1">
                <p className="text-xs text-muted-foreground">{t('admin.staff.tempPasswordLabel')}</p>
                <p dir="ltr" className="rounded-md bg-muted p-2 text-start font-mono text-lg tracking-wider">
                  {credentials.password}
                </p>
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => void copyPassword()}>
              {copied ? t('admin.staff.copied') : t('admin.staff.copy')}
            </Button>
            <Button onClick={() => setCredentials(null)}>{t('admin.staff.done')}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </main>
  )
}
