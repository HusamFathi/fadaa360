import { ArrowRight, MessageCircle, SendHorizontal, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Skeleton } from '@/components/ui/skeleton'
import { askChat, type ChatError, type ChatTurn, MAX_MESSAGE_CHARS } from '@/lib/chat'

const SUGGESTIONS = ['book', 'checkin', 'where'] as const

// The help chat on the landing page: a round button in the corner that opens a chat bubble above it
export function ChatSupport() {
  const { t, i18n } = useTranslation()
  const [open, setOpen] = useState(false)
  const [turns, setTurns] = useState<ChatTurn[]>([])
  const [text, setText] = useState('')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<ChatError | null>(null)
  // The last answer came from the quick answers, not from the AI assistant
  const [quick, setQuick] = useState(false)
  const endRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  // Keep the newest message in view
  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' })
  }, [turns, pending, error, open])

  async function send(message: string) {
    const content = message.trim().slice(0, MAX_MESSAGE_CHARS)
    if (!content || pending) return
    const next: ChatTurn[] = [...turns, { role: 'user', content }]
    setTurns(next)
    setText('')
    setError(null)
    setPending(true)
    const result = await askChat(next, i18n.language.startsWith('en') ? 'en' : 'ar')
    setPending(false)
    if (result.error) setError(result.error)
    else {
      setTurns([...next, { role: 'assistant', content: result.reply }])
      setQuick(result.source === 'faq')
    }
    inputRef.current?.focus()
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      {/* The button lives directly in <body>, so nothing in the page can move it or hide it, and it is
          always in the same place on screen, whatever the scroll position. transform-gpu keeps it painted
          while the page scrolls (some phone browsers hide fixed elements until scrolling stops). The bottom
          gap clears the phone's home bar and bottom toolbar. */}
      {createPortal(
        <PopoverTrigger asChild>
          <Button
            size="icon"
            className="fixed bottom-[calc(1.25rem+env(safe-area-inset-bottom))] end-5 z-50 size-14 transform-gpu rounded-full shadow-lg [&_svg]:size-6"
            aria-label={t(open ? 'landing.chat.close' : 'landing.chat.open')}
          >
            {open ? <X /> : <MessageCircle />}
          </Button>
        </PopoverTrigger>,
        document.body,
      )}

      <PopoverContent
        side="top"
        align="end"
        sideOffset={12}
        collisionPadding={16}
        aria-label={t('landing.chat.title')}
        className="h-[min(34rem,calc(100svh-7rem))] w-[min(24rem,calc(100vw-2rem))] gap-0 overflow-hidden rounded-2xl p-0"
        // The page behind stays usable: the bubble closes with its button, the X or Escape
        onInteractOutside={(e) => e.preventDefault()}
        // Ready to type on a computer; on a phone, do not pop the keyboard before they have read anything
        onOpenAutoFocus={(e) => {
          if (window.matchMedia('(pointer: fine)').matches) {
            e.preventDefault()
            inputRef.current?.focus()
          }
        }}
      >
        <div className="flex items-start gap-2 bg-primary px-4 py-3 text-primary-foreground">
          <div className="min-w-0 flex-1">
            <h2 className="font-semibold">{t('landing.chat.title')}</h2>
            <p className="text-xs text-primary-foreground/80">{t('landing.chat.subtitle')}</p>
          </div>
          <Button
            variant="ghost"
            size="icon-sm"
            className="text-primary-foreground hover:bg-primary-foreground/15 hover:text-primary-foreground"
            aria-label={t('landing.chat.close')}
            onClick={() => setOpen(false)}
          >
            <X />
          </Button>
        </div>

        <ScrollArea className="min-h-0 flex-1">
          <div className="flex flex-col gap-3 p-4" role="log" aria-live="polite" aria-label={t('landing.chat.title')}>
            <Bubble role="assistant">{t('landing.chat.welcome')}</Bubble>

            {turns.length === 0 && (
              <div className="flex flex-wrap gap-2">
                {SUGGESTIONS.map((s) => (
                  <Button
                    key={s}
                    variant="outline"
                    size="sm"
                    className="h-auto whitespace-normal py-1.5 text-start"
                    onClick={() => void send(t(`landing.chat.suggestions.${s}`))}
                  >
                    {t(`landing.chat.suggestions.${s}`)}
                  </Button>
                ))}
              </div>
            )}

            {turns.map((turn, i) => (
              <Bubble key={i} role={turn.role}>
                {turn.content}
              </Bubble>
            ))}

            {pending && (
              <Bubble role="assistant">
                <span className="sr-only">{t('landing.chat.thinking')}</span>
                <div className="space-y-2" aria-hidden>
                  <Skeleton className="h-3 w-40 bg-foreground/15" />
                  <Skeleton className="h-3 w-28 bg-foreground/15" />
                </div>
              </Bubble>
            )}

            {error && (
              <Alert variant="destructive">
                <AlertDescription>{t(`landing.chat.errors.${error}`)}</AlertDescription>
              </Alert>
            )}
            {/* Under every answer: the next step is to create the free account and start booking */}
            {!pending && (
              <Button asChild className="h-auto w-full whitespace-normal py-2">
                <Link to="/signup">
                  {t('landing.chat.cta')}
                  <ArrowRight className="rtl:rotate-180" />
                </Link>
              </Button>
            )}
            <div ref={endRef} />
          </div>
        </ScrollArea>

        <form
          className="flex flex-col gap-2 border-t p-3"
          onSubmit={(e) => {
            e.preventDefault()
            void send(text)
          }}
        >
          <div className="flex items-center gap-2">
            <Input
              ref={inputRef}
              value={text}
              maxLength={MAX_MESSAGE_CHARS}
              placeholder={t('landing.chat.placeholder')}
              aria-label={t('landing.chat.placeholder')}
              autoComplete="off"
              dir="auto"
              onChange={(e) => setText(e.target.value)}
            />
            <Button type="submit" size="icon" disabled={pending || !text.trim()} aria-label={t('landing.chat.send')}>
              <SendHorizontal className="rtl:rotate-180" />
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">{t(quick ? 'landing.chat.disclaimerFaq' : 'landing.chat.disclaimer')}</p>
        </form>
      </PopoverContent>
    </Popover>
  )
}

function Bubble({ role, children }: { role: ChatTurn['role']; children: React.ReactNode }) {
  const mine = role === 'user'
  return (
    <div
      dir="auto"
      className={
        mine
          ? 'ms-auto max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-ee-sm bg-primary px-3.5 py-2 text-primary-foreground'
          : 'me-auto max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-es-sm bg-muted px-3.5 py-2'
      }
    >
      {children}
    </div>
  )
}
