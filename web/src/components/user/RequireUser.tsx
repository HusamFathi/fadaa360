import type { User } from '@supabase/supabase-js'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Navigate, Outlet, useLocation, useOutletContext } from 'react-router'
import { AuthLayout } from '@/components/AuthLayout'
import { MfaChallenge } from '@/components/MfaChallenge'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { useAuth } from '@/lib/auth'
import { rememberPendingCheckIn } from '@/lib/doorCheckIn'
import { isProfileComplete, loadMyProfile, type MyProfile } from '@/lib/profile'
import { supabase } from '@/lib/supabase'
import { isViewingAsAttendee } from '@/lib/viewMode'

export type UserContext = { user: User; profile: MyProfile | null }

export function useUser() {
  return useOutletContext<UserContext>()
}

// Gate for the attendee area. In order:
//   not signed in -> /login · staff -> /admin (unless they switched to the attendee view) · 2-step code if they turned it on
//   then, for the app: profile not finished -> /setup · for the setup page: profile finished -> /app
export function RequireUser({ stage }: { stage: 'setup' | 'app' }) {
  const { t } = useTranslation()
  const { loading, session, staff, signOut, refresh } = useAuth()
  const qc = useQueryClient()
  const location = useLocation()
  const user = session?.user
  // Staff who switched to the attendee view are treated like any attendee
  const asAttendee = !staff || isViewingAsAttendee()

  const level = useQuery({
    queryKey: ['aal', user?.id],
    enabled: !!user && asAttendee,
    queryFn: async () => {
      const { data, error } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel()
      if (error) throw error
      return data
    },
  })
  const needsCode = level.data?.currentLevel === 'aal1' && level.data?.nextLevel === 'aal2'

  const profile = useQuery({
    queryKey: ['my-profile', user?.id],
    enabled: !!user && asAttendee && level.isSuccess && !needsCode,
    queryFn: () => loadMyProfile(user!.id),
  })

  if (loading) return <Splash />
  if (!user) {
    // A door QR opened while signed out: sign in first, the check-in continues afterwards
    rememberPendingCheckIn(location.pathname + location.search)
    return <Navigate to="/login" replace />
  }
  if (!asAttendee) return <Navigate to="/admin" replace />

  if (level.isError || profile.isError) {
    return (
      <AuthLayout>
        <Alert variant="destructive">
          <AlertDescription>{t('auth.account.error')}</AlertDescription>
        </Alert>
      </AuthLayout>
    )
  }

  if (needsCode) {
    return (
      <AuthLayout>
        <Card>
          <CardHeader>
            <CardTitle>{t('admin.mfa.verifyTitle')}</CardTitle>
            <CardDescription>{t('admin.mfa.verifyHelp')}</CardDescription>
          </CardHeader>
          <CardContent>
            <MfaChallenge
              onDone={() => void refresh().then(() => qc.invalidateQueries({ queryKey: ['aal', user.id] }))}
              onCancel={() => void signOut()}
            />
          </CardContent>
        </Card>
      </AuthLayout>
    )
  }

  if (!level.isSuccess || !profile.isSuccess) return <Splash />

  const complete = isProfileComplete(profile.data)
  if (stage === 'app' && !complete) return <Navigate to="/setup" replace />
  if (stage === 'setup' && complete) return <Navigate to="/app" replace />

  return <Outlet context={{ user, profile: profile.data } satisfies UserContext} />
}

function Splash() {
  return <div className="grid min-h-screen place-items-center text-muted-foreground">…</div>
}
