import { type FaqLang, quickAnswer } from '@/lib/chatFaq'
import { supabase } from '@/lib/supabase'

// The help chat on the landing page. Visitors have no account.
//
// A question goes to the Edge Function chat-support, where Claude answers in the visitor's language.
// If the assistant cannot answer (no API key yet, the daily limit is reached, the service is busy, no connection),
// the chat does not stop: it gives a quick answer from lib/chatFaq.ts instead.

export type ChatTurn = { role: 'user' | 'assistant'; content: string }

// What the function accepts (keep in step with supabase/functions/chat-support/index.ts)
export const MAX_MESSAGE_CHARS = 600
const MAX_TURNS = 12
const MAX_TOTAL_CHARS = 4000

// 'refused': the assistant declined the question. Everything else is answered by the quick answers.
export type ChatError = 'refused'

export type ChatResult =
  | { reply: string; source: 'ai' | 'faq'; error?: undefined }
  | { error: ChatError; reply?: undefined; source?: undefined }

// The latest part of the conversation that fits the function's limits. It always starts and ends with the visitor.
export function recentTurns(history: ChatTurn[]): ChatTurn[] {
  let turns = history.slice(-MAX_TURNS)
  const total = () => turns.reduce((sum, t) => sum + t.content.length, 0)
  while (turns.length > 1 && (total() > MAX_TOTAL_CHARS || turns[0].role !== 'user')) turns = turns.slice(1)
  return turns
}

// When the function says it will not answer for a while, stop asking it for a while
// (no API key: for this visit; a limit: for an hour)
let assistantOffUntil = 0
const SKIP_MS: Record<string, number> = {
  not_configured: 6 * 60 * 60_000,
  visitor_limit: 60 * 60_000,
  daily_limit: 60 * 60_000,
}

function quick(history: ChatTurn[], lang: FaqLang): ChatResult {
  const question = [...history].reverse().find((t) => t.role === 'user')?.content ?? ''
  return { reply: quickAnswer(question, lang), source: 'faq' }
}

export async function askChat(history: ChatTurn[], lang: FaqLang): Promise<ChatResult> {
  if (Date.now() < assistantOffUntil) return quick(history, lang)

  const { data, error } = await supabase.functions.invoke('chat-support', {
    body: { messages: recentTurns(history), lang },
  })

  if (error) {
    let code = 'network'
    const ctx = (error as { context?: Response }).context
    if (ctx) {
      try {
        code = (await ctx.json()).error ?? 'unavailable'
      } catch {
        code = 'unavailable'
      }
    }
    if (code === 'refused') return { error: 'refused' }
    if (SKIP_MS[code]) assistantOffUntil = Date.now() + SKIP_MS[code]
    return quick(history, lang)
  }

  const reply = (data as { reply?: string } | null)?.reply
  return reply ? { reply, source: 'ai' } : quick(history, lang)
}
