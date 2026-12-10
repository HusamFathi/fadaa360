import { ScanLine } from 'lucide-react'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { CheckInResult } from '@/components/user/CheckInResult'
import { QrScanner } from '@/components/user/QrScanner'
import { useDoorCheckIn } from '@/components/user/useDoorCheckIn'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { parseCheckInLink } from '@/lib/doorCheckIn'
import { cn } from '@/lib/utils'

// The scan button of the attendee area.
//   fab:  phone. A floating button above the bottom bar, shown below the md breakpoint.
//   rail: large screens. A rounded button at the top of the navigation rail with its label under it.
// Both open the same dialog: camera -> scan the door QR -> the server's answer.
export function ScanFab({ variant }: { variant: 'fab' | 'rail' }) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const [notDoor, setNotDoor] = useState<'not_a_link' | 'other_site' | 'old' | null>(null)
  const { state, run, reset } = useDoorCheckIn()

  function onOpenChange(next: boolean) {
    setOpen(next)
    if (!next) {
      reset()
      setNotDoor(null)
    }
  }

  function onText(text: string) {
    const link = parseCheckInLink(text)
    if (!link.ok) {
      setNotDoor(link.why)
      return false
    }
    setNotDoor(null)
    navigator.vibrate?.(60)
    void run(link.spaceId, link.code)
    return true
  }

  function scanAgain() {
    reset()
    setNotDoor(null)
  }

  return (
    <>
      {variant === 'fab' ? (
        <Button
          onClick={() => setOpen(true)}
          className="fixed end-4 bottom-[calc(5.25rem+env(safe-area-inset-bottom))] z-30 h-14 gap-2 rounded-2xl px-5 text-base shadow-lg md:hidden"
        >
          <ScanLine className="size-6" aria-hidden />
          {t('user.scan.short')}
        </Button>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label={t('user.scan.fab')}
          className="group hidden w-18 flex-col items-center gap-1 rounded-lg py-1 text-xs font-medium text-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50 md:flex"
        >
          <span
            className={cn(
              'flex size-14 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-md transition-shadow group-hover:shadow-lg',
            )}
          >
            <ScanLine className="size-6" aria-hidden />
          </span>
          {t('user.scan.short')}
        </button>
      )}

      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-[calc(100%-1rem)] gap-3 p-3 sm:max-w-lg sm:p-4">
          <DialogHeader>
            <DialogTitle>{t('user.scan.title')}</DialogTitle>
            <DialogDescription>{t('user.scan.help')}</DialogDescription>
          </DialogHeader>
          {state ? (
            <CheckInResult
              state={state}
              onScanAgain={scanAgain}
              onHome={() => onOpenChange(false)}
              homeLabel={t('user.scan.close')}
            />
          ) : (
            <div className="space-y-3">
              <QrScanner onText={onText} />
              {notDoor && (
                <p className="text-center text-sm text-destructive" role="alert">
                  {t(
                    notDoor === 'old'
                      ? 'user.scan.notDoorOld'
                      : notDoor === 'other_site'
                        ? 'user.scan.notDoorSite'
                        : 'user.scan.notDoor',
                  )}
                </p>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}
