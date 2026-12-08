import { type ReactNode, useState } from 'react'
import { useTranslation } from 'react-i18next'
import logo from '@/assets/tanmia360-logo.jpg'
import { type AuthMode, MethodTabs, type Sent } from '@/components/auth/AuthMethods'
import { GoogleButton } from '@/components/GoogleButton'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Separator } from '@/components/ui/separator'

// The card on the sign-in and sign-up pages. One column on a phone; from tablet width up it is two
// columns (who we are + Google on one side, the form on the other), so it fits the screen without scrolling.
export function AuthCard({
  mode,
  title,
  subtitle,
  footer,
}: {
  mode: AuthMode
  title: string
  subtitle: string
  footer: ReactNode
}) {
  const { t } = useTranslation()
  const [error, setError] = useState<string | null>(null)
  const [sent, setSent] = useState<Sent | null>(null)

  return (
    <Card className="gap-0 py-0 [--card-spacing:--spacing(5)] md:grid md:grid-cols-2 md:[--card-spacing:--spacing(8)]">
      <div className="flex flex-col gap-4 py-(--card-spacing) md:justify-between md:bg-muted/50">
        <CardHeader className="gap-3">
          <img src={logo} alt="Tanmia 360" className="mb-1 size-14 rounded-xl shadow-sm md:size-16" />
          <CardTitle className="text-lg">{title}</CardTitle>
          <CardDescription>{subtitle}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <GoogleButton onError={setError} />
          <div className="hidden text-center text-sm text-muted-foreground md:block">{footer}</div>
        </CardContent>
      </div>

      <div className="space-y-4 px-(--card-spacing) pb-(--card-spacing) md:py-(--card-spacing)">
        <div className="flex items-center gap-3 text-xs text-muted-foreground md:hidden">
          <Separator className="flex-1" />
          {t('auth.or')}
          <Separator className="flex-1" />
        </div>
        {error && (
          <Alert variant="destructive">
            <AlertDescription>{t(error)}</AlertDescription>
          </Alert>
        )}
        {sent ? (
          <Alert>
            <AlertDescription>{t(sent.key, { email: sent.email })}</AlertDescription>
          </Alert>
        ) : (
          <MethodTabs mode={mode} onError={setError} onSent={setSent} />
        )}
        <div className="text-center text-sm text-muted-foreground md:hidden">{footer}</div>
      </div>
    </Card>
  )
}
