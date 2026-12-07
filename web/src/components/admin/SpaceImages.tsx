import { ImagePlus, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty'
import { FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { IMAGE_TYPES, imageUrl, MAX_IMAGE_BYTES } from '@/lib/spaces'

type Props = {
  // Pictures already saved (file paths) and pictures picked but not uploaded yet
  kept: string[]
  files: File[]
  max: number
  onChange: (next: { kept: string[]; files: File[] }) => void
  onProblem: (messageKey: string | null) => void
}

// Picture area: drop several pictures or click to choose them. The first picture is the cover.
// New files upload when the form is saved.
export function SpaceImages({ kept, files, max, onChange, onProblem }: Props) {
  const { t } = useTranslation()
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)
  const previews = useMemo(() => files.map((f) => URL.createObjectURL(f)), [files])
  useEffect(() => () => previews.forEach((url) => URL.revokeObjectURL(url)), [previews])

  const total = kept.length + files.length
  const full = total >= max
  const tiles = [
    ...kept.map((path, i) => ({
      key: path,
      src: imageUrl(path),
      remove: () => onChange({ kept: kept.filter((_, j) => j !== i), files }),
    })),
    ...files.map((f, i) => ({
      key: `new-${i}-${f.name}`,
      src: previews[i],
      remove: () => onChange({ kept, files: files.filter((_, j) => j !== i) }),
    })),
  ]

  function add(list: FileList | null) {
    onProblem(null)
    if (!list || list.length === 0) return
    const picked = Array.from(list)
    if (picked.some((f) => !IMAGE_TYPES.includes(f.type))) return onProblem('admin.spaces.error.imageType')
    if (picked.some((f) => f.size > MAX_IMAGE_BYTES)) return onProblem('admin.spaces.error.imageSize')
    if (total + picked.length > max) return onProblem('admin.spaces.error.imageMax')
    onChange({ kept, files: [...files, ...picked] })
  }

  return (
    <div className="space-y-3">
      <FieldLabel>{t('admin.spaces.images')}</FieldLabel>

      {!full && (
        <Empty
          role="button"
          tabIndex={0}
          aria-label={t('admin.spaces.dropTitle')}
          className={`cursor-pointer border border-dashed p-6 transition-colors hover:bg-muted/50 md:p-6 ${
            dragging ? 'border-primary bg-primary/5' : ''
          }`}
          onClick={() => inputRef.current?.click()}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault()
              inputRef.current?.click()
            }
          }}
          onDragOver={(e) => {
            e.preventDefault()
            setDragging(true)
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault()
            setDragging(false)
            add(e.dataTransfer.files)
          }}
        >
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <ImagePlus />
            </EmptyMedia>
            <EmptyTitle>{t('admin.spaces.dropTitle')}</EmptyTitle>
            <EmptyDescription>{t('admin.spaces.imagesHelp', { max })}</EmptyDescription>
            <EmptyDescription>{t('admin.spaces.imagesCount', { count: total, max })}</EmptyDescription>
          </EmptyHeader>
          <Input
            ref={inputRef}
            type="file"
            multiple
            accept={IMAGE_TYPES.join(',')}
            className="hidden"
            tabIndex={-1}
            onChange={(e) => {
              add(e.target.files)
              e.target.value = ''
            }}
          />
        </Empty>
      )}

      {tiles.length > 0 && (
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
          {tiles.map((tile, index) => (
            <div key={tile.key} className="relative aspect-4/3 overflow-hidden rounded-lg border bg-muted">
              <img src={tile.src} alt="" className="size-full object-cover" />
              {index === 0 && (
                <Badge className="absolute start-1 top-1" variant="secondary">
                  {t('admin.spaces.cover')}
                </Badge>
              )}
              <Button
                type="button"
                variant="secondary"
                size="icon-xs"
                className="absolute end-1 top-1"
                aria-label={t('admin.spaces.removeImage')}
                onClick={tile.remove}
              >
                <X className="size-3" />
              </Button>
            </div>
          ))}
        </div>
      )}
      {full && <p className="text-sm text-muted-foreground">{t('admin.spaces.imagesFull', { max })}</p>}
    </div>
  )
}
