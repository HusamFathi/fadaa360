import { supabase } from '@/lib/supabase'
import type { TeamRole } from '@/lib/auth'

type Result<T> = { data: T; error?: undefined } | { data?: undefined; error: string }

async function call<T>(body: Record<string, unknown>): Promise<Result<T>> {
  const { data, error } = await supabase.functions.invoke('staff-admin', { body })
  if (error) {
    // The function answers with { error: "code" } and an HTTP error status
    let code = 'unknown'
    try {
      const ctx = (error as { context?: Response }).context
      if (ctx) code = (await ctx.json()).error ?? code
    } catch {
      /* keep "unknown" */
    }
    return { error: code }
  }
  return { data: data as T }
}

export const createStaff = (input: { email: string; full_name: string; team_role: TeamRole }) =>
  call<{ id: string; email: string; temp_password: string }>({ action: 'create', ...input })

export const resetStaffPassword = (profileId: string) =>
  call<{ id: string; temp_password: string }>({ action: 'reset_password', profile_id: profileId })
