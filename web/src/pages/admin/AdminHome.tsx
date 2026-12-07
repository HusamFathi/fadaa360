import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { LangToggle } from '@/components/LangToggle'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/lib/auth'

// Placeholder for the admin area behind the login.
export default function AdminHome() {
  const { t } = useTranslation()
  const { staff, signOut } = useAuth()
  return (
    <main className="mx-auto max-w-3xl space-y-4 p-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">{t('admin.dashboard.title')}</h1>
        <div className="flex items-center gap-2">
          <LangToggle />
          <Button variant="outline" size="sm" onClick={() => void signOut()}>
            {t('admin.signOut')}
          </Button>
        </div>
      </div>
      {staff && (
        <p className="text-muted-foreground">
          {staff.full_name} · {t(`admin.roles.${staff.team_role}`)}
        </p>
      )}
      {staff?.team_role === 'admin' && (
        <Button asChild variant="outline">
          <Link to="/admin/staff">{t('admin.staff.title')}</Link>
        </Button>
      )}
    </main>
  )
}
