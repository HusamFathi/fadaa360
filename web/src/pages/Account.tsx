import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Navigate } from 'react-router'
import { ProfileForm } from '@/components/account/ProfileForm'
import { TotpCard } from '@/components/account/TotpCard'
import { AuthLayout } from '@/components/AuthLayout'
import { MfaChallenge } from '@/components/MfaChallenge'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { useAuth } from '@/lib/auth'
import { loadMyProfile } from '@/lib/profile'
import { supabase } from '@/lib/supabase'

// Where every sign-in lands (email, Google). In order: 2-step code if the person turned it on,
// then name / phone / consent if missing, then the account itself.
export default function Account() {
  const { t } = useTranslation()
  const { loading, session, signOut, refresh } = useAuth()
  const qc = useQueryClient()
  const user = session?.user

  const level = useQuery({
    queryKey: ['aal', user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel()
      if (error) throw error
      return data
    },
  })
  const needsCode = level.data?.currentLevel === 'aal1' && level.data?.nextLevel === 'aal2'

  const profile = useQuery({
    queryKey: ['my-profile', user?.id],
    enabled: !!user && level.isSuccess && !needsCode,
    queryFn: () => loadMyProfile(user!.id),
  })

  if (loading) return <div className="grid min-h-screen place-items-center text-muted-foreground">…</div>
  if (!user) return <Navigate to="/login" replace />

  const failed = level.isError || profile.isError
  const ready = level.isSuccess && (needsCode || profile.isSuccess)
  const complete = !!profile.data && profile.data.consents.length > 0

  async function afterCode() {
    await refresh()
    await qc.invalidateQueries({ queryKey: ['aal', user?.id] })
  }

  return (
    <AuthLayout>
      <div className="space-y-4">
        {failed && (
          <Alert variant="destructive">
            <AlertDescription>{t('auth.account.error')}</AlertDescription>
          </Alert>
        )}
        {!failed && !ready && <p className="text-center text-sm text-white/60">…</p>}

        {ready && needsCode && (
          <Card>
            <CardHeader>
              <CardTitle>{t('admin.mfa.verifyTitle')}</CardTitle>
              <CardDescription>{t('admin.mfa.verifyHelp')}</CardDescription>
            </CardHeader>
            <CardContent>
              <MfaChallenge onDone={() => void afterCode()} onCancel={() => void signOut()} />
            </CardContent>
          </Card>
        )}

        {ready && !needsCode && !complete && (
          <Card>
            <CardHeader>
              <CardTitle>{t('auth.profile.title')}</CardTitle>
              <CardDescription>{t('auth.profile.subtitle')}</CardDescription>
            </CardHeader>
            <CardContent>
              <ProfileForm
                user={user}
                existing={profile.data ?? null}
                onSaved={() => void qc.invalidateQueries({ queryKey: ['my-profile', user.id] })}
              />
              <Button variant="link" className="mt-2 w-full" onClick={() => void signOut()}>
                {t('admin.signOut')}
              </Button>
            </CardContent>
          </Card>
        )}

        {ready && !needsCode && complete && profile.data && (
          <>
            <Card>
              <CardHeader>
                <CardTitle>{t('auth.account.welcome', { name: profile.data.full_name })}</CardTitle>
                <CardDescription>{t('auth.account.ready')}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                {(profile.data.email || user.email) && (
                  <div className="flex justify-between gap-4">
                    <span className="text-muted-foreground">{t('admin.login.email')}</span>
                    <span dir="ltr">{profile.data.email || user.email}</span>
                  </div>
                )}
                <div className="flex justify-between gap-4">
                  <span className="text-muted-foreground">{t('auth.profile.phone')}</span>
                  <span dir="ltr">{profile.data.phone}</span>
                </div>
                <Button variant="outline" className="w-full" onClick={() => void signOut()}>
                  {t('admin.signOut')}
                </Button>
              </CardContent>
            </Card>
            <TotpCard userId={user.id} />
          </>
        )}
      </div>
    </AuthLayout>
  )
}
