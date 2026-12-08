import { useQueryClient } from '@tanstack/react-query'
import type { User } from '@supabase/supabase-js'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { ProfileSetupForm } from '@/components/user/ProfileSetupForm'
import type { MyProfile } from '@/lib/profile'

export function EditProfileDialog({
  open,
  onOpenChange,
  user,
  profile,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  user: User
  profile: MyProfile
}) {
  const { t } = useTranslation()
  const qc = useQueryClient()

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{t('user.profile.editTitle')}</DialogTitle>
          <DialogDescription>{t('user.profile.editHelp')}</DialogDescription>
        </DialogHeader>
        <ProfileSetupForm
          user={user}
          existing={profile}
          needsConsent={false}
          submitLabel={t('admin.spaces.save')}
          onSaved={() => {
            void qc.invalidateQueries({ queryKey: ['my-profile', user.id] })
            toast.success(t('user.profile.saved'))
            onOpenChange(false)
          }}
        />
      </DialogContent>
    </Dialog>
  )
}
