import type { Session } from '@supabase/supabase-js'
import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { supabase } from '@/lib/supabase'
import { setViewingAsAttendee } from '@/lib/viewMode'

export type TeamRole = 'admin' | 'coordinator' | 'receptionist' | 'me'
export type Staff = { id: string; full_name: string; team_role: TeamRole; must_change_password: boolean }
type Aal = 'aal1' | 'aal2' | null
export type SignInResult = 'ok' | 'invalid' | 'not_staff' | 'error'

type AuthState = {
  loading: boolean
  session: Session | null
  staff: Staff | null
  aal: Aal
  signIn: (email: string, password: string) => Promise<SignInResult>
  signOut: () => Promise<void>
  refresh: () => Promise<void>
}

const AuthContext = createContext<AuthState | null>(null)

// A staff member is a profile with is_team_member = true. Attendees also have logins, but are not staff.
async function loadStaff(userId: string): Promise<Staff | null> {
  const { data } = await supabase
    .from('profiles')
    .select('id, full_name, team_role, is_team_member, must_change_password')
    .eq('auth_user_id', userId)
    .maybeSingle()
  if (!data || !data.is_team_member || !data.team_role) return null
  return {
    id: data.id,
    full_name: data.full_name,
    team_role: data.team_role,
    must_change_password: data.must_change_password,
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [loading, setLoading] = useState(true)
  const [session, setSession] = useState<Session | null>(null)
  const [staff, setStaff] = useState<Staff | null>(null)
  const [aal, setAal] = useState<Aal>(null)

  // Set everything together so the route guard never sees a session without its staff record
  const apply = useCallback(async (next: Session | null) => {
    if (!next) {
      setSession(null)
      setStaff(null)
      setAal(null)
      setLoading(false)
      return
    }
    const [nextStaff, level] = await Promise.all([
      loadStaff(next.user.id),
      supabase.auth.mfa.getAuthenticatorAssuranceLevel(),
    ])
    setSession(next)
    setStaff(nextStaff)
    setAal((level.data?.currentLevel as Aal) ?? null)
    setLoading(false)
  }, [])

  useEffect(() => {
    // Fires once with INITIAL_SESSION, then on every sign-in, sign-out and token refresh.
    // Deferred so Supabase calls made inside never run in the middle of the auth event.
    const { data } = supabase.auth.onAuthStateChange((_event, next) => {
      setTimeout(() => void apply(next), 0)
    })
    return () => data.subscription.unsubscribe()
  }, [apply])

  const signIn = useCallback(
    async (email: string, password: string): Promise<SignInResult> => {
      const { data, error } = await supabase.auth.signInWithPassword({ email, password })
      if (error || !data.session) {
        return error?.code === 'invalid_credentials' ? 'invalid' : 'error'
      }
      const found = await loadStaff(data.session.user.id)
      if (!found) {
        await supabase.auth.signOut()
        return 'not_staff'
      }
      await apply(data.session)
      return 'ok'
    },
    [apply],
  )

  const signOut = useCallback(async () => {
    setViewingAsAttendee(false)
    await supabase.auth.signOut()
  }, [])

  const refresh = useCallback(async () => {
    const { data } = await supabase.auth.getSession()
    await apply(data.session)
  }, [apply])

  const value = useMemo(
    () => ({ loading, session, staff, aal, signIn, signOut, refresh }),
    [loading, session, staff, aal, signIn, signOut, refresh],
  )
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
