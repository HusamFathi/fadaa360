import { UserRound } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import { Button } from '@/components/ui/button'
import { setViewingAsAttendee } from '@/lib/viewMode'

// Lets staff open the attendee screens to see what attendees see
export function ViewAsAttendeeButton() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  return (
    <Button
      variant="outline"
      size="sm"
      onClick={() => {
        setViewingAsAttendee(true)
        void navigate('/app')
      }}
    >
      <UserRound />
      <span className="max-sm:sr-only">{t('admin.viewAs.button')}</span>
    </Button>
  )
}
