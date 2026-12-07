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
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Switch } from '@/components/ui/switch'
import {
  AMENITIES,
  INDIVIDUAL_AMENITIES,
  createSpaces,
  GROUP_KINDS,
  SEAT_TYPES,
  type SeatType,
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

  // Individuals always get a seat; rooms pick room or meeting room
  const [kind, setKind] = useState<SpaceKind>(forOrgs ? (space?.kind ?? 'room') : 'seat')
  const [seatType, setSeatType] = useState<SeatType>(space?.seat_type ?? 'desk')
  const [name, setName] = useState(space?.name ?? '')
  const [parentId, setParentId] = useState<string | null>(space?.parent_id ?? null)
  const [deskCount, setDeskCount] = useState(String(space?.desk_count ?? 0))
  const [chairCount, setChairCount] = useState(String(space?.chair_count ?? 0))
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

  const rooms = spaces.filter((s) => GROUP_KINDS.org.includes(s.kind) && s.id !== space?.id)

  const deskCountNumber = forOrgs ? Number(deskCount) : 0
  const chairCountNumber = forOrgs ? Number(chairCount) : 0
  // A room holds as many people as its desks and chairs together; the database works it out the same way
  const capacityNumber = forOrgs ? deskCountNumber + chairCountNumber : 1
  const seatingValid =
    !forOrgs ||
    (Number.isInteger(deskCountNumber) &&
      deskCountNumber >= 0 &&
      Number.isInteger(chairCountNumber) &&
      chairCountNumber >= 0 &&
      capacityNumber >= 1)
  const amenityChoices = forOrgs ? [...AMENITIES] : INDIVIDUAL_AMENITIES
  const countNumber = Number(count)
  const startNumber = Number(start)
  // Rooms are booked by the day; desks and seats can be booked by hour, day or month
  const periods: readonly Period[] = forOrgs ? ['hour', 'day'] : PERIODS
  const priceNumbers = Object.fromEntries(
    periods.map((p) => [p, prices[p].trim() === '' ? undefined : Number(prices[p])]),
  ) as SpaceInput['prices']
  const pricesValid = periods.every((p) => {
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
  const hoursValid = !forOrgs || (opensAt !== '' && closesAt !== '' && opensAt < closesAt)
  const toMinutes = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5))
  const openSpan = forOrgs && hoursValid ? (toMinutes(closesAt) - toMinutes(opensAt)) / 60 : 0
  const minHoursNumber = minHours.trim() === '' ? null : Number(minHours)
  const minHoursValid =
    !forOrgs ||
    minHoursNumber === null ||
    (Number.isInteger(minHoursNumber) && minHoursNumber >= 1 && minHoursNumber <= openSpan)
  // A room must have an hourly price; the full-day price is optional and can never be below one hour
  const roomPriceValid =
    !forOrgs ||
    (priceNumbers.hour !== undefined && (priceNumbers.day === undefined || priceNumbers.day >= priceNumbers.hour))
  // What one day costs for a number of hours: hours x hourly price, never more than the full-day price
  const dayCost = (hours: number) => Math.min(hours * (priceNumbers.hour ?? 0), priceNumbers.day ?? Infinity)
  const exampleHours = Math.max(Math.min(4, openSpan), minHoursNumber ?? 0)
  const showExample = forOrgs && hoursValid && pricesValid && priceNumbers.hour !== undefined && roomPriceValid
  const valid =
    name.trim() !== '' &&
    seatingValid &&
    pricesValid &&
    severalValid &&
    hoursValid &&
    minHoursValid &&
    roomPriceValid

  const names = several
    ? Array.from({ length: countNumber }, (_, i) => `${name.trim()} ${startNumber + i}`)
    : [name.trim()]

  const save = useMutation({
    mutationFn: async () => {
      const uploaded = await uploadSpaceImages(newFiles)
      const input: SpaceInput = {
        kind,
        seat_type: forOrgs ? null : seatType,
        name: name.trim(),
        parent_id: forOrgs ? null : parentId,
        capacity: capacityNumber,
        desk_count: deskCountNumber,
        chair_count: chairCountNumber,
        active,
        amenities: amenities.filter((a) => amenityChoices.includes(a)),
        images: [...keptImages, ...uploaded],
        opens_at: forOrgs ? opensAt : null,
        closes_at: forOrgs ? closesAt : null,
        min_hours_per_day: forOrgs ? minHoursNumber : null,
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

            {forOrgs ? (
              <Field>
                <FieldLabel>{t('admin.spaces.kind')}</FieldLabel>
                <Select value={kind} onValueChange={(v) => setKind(v as SpaceKind)}>
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {GROUP_KINDS.org.map((k) => (
                      <SelectItem key={k} value={k}>
                        {t(`admin.spaces.kinds.${k}`)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </Field>
            ) : (
              <Field>
                <FieldLabel>{t('admin.spaces.seatType')}</FieldLabel>
                <Select value={seatType} onValueChange={(v) => setSeatType(v as SeatType)}>
                  <SelectTrigger className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {SEAT_TYPES.map((st) => (
                      <SelectItem key={st} value={st}>
                        {t(`admin.spaces.seatTypes.${st}`)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FieldDescription>{t(`admin.spaces.seatTypesHelp.${seatType}`)}</FieldDescription>
              </Field>
            )}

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

            {/* Rooms: desks and seats individuals can use, fixed by the admin for each room */}
            {forOrgs && (
              <FieldSet>
                <FieldLegend variant="label">{t('admin.spaces.seating')}</FieldLegend>
                <FieldDescription>{t('admin.spaces.seatingHelp')}</FieldDescription>
                <div className="grid grid-cols-2 gap-3">
                  <Field>
                    <FieldLabel htmlFor="space-desks">{t('admin.spaces.deskCount')}</FieldLabel>
                    <Input
                      id="space-desks"
                      type="number"
                      min={0}
                      dir="ltr"
                      value={deskCount}
                      onChange={(e) => setDeskCount(e.target.value)}
                    />
                    <FieldDescription>{t('admin.spaces.deskCountHelp')}</FieldDescription>
                  </Field>
                  <Field>
                    <FieldLabel htmlFor="space-chairs">{t('admin.spaces.chairCount')}</FieldLabel>
                    <Input
                      id="space-chairs"
                      type="number"
                      min={0}
                      dir="ltr"
                      value={chairCount}
                      onChange={(e) => setChairCount(e.target.value)}
                    />
                    <FieldDescription>{t('admin.spaces.chairCountHelp')}</FieldDescription>
                  </Field>
                </div>
                {seatingValid ? (
                  <FieldDescription className="font-medium text-foreground">
                    {t('admin.spaces.capacityTotal', { count: capacityNumber })}
                  </FieldDescription>
                ) : (
                  <FieldDescription className="text-destructive">{t('admin.spaces.seatingInvalid')}</FieldDescription>
                )}
              </FieldSet>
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

            {/* What the space offers: equipment and extras like Wi-Fi or a coffee break */}
            {
              <FieldSet>
                <FieldLegend variant="label">{t('admin.spaces.amenities')}</FieldLegend>
                <FieldDescription>{t(`admin.spaces.amenitiesHelp.${group}`)}</FieldDescription>
                <div className="grid grid-cols-2 gap-2">
                  {amenityChoices.map((key) => (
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
            }

            {/* Rooms: open from hour to hour */}
            {forOrgs && (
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
                    <FieldDescription className="text-destructive">
                      {t('admin.spaces.minHoursInvalid')}
                    </FieldDescription>
                  )}
                </Field>
              </FieldSet>
            )}

            <FieldSet>
              <FieldLegend variant="label">{t('admin.spaces.prices')}</FieldLegend>
              <FieldDescription>
                {t(forOrgs ? 'admin.spaces.pricesHelpOrg' : 'admin.spaces.pricesHelp')}
              </FieldDescription>
              <div className={forOrgs ? 'grid grid-cols-2 gap-3' : 'grid grid-cols-3 gap-3'}>
                {periods.map((p) => (
                  <Field key={p}>
                    <FieldLabel htmlFor={`price-${p}`}>
                      {t(forOrgs && p === 'day' ? 'admin.spaces.dayCap' : `admin.spaces.per.${p}`)}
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
              {forOrgs && !roomPriceValid && (
                <FieldDescription className="text-destructive">{t('admin.spaces.roomPriceInvalid')}</FieldDescription>
              )}
              <FieldDescription>{t('admin.spaces.currency')}</FieldDescription>
              {showExample && (
                <div className="space-y-1 rounded-lg border bg-muted/40 p-3 text-sm">
                  <p className="font-medium">{t('admin.spaces.exampleTitle')}</p>
                  <p>
                    {t('admin.spaces.example', {
                      days: 5,
                      hours: exampleHours,
                      total: 5 * dayCost(exampleHours),
                    })}
                  </p>
                  <p>
                    {t('admin.spaces.exampleFull', {
                      days: 5,
                      hours: openSpan,
                      total: 5 * dayCost(openSpan),
                    })}
                  </p>
                </div>
              )}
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
