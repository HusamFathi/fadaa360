import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { SpaceImages } from '@/components/admin/SpaceImages'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Field, FieldDescription, FieldGroup, FieldLabel, FieldLegend, FieldSet } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { Switch } from '@/components/ui/switch'
import {
  AMENITIES,
  createSpaces,
  GROUP_KINDS,
  type Group,
  PERIODS,
  removeUnusedImages,
  type Period,
  type Space,
  type SpaceInput,
  type SpaceKind,
  updateSpace,
  uploadSpaceImages,
} from '@/lib/spaces'

const NONE = '__none__'
const MAX_SEVERAL = 50
// Rooms are shown off with several pictures; a desk or seat needs only a few
const MAX_IMAGES: Record<Group, number> = { org: 8, individual: 3 }

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  // Which kind of space this form is for: rooms (organizations) or desks and seats (individuals)
  group: Group
  // null = adding a new space
  space: Space | null
  spaces: Space[]
}

// Add or edit one space. Mounted fresh each time it opens, so the fields always start from the right values.
export function SpaceSheet({ open, onOpenChange, group, space, spaces }: Props) {
  const { t, i18n } = useTranslation()
  const queryClient = useQueryClient()
  const editing = space !== null
  const forOrgs = group === 'org'

  const [kind, setKind] = useState<SpaceKind>(space?.kind ?? GROUP_KINDS[group][0])
  const [name, setName] = useState(space?.name ?? '')
  const [parentId, setParentId] = useState<string | null>(space?.parent_id ?? null)
  const [capacity, setCapacity] = useState(String(space?.capacity ?? (forOrgs ? '' : 1)))
  const [active, setActive] = useState(space?.active ?? true)
  const [amenities, setAmenities] = useState<string[]>(space?.amenities ?? [])
  const [keptImages, setKeptImages] = useState<string[]>(space?.images ?? [])
  const [newFiles, setNewFiles] = useState<File[]>([])
  const [prices, setPrices] = useState<Record<Period, string>>({
    hour: String(space?.prices.find((p) => p.period === 'hour')?.amount ?? ''),
    day: String(space?.prices.find((p) => p.period === 'day')?.amount ?? ''),
    month: String(space?.prices.find((p) => p.period === 'month')?.amount ?? ''),
  })
  const [several, setSeveral] = useState(false)
  const [count, setCount] = useState('10')
  const [start, setStart] = useState('1')
  const [error, setError] = useState<string | null>(null)

  const rooms = spaces.filter((s) => GROUP_KINDS.org.includes(s.kind) && s.id !== space?.id)

  const capacityNumber = forOrgs ? Number(capacity) : 1
  const countNumber = Number(count)
  const startNumber = Number(start)
  const priceNumbers = Object.fromEntries(
    PERIODS.map((p) => [p, prices[p].trim() === '' ? undefined : Number(prices[p])]),
  ) as SpaceInput['prices']
  const pricesValid = PERIODS.every((p) => {
    const v = priceNumbers[p]
    return v === undefined || (Number.isFinite(v) && v >= 0)
  })
  const severalValid =
    !several ||
    (Number.isInteger(countNumber) &&
      countNumber >= 2 &&
      countNumber <= MAX_SEVERAL &&
      Number.isInteger(startNumber) &&
      startNumber >= 0)
  const valid =
    name.trim() !== '' && Number.isInteger(capacityNumber) && capacityNumber >= 1 && pricesValid && severalValid

  const names = several
    ? Array.from({ length: countNumber }, (_, i) => `${name.trim()} ${startNumber + i}`)
    : [name.trim()]

  const save = useMutation({
    mutationFn: async () => {
      const uploaded = await uploadSpaceImages(newFiles)
      const input: SpaceInput = {
        kind,
        name: name.trim(),
        parent_id: forOrgs ? null : parentId,
        capacity: capacityNumber,
        active,
        amenities: forOrgs ? amenities : [],
        images: [...keptImages, ...uploaded],
        prices: priceNumbers,
      }
      try {
        if (space) await updateSpace(space, input)
        else await createSpaces(input, names)
      } catch (e) {
        await removeUnusedImages(uploaded)
        throw e
      }
      // Pictures taken off this space are deleted from storage unless another space still uses them
      if (space) await removeUnusedImages(space.images.filter((p) => !keptImages.includes(p)))
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['spaces'] })
      onOpenChange(false)
    },
    onError: () => setError('admin.spaces.error.save'),
  })

  function toggleAmenity(key: string, on: boolean) {
    setAmenities((current) => (on ? [...current, key] : current.filter((a) => a !== key)))
  }

  const titleKey = `admin.spaces.${editing ? 'editTitle' : 'addTitle'}.${group}`

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side={i18n.language === 'ar' ? 'left' : 'right'} className="w-full overflow-y-auto sm:max-w-md">
        <SheetHeader>
          <SheetTitle>{t(titleKey)}</SheetTitle>
          <SheetDescription>{t(`admin.spaces.formHelp.${group}`)}</SheetDescription>
          <Badge variant="outline" className="w-fit">
            {t(`admin.spaces.audience.${group}`)}
          </Badge>
        </SheetHeader>

        <form
          id="space-form"
          className="px-4"
          onSubmit={(e) => {
            e.preventDefault()
            setError(null)
            save.mutate()
          }}
        >
          <FieldGroup>
            {error && (
              <Alert variant="destructive">
                <AlertDescription>{t(error)}</AlertDescription>
              </Alert>
            )}

            <Field>
              <FieldLabel>{t('admin.spaces.kind')}</FieldLabel>
              <Select value={kind} onValueChange={(v) => setKind(v as SpaceKind)}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {GROUP_KINDS[group].map((k) => (
                    <SelectItem key={k} value={k}>
                      {t(`admin.spaces.kinds.${k}`)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>

            <Field>
              <FieldLabel htmlFor="space-name">{t(several ? 'admin.spaces.nameBase' : 'admin.spaces.name')}</FieldLabel>
              <Input id="space-name" value={name} onChange={(e) => setName(e.target.value)} />
            </Field>

            {!editing && (
              <Field orientation="horizontal">
                <Switch id="space-several" checked={several} onCheckedChange={setSeveral} />
                <FieldLabel htmlFor="space-several">{t('admin.spaces.several')}</FieldLabel>
              </Field>
            )}
            {several && (
              <div className="space-y-2 rounded-lg border bg-muted/40 p-3">
                <div className="grid grid-cols-2 gap-3">
                  <Field>
                    <FieldLabel htmlFor="space-count">{t('admin.spaces.count', { max: MAX_SEVERAL })}</FieldLabel>
                    <Input
                      id="space-count"
                      type="number"
                      min={2}
                      max={MAX_SEVERAL}
                      dir="ltr"
                      value={count}
                      onChange={(e) => setCount(e.target.value)}
                    />
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="space-start">{t('admin.spaces.startAt')}</FieldLabel>
                    <Input
                      id="space-start"
                      type="number"
                      min={0}
                      dir="ltr"
                      value={start}
                      onChange={(e) => setStart(e.target.value)}
                    />
                  </Field>
                </div>
                {severalValid && name.trim() !== '' && (
                  <p className="text-sm text-muted-foreground">
                    {t('admin.spaces.preview')}: {names[0]} … {names[names.length - 1]}
                  </p>
                )}
              </div>
            )}

            {/* Desks and seats: which room they are in */}
            {!forOrgs && (
              <Field>
                <FieldLabel>{t('admin.spaces.parent')}</FieldLabel>
                <Select
                  value={parentId ?? NONE}
                  onValueChange={(v) => setParentId(v === NONE ? null : v)}
                  disabled={rooms.length === 0}
                >
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NONE}>{t('admin.spaces.noParent')}</SelectItem>
                    {rooms.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {rooms.length === 0 && <FieldDescription>{t('admin.spaces.noRooms')}</FieldDescription>}
              </Field>
            )}

            {/* Rooms: how many people fit */}
            {forOrgs && (
              <Field>
                <FieldLabel htmlFor="space-capacity">{t('admin.spaces.capacity')}</FieldLabel>
                <Input
                  id="space-capacity"
                  type="number"
                  min={1}
                  dir="ltr"
                  value={capacity}
                  onChange={(e) => setCapacity(e.target.value)}
                />
              </Field>
            )}

            <SpaceImages
              kept={keptImages}
              files={newFiles}
              max={MAX_IMAGES[group]}
              onChange={({ kept, files }) => {
                setKeptImages(kept)
                setNewFiles(files)
              }}
              onProblem={setError}
            />

            {/* Rooms: what they have */}
            {forOrgs && (
              <FieldSet>
                <FieldLegend variant="label">{t('admin.spaces.amenities')}</FieldLegend>
                <div className="grid grid-cols-2 gap-2">
                  {AMENITIES.map((key) => (
                    <div key={key} className="flex items-center gap-2">
                      <Checkbox
                        id={`amenity-${key}`}
                        checked={amenities.includes(key)}
                        onCheckedChange={(v) => toggleAmenity(key, v === true)}
                      />
                      <Label htmlFor={`amenity-${key}`}>{t(`admin.spaces.amenity.${key}`)}</Label>
                    </div>
                  ))}
                </div>
              </FieldSet>
            )}

            <FieldSet>
              <FieldLegend variant="label">{t('admin.spaces.prices')}</FieldLegend>
              <FieldDescription>{t('admin.spaces.pricesHelp')}</FieldDescription>
              <div className="grid grid-cols-3 gap-3">
                {PERIODS.map((p) => (
                  <Field key={p}>
                    <FieldLabel htmlFor={`price-${p}`}>{t(`admin.spaces.per.${p}`)}</FieldLabel>
                    <Input
                      id={`price-${p}`}
                      type="number"
                      min={0}
                      step="0.01"
                      dir="ltr"
                      value={prices[p]}
                      onChange={(e) => setPrices((cur) => ({ ...cur, [p]: e.target.value }))}
                    />
                  </Field>
                ))}
              </div>
              <FieldDescription>{t('admin.spaces.currency')}</FieldDescription>
            </FieldSet>

            <Field orientation="horizontal">
              <Switch id="space-active" checked={active} onCheckedChange={setActive} />
              <FieldLabel htmlFor="space-active">{t('admin.spaces.activeLabel')}</FieldLabel>
            </Field>
          </FieldGroup>
        </form>

        <SheetFooter>
          <Button type="submit" form="space-form" disabled={!valid || save.isPending}>
            {save.isPending ? t('admin.staff.creating') : t('admin.spaces.save')}
          </Button>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {t('admin.staff.cancel')}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  )
}
