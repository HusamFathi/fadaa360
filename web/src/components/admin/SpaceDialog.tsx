import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { SeatCountsField } from '@/components/admin/SeatCountsField'
import { SpaceImages } from '@/components/admin/SpaceImages'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Field, FieldDescription, FieldGroup, FieldLabel, FieldLegend, FieldSet } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import {
  AMENITIES,
  countKey,
  createSpaces,
  floorKey,
  KINDS,
  MAX_FLOOR,
  MIN_FLOOR,
  removeUnusedImages,
  ROOM_SEATING,
  type Period,
  type Space,
  type SpaceInput,
  type SpaceKind,
  updateSpace,
  uploadSpaceImages,
} from '@/lib/spaces'

const MAX_SEVERAL = 50
const MAX_IMAGES = 8

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  // null = adding a new room
  space: Space | null
}

// Add or edit a room or meeting room (booked by organizations).
// Mounted fresh each time it opens, so the fields always start from the right values.
export function SpaceDialog({ open, onOpenChange, space }: Props) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const editing = space !== null

  const [kind, setKind] = useState<SpaceKind>(space?.kind ?? 'room')
  const [name, setName] = useState(space?.name ?? '')
  const [floor, setFloor] = useState(String(space?.floor ?? 0))
  // How many of each seat type, kept as text while typing
  const [counts, setCounts] = useState<Record<string, string>>(
    Object.fromEntries(ROOM_SEATING.map((k) => [k, String(space?.[countKey(k)] ?? 0)])),
  )
  const [active, setActive] = useState(space?.active ?? true)
  const [amenities, setAmenities] = useState<string[]>(space?.amenities ?? [])
  const [keptImages, setKeptImages] = useState<string[]>(space?.images ?? [])
  const [newFiles, setNewFiles] = useState<File[]>([])
  const [prices, setPrices] = useState<Record<Period, string>>({
    hour: String(space?.prices.find((p) => p.period === 'hour')?.amount ?? ''),
    day: String(space?.prices.find((p) => p.period === 'day')?.amount ?? ''),
    month: String(space?.prices.find((p) => p.period === 'month')?.amount ?? ''),
  })
  const [opensAt, setOpensAt] = useState(space?.opens_at ?? '09:00')
  const [closesAt, setClosesAt] = useState(space?.closes_at ?? '17:00')
  const [minHours, setMinHours] = useState(String(space?.min_hours_per_day ?? ''))
  const [several, setSeveral] = useState(false)
  const [count, setCount] = useState('10')
  const [start, setStart] = useState('1')
  const [error, setError] = useState<string | null>(null)

  const countNumbers = ROOM_SEATING.map((k) => Number(counts[k]))
  const countsOk = countNumbers.every((n) => Number.isInteger(n) && n >= 0)
  // A room holds as many people as all its seats together; the database works it out the same way
  const capacity = countsOk ? countNumbers.reduce((a, b) => a + b, 0) : null

  const floorNumber = Number(floor)
  const floorValid = Number.isInteger(floorNumber) && floorNumber >= MIN_FLOOR && floorNumber <= MAX_FLOOR
  const floorText = (n: number) => {
    const f = floorKey(n)
    return t(f.key, { n: f.n })
  }

  // Rooms are booked by the day, within opening hours: an hourly price and an optional full-day price
  const periods: readonly Period[] = ['hour', 'day']
  const priceNumbers = Object.fromEntries(
    periods.map((p) => [p, prices[p].trim() === '' ? undefined : Number(prices[p])]),
  ) as SpaceInput['prices']
  const pricesValid = periods.every((p) => {
    const v = priceNumbers[p]
    return v === undefined || (Number.isFinite(v) && v >= 0)
  })
  const roomPriceValid =
    priceNumbers.hour !== undefined && (priceNumbers.day === undefined || priceNumbers.day >= priceNumbers.hour)

  const countNumber = Number(count)
  const startNumber = Number(start)
  const severalValid =
    !several ||
    (Number.isInteger(countNumber) &&
      countNumber >= 2 &&
      countNumber <= MAX_SEVERAL &&
      Number.isInteger(startNumber) &&
      startNumber >= 0)

  const hoursValid = opensAt !== '' && closesAt !== '' && opensAt < closesAt
  const toMinutes = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5))
  const openSpan = hoursValid ? (toMinutes(closesAt) - toMinutes(opensAt)) / 60 : 0
  const minHoursNumber = minHours.trim() === '' ? null : Number(minHours)
  const minHoursValid =
    minHoursNumber === null || (Number.isInteger(minHoursNumber) && minHoursNumber >= 1 && minHoursNumber <= openSpan)

  // What one day costs for a number of hours: hours x hourly price, never more than the full-day price
  const dayCost = (hours: number) => Math.min(hours * (priceNumbers.hour ?? 0), priceNumbers.day ?? Infinity)
  const exampleHours = Math.max(Math.min(4, openSpan), minHoursNumber ?? 0)
  const showExample = hoursValid && pricesValid && roomPriceValid

  const valid =
    name.trim() !== '' &&
    capacity !== null &&
    capacity >= 1 &&
    floorValid &&
    pricesValid &&
    roomPriceValid &&
    severalValid &&
    hoursValid &&
    minHoursValid

  const names = several
    ? Array.from({ length: countNumber }, (_, i) => `${name.trim()} ${startNumber + i}`)
    : [name.trim()]

  const save = useMutation({
    mutationFn: async () => {
      const uploaded = await uploadSpaceImages(newFiles)
      const input: SpaceInput = {
        kind,
        name: name.trim(),
        floor: floorNumber,
        desk_count: Number(counts.desk),
        desktop_count: Number(counts.desktop),
        cozy_count: Number(counts.cozy),
        outdoor_count: Number(counts.outdoor),
        chair_count: Number(counts.chair),
        active,
        amenities,
        images: [...keptImages, ...uploaded],
        opens_at: opensAt,
        closes_at: closesAt,
        min_hours_per_day: minHoursNumber,
        prices: priceNumbers,
      }
      try {
        if (space) await updateSpace(space, input)
        else await createSpaces(input, names)
      } catch (e) {
        await removeUnusedImages(uploaded)
        throw e
      }
      // Pictures taken off this room are deleted from storage unless another space still uses them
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

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {/* Centered dialog: header and buttons stay put, the fields scroll between them */}
      <DialogContent className="max-h-[90vh] grid-rows-[auto_minmax(0,1fr)_auto] sm:max-w-2xl">
        <DialogHeader className="pe-8">
          <DialogTitle>{t(editing ? 'admin.spaces.editTitle.org' : 'admin.spaces.addTitle.org')}</DialogTitle>
          <DialogDescription>{t('admin.spaces.formHelp.org')}</DialogDescription>
          <Badge variant="outline" className="w-fit">
            {t('admin.spaces.audience.org')}
          </Badge>
        </DialogHeader>

        <form
          id="space-form"
          className="-mx-4 overflow-y-auto px-4 py-1"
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
                  {KINDS.map((k) => (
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

            <Field>
              <FieldLabel htmlFor="space-floor">{t('admin.spaces.floor')}</FieldLabel>
              <Input
                id="space-floor"
                type="number"
                min={MIN_FLOOR}
                max={MAX_FLOOR}
                dir="ltr"
                value={floor}
                onChange={(e) => setFloor(e.target.value)}
              />
              <FieldDescription className={floorValid ? undefined : 'text-destructive'}>
                {floorValid
                  ? `${floorText(floorNumber)} · ${t('admin.spaces.floorHelp')}`
                  : t('admin.spaces.floorInvalid', { min: MIN_FLOOR, max: MAX_FLOOR })}
              </FieldDescription>
            </Field>

            <SeatCountsField
              kinds={ROOM_SEATING}
              values={counts}
              onChange={(k, v) => setCounts((cur) => ({ ...cur, [k]: v }))}
              total={capacity}
            />

            <SpaceImages
              kept={keptImages}
              files={newFiles}
              max={MAX_IMAGES}
              onChange={({ kept, files }) => {
                setKeptImages(kept)
                setNewFiles(files)
              }}
              onProblem={setError}
            />

            <FieldSet>
              <FieldLegend variant="label">{t('admin.spaces.amenities')}</FieldLegend>
              <FieldDescription>{t('admin.spaces.amenitiesHelp.org')}</FieldDescription>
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

            <FieldSet>
              <FieldLegend variant="label">{t('admin.spaces.hours')}</FieldLegend>
              <div className="grid grid-cols-2 gap-3">
                <Field>
                  <FieldLabel htmlFor="space-opens">{t('admin.spaces.opensAt')}</FieldLabel>
                  <Input
                    id="space-opens"
                    type="time"
                    dir="ltr"
                    value={opensAt}
                    onChange={(e) => setOpensAt(e.target.value)}
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="space-closes">{t('admin.spaces.closesAt')}</FieldLabel>
                  <Input
                    id="space-closes"
                    type="time"
                    dir="ltr"
                    value={closesAt}
                    onChange={(e) => setClosesAt(e.target.value)}
                  />
                </Field>
              </div>
              {!hoursValid && (
                <FieldDescription className="text-destructive">{t('admin.spaces.hoursOrder')}</FieldDescription>
              )}
              <FieldDescription>{t('admin.spaces.hoursHelp')}</FieldDescription>
              <Field>
                <FieldLabel htmlFor="space-minhours">{t('admin.spaces.minHours')}</FieldLabel>
                <Input
                  id="space-minhours"
                  type="number"
                  min={1}
                  dir="ltr"
                  value={minHours}
                  onChange={(e) => setMinHours(e.target.value)}
                />
                {!minHoursValid && (
                  <FieldDescription className="text-destructive">{t('admin.spaces.minHoursInvalid')}</FieldDescription>
                )}
              </Field>
            </FieldSet>

            <FieldSet>
              <FieldLegend variant="label">{t('admin.spaces.prices')}</FieldLegend>
              <FieldDescription>{t('admin.spaces.pricesHelpOrg')}</FieldDescription>
              <div className="grid grid-cols-2 gap-3">
                {periods.map((p) => (
                  <Field key={p}>
                    <FieldLabel htmlFor={`price-${p}`}>
                      {t('admin.spaces.withCurrency', {
                        label: t(p === 'day' ? 'admin.spaces.dayCap' : `admin.spaces.per.${p}`),
                      })}
                    </FieldLabel>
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
              {!roomPriceValid && (
                <FieldDescription className="text-destructive">{t('admin.spaces.roomPriceInvalid')}</FieldDescription>
              )}
              <FieldDescription>{t('admin.spaces.currency')}</FieldDescription>
              {showExample && (
                <div className="space-y-1 rounded-lg border bg-muted/40 p-3 text-sm">
                  <p className="font-medium">{t('admin.spaces.exampleTitle')}</p>
                  <p>{t('admin.spaces.example', { days: 5, hours: exampleHours, total: 5 * dayCost(exampleHours) })}</p>
                  <p>{t('admin.spaces.exampleFull', { days: 5, hours: openSpan, total: 5 * dayCost(openSpan) })}</p>
                </div>
              )}
            </FieldSet>

            <Field orientation="horizontal">
              <Switch id="space-active" checked={active} onCheckedChange={setActive} />
              <FieldLabel htmlFor="space-active">{t('admin.spaces.activeLabel')}</FieldLabel>
            </Field>
          </FieldGroup>
        </form>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {t('admin.staff.cancel')}
          </Button>
          <Button type="submit" form="space-form" disabled={!valid || save.isPending}>
            {save.isPending ? t('admin.staff.creating') : t('admin.spaces.save')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
