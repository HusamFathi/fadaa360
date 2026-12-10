import { useQueryClient } from '@tanstack/react-query'
import { ChartPie, IdCard, Pencil } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import logo from '@/assets/tanmia360-logo.jpg'
import { AuthLayout } from '@/components/AuthLayout'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { ProfileSetupForm } from '@/components/user/ProfileSetupForm'
import { useUser } from '@/components/user/RequireUser'
import { useAuth } from '@/lib/auth'

// Step 2 of sign-up, right after the account exists: who the person is. Then on to the main screen.
export default function Setup() {
  const { t } = useTranslation()
  const { user, profile } = useUser()
  const { signOut } = useAuth()
  const qc = useQueryClient()
  const navigate = useNavigate()

  const why = [
    { icon: IdCard, text: t('user.setup.whyName') },
    { icon: ChartPie, text: t('user.setup.whyOptional') },
    { icon: Pencil, text: t('user.setup.whyEdit') },
  ]

  return (
    <AuthLayout wide>
      <Card className="gap-0 py-0 [--card-spacing:--spacing(5)] md:grid md:grid-cols-[5fr_7fr] md:[--card-spacing:--spacing(8)]">
        <div className="flex flex-col gap-4 py-(--card-spacing) md:justify-between md:bg-muted/50">
          <CardHeader className="gap-3">
            <img src={logo} alt="Tanmia 360" className="mb-1 size-14 rounded-xl shadow-sm md:size-16" />
            <Badge variant="secondary" className="w-fit">
              {t('user.setup.step')}
            </Badge>
            <CardTitle className="text-lg">{t('user.setup.title')}</CardTitle>
            <CardDescription>{t('user.setup.subtitle')}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <ul className="space-y-3 text-sm text-muted-foreground">
              {why.map(({ icon: Icon, text }) => (
                <li key={text} className="flex items-start gap-2.5">
                  <Icon className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
                  <span>{text}</span>
                </li>
              ))}
            </ul>
            <p className="text-xs text-muted-foreground">
              {t('user.setup.signedInAs')} <span dir="ltr">{user.email || user.phone}</span>{' '}
              <Button variant="link" size="sm" className="h-auto p-0 text-xs" onClick={() => void signOut()}>
                {t('admin.signOut')}
              </Button>
            </p>
          </CardContent>
        </div>

        <div className="px-(--card-spacing) pb-(--card-spacing) md:py-(--card-spacing)">
          <ProfileSetupForm
            user={user}
            existing={profile}
            needsConsent
            submitLabel={t('user.setup.submit')}
            onSaved={() =>
              void qc
                .invalidateQueries({ queryKey: ['my-profile', user.id] })
                .then(() => navigate('/app', { replace: true }))
            }
          />
        </div>
      </Card>
    </AuthLayout>
  )
}
