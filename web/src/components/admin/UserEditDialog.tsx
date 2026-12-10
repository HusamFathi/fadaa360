import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { normalizePhone } from '@/lib/phone'
import { updateUser, type UserRow } from '@/lib/users'

const NONE = 'none'

// Fix a person's details, for example a typo in the name or phone number
export function UserEditDialog({ user, onClose }: { user: UserRow; onClose: () => void }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const [fullName, setFullName] = useState(user.full_name)
  const [phone, setPhone] = useState(user.phone ?? '')
  const [email, setEmail] = useState(user.email ?? '')
  const [gender, setGender] = useState<string>(user.gender ?? NONE)
  const [ageGroup, setAgeGroup] = useState(user.age_group ?? '')
  const [city, setCity] = useState(user.city ?? '')
  const [error, setError] = useState<string | null>(null)

  const save = useMutation({
    mutationFn: async () => {
      const normalized = phone.trim() === '' ? null : normalizePhone(phone.trim())
      if (phone.trim() !== '' && !normalized) return 'phone' as const
      if (email.trim() !== '' && !/^[^@\s]+@[^@\s]+$/.test(email.trim())) return 'email' as const
      if (fullName.trim() === '') return 'name' as const
      return updateUser(user.id, {
        full_name: fullName.trim(),
        phone: normalized,
        email: email.trim() === '' ? null : email.trim().toLowerCase(),
        gender: gender === NONE ? null : (gender as 'male' | 'female'),
        age_group: ageGroup.trim() === '' ? null : ageGroup.trim(),
        city: city.trim() === '' ? null : city.trim(),
      })
    },
    onSuccess: (result) => {
      if (result !== 'ok') return setError(`admin.users.edit.error.${result}`)
      toast.success(t('admin.users.edit.saved'))
      void queryClient.invalidateQueries({ queryKey: ['users'] })
      void queryClient.invalidateQueries({ queryKey: ['admin_overview'] })
      onClose()
    },
    onError: () => setError('admin.users.edit.error.error'),
  })

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{t('admin.users.edit.title')}</DialogTitle>
          <DialogDescription>{t('admin.users.edit.help')}</DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault()
            setError(null)
            save.mutate()
          }}
        >
          {error && (
            <Alert variant="destructive">
              <AlertDescription>{t(error)}</AlertDescription>
            </Alert>
          )}
          <div className="space-y-2">
            <Label htmlFor="u-name">{t('admin.staff.name')}</Label>
            <Input id="u-name" value={fullName} onChange={(e) => setFullName(e.target.value)} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="u-phone">{t('admin.users.phone')}</Label>
              <Input
                id="u-phone"
                dir="ltr"
                inputMode="tel"
                placeholder="09XXXXXXXX"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="u-email">{t('admin.login.email')}</Label>
              <Input id="u-email" type="email" dir="ltr" value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>{t('admin.users.genderLabel')}</Label>
              <Select value={gender} onValueChange={setGender}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NONE}>{t('admin.users.unknown')}</SelectItem>
                  <SelectItem value="male">{t('admin.users.gender.male')}</SelectItem>
                  <SelectItem value="female">{t('admin.users.gender.female')}</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="u-age">{t('admin.users.ageGroup')}</Label>
              <Input id="u-age" value={ageGroup} onChange={(e) => setAgeGroup(e.target.value)} />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="u-city">{t('admin.users.city')}</Label>
            <Input id="u-city" value={city} onChange={(e) => setCity(e.target.value)} />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>
              {t('admin.staff.cancel')}
            </Button>
            <Button type="submit" disabled={save.isPending}>
              {save.isPending ? t('admin.staff.creating') : t('admin.spaces.save')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
