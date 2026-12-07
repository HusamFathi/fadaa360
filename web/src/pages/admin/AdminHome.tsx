import { useTranslation } from 'react-i18next'
import { useAuth } from '@/lib/auth'

// Placeholder: this becomes the "Today" page in a later step.
export default function AdminHome() {
  const { t } = useTranslation()
  const { staff } = useAuth()
  return (
    <div className="space-y-2">
      <h1 className="text-2xl font-bold">{t('admin.nav.today')}</h1>
      {staff && (
        <p className="text-muted-foreground">
          {t('admin.home.welcome', { name: staff.full_name })}
        </p>
      )}
    </div>
  )
}
