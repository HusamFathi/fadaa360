import { supabase } from '@/lib/supabase'

// The help chat on the landing page (Edge Function chat-support). Visitors have no account.

export type ChatTurn = { role: 'user' | 'assistant'; content: string }

// What the function accepts (keep in step with supabase/functions/chat-support/index.ts)
export const MAX_MESSAGE_CHARS = 600
const MAX_TURNS = 12
const MAX_TOTAL_CHARS = 4000

// The function answers { error: "code" } with an HTTP error status
export type ChatError =
  | 'visitor_limit' // this visitor used today's messages
  | 'daily_limit' // the whole site used today's messages
  | 'busy'
  | 'refused'
  | 'not_configured'
  | 'unavailable'
  | 'network'

export type ChatResult = { reply: string; error?: undefined } | { error: ChatError; reply?: undefined }

// The latest part of the conversation that fits the function's limits. It always starts and ends with the visitor.
export function recentTurns(history: ChatTurn[]): ChatTurn[] {
  let turns = history.slice(-MAX_TURNS)
  const total = () => turns.reduce((sum, t) => sum + t.content.length, 0)
  while (turns.length > 1 && (total() > MAX_TOTAL_CHARS || turns[0].role !== 'user')) turns = turns.slice(1)
  return turns
}

const KNOWN: ChatError[] = ['visitor_limit', 'daily_limit', 'busy', 'refused', 'not_configured']

export async function askChat(history: ChatTurn[], lang: string): Promise<ChatResult> {
  const { data, error } = await supabase.functions.invoke('chat-support', {
    body: { messages: recentTurns(history), lang },
  })
  if (error) {
    const ctx = (error as { context?: Response }).context
    if (!ctx) return { error: 'network' }
    try {
      const code = (await ctx.json()).error as ChatError
      return { error: KNOWN.includes(code) ? code : 'unavailable' }
    } catch {
      return { error: 'unavailable' }
    }
  }
  const reply = (data as { reply?: string } | null)?.reply
  return reply ? { reply } : { error: 'unavailable' }
}
