import { FileText, X } from 'lucide-react'
import { useRef } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { DOC_TYPES } from '@/lib/orgs'

type Props = {
  id: string
  label: string
  required: boolean
  file: File | null
  onChange: (file: File | null) => void
  error?: string
}

// One attached paper: pick a PDF or a picture. The file is uploaded when the form is saved.
export function DocumentField({ id, label, required, file, onChange, error }: Props) {
  const { t } = useTranslation()
  const inputRef = useRef<HTMLInputElement>(null)

  return (
    <div className="space-y-2">
      <Label htmlFor={id}>
        {label}{' '}
        <span className="font-normal text-muted-foreground">
          ({required ? t('user.org.required') : t('user.profile.optional')})
        </span>
      </Label>
      <Input
        ref={inputRef}
        id={id}
        type="file"
        accept={DOC_TYPES.join(',')}
        aria-invalid={!!error}
        onChange={(e) => onChange(e.target.files?.[0] ?? null)}
      />
      {file && (
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <FileText className="size-4 shrink-0" aria-hidden />
          <span className="min-w-0 flex-1 truncate" dir="ltr">
            {file.name}
          </span>
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={t('user.org.removeFile')}
            onClick={() => {
              if (inputRef.current) inputRef.current.value = ''
              onChange(null)
            }}
          >
            <X />
          </Button>
        </div>
      )}
      {error && <p className="text-sm text-destructive">{t(error)}</p>}
    </div>
  )
}
