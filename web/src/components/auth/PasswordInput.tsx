import { Eye, EyeOff } from 'lucide-react'
import { type ComponentProps, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { InputGroup, InputGroupAddon, InputGroupButton, InputGroupInput } from '@/components/ui/input-group'

// A password field with a button that shows or hides what was typed. Used by every auth form.
// Passwords are typed left to right, so the group is always LTR: the eye stays on the right in
// Arabic as well, and the text never runs under it.
export function PasswordInput({ ref, ...props }: Omit<ComponentProps<typeof InputGroupInput>, 'type' | 'dir'>) {
  const { t } = useTranslation()
  const [visible, setVisible] = useState(false)
  const label = t(visible ? 'auth.password.hide' : 'auth.password.show')

  return (
    <InputGroup dir="ltr">
      <InputGroupInput ref={ref} type={visible ? 'text' : 'password'} {...props} />
      <InputGroupAddon align="inline-end">
        <InputGroupButton
          type="button"
          size="icon-xs"
          aria-label={label}
          aria-pressed={visible}
          title={label}
          // Keeps the caret in the field when the button is pressed
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => setVisible((v) => !v)}
        >
          {visible ? <EyeOff aria-hidden /> : <Eye aria-hidden />}
        </InputGroupButton>
      </InputGroupAddon>
    </InputGroup>
  )
}
