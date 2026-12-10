import { CircleAlert, CircleCheck, Loader2 } from 'lucide-react'
import type { ComponentProps, ReactNode } from 'react'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

// The three states every auth form shows, in one place so they look and read the same everywhere:
//   loading  SubmitButton (spinner, disabled, aria-busy) + FormFieldset (inputs locked) + FormLoading (first load)
//   loaded   FormMessage type="success"
//   error    FormMessage type="error"
// All of them use an icon and words, never color alone.

type SubmitButtonProps = Omit<ComponentProps<typeof Button>, 'children'> & {
  loading?: boolean
  // Shown instead of the label while loading
  loadingLabel: string
  children: ReactNode
}

export function SubmitButton({
  loading = false,
  loadingLabel,
  children,
  disabled,
  className,
  ...props
}: SubmitButtonProps) {
  return (
    <Button
      type="submit"
      className={cn('w-full', className)}
      disabled={disabled || loading}
      aria-busy={loading}
      {...props}
    >
      {loading ? (
        <>
          <Loader2 className="animate-spin motion-reduce:animate-none" aria-hidden />
          {loadingLabel}
        </>
      ) : (
        children
      )}
    </Button>
  )
}

// A result message under or above the form. `error` is announced at once, `success` politely.
export function FormMessage({
  type,
  children,
  className,
}: {
  type: 'error' | 'success'
  children: ReactNode
  className?: string
}) {
  const Icon = type === 'error' ? CircleAlert : CircleCheck
  return (
    <Alert
      variant={type === 'error' ? 'destructive' : 'default'}
      role={type === 'error' ? 'alert' : 'status'}
      className={cn(type === 'success' && 'border-success/40 text-success', className)}
    >
      <Icon aria-hidden />
      <AlertDescription className={type === 'success' ? 'text-success' : undefined}>{children}</AlertDescription>
    </Alert>
  )
}

// Shown while something is loading before the form can be used (for example the 2-step factors)
export function FormLoading({ label }: { label: string }) {
  return (
    <div className="flex items-center justify-center gap-2 py-6 text-sm text-muted-foreground" role="status">
      <Loader2 className="size-4 animate-spin motion-reduce:animate-none" aria-hidden />
      {label}
    </div>
  )
}

// Locks every field and button inside while the form is busy, without changing the layout
export function FormFieldset({
  busy,
  className,
  children,
}: {
  busy: boolean
  className?: string
  children: ReactNode
}) {
  return (
    <fieldset disabled={busy} aria-busy={busy} className={cn('m-0 min-w-0 space-y-4 border-0 p-0', className)}>
      {children}
    </fieldset>
  )
}
