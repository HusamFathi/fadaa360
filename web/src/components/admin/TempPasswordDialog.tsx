import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'

export type Credentials = { name: string; email: string; password: string }

// A temporary password is shown once. The admin copies it and gives it to the person.
export function TempPasswordDialog({ credentials, onClose }: { credentials: Credentials | null; onClose: () => void }) {
  const { t } = useTranslation()
  const [copied, setCopied] = useState(false)

  async function copy() {
    if (!credentials) return
    await navigator.clipboard.writeText(credentials.password)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  return (
    <Dialog open={!!credentials} onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('admin.staff.credentialsTitle')}</DialogTitle>
          <DialogDescription>{t('admin.staff.credentialsHelp', { name: credentials?.name })}</DialogDescription>
        </DialogHeader>
        {credentials && (
          <div className="space-y-3">
            {credentials.email && (
              <div className="space-y-1">
                <p className="text-xs text-muted-foreground">{t('admin.login.email')}</p>
                <p dir="ltr" className="rounded-md bg-muted p-2 text-start font-mono text-sm">
                  {credentials.email}
                </p>
              </div>
            )}
            <div className="space-y-1">
              <p className="text-xs text-muted-foreground">{t('admin.staff.tempPasswordLabel')}</p>
              <p dir="ltr" className="rounded-md bg-muted p-2 text-start font-mono text-lg tracking-wider">
                {credentials.password}
              </p>
            </div>
          </div>
        )}
        <DialogFooter>
          <Button variant="outline" onClick={() => void copy()}>
            {copied ? t('admin.staff.copied') : t('admin.staff.copy')}
          </Button>
          <Button onClick={onClose}>{t('admin.staff.done')}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
