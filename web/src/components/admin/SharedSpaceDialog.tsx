import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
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
import { createSharedSpace, type SharedSpace, type SharedSpaceInput, updateSharedSpace } from '@/lib/sharedSpaces'
import {
  floorKey,
  MAX_FLOOR,
  MIN_FLOOR,
  PERIODS,
  removeUnusedImages,
  SEAT_TYPES,
  SHARED_SPACE_AMENITIES,
  type Period,
  type SeatType,
  uploadSpaceImages,
} from '@/lib/spaces'

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  // null = adding a new shared space
  sharedSpace: SharedSpace | null
}

// Add or edit a shared space: a named group of seats that individual people can book.
export function SharedSpaceDialog({ open, onOpenChange, sharedSpace }: Props) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const editing = sharedSpace !== null

  const [name, setName] = useState(sharedSpace?.name ?? '')
  const [floor, setFloor] = useState(String(sharedSpace?.floor ?? 0))
  const [active, setActive] = useState(sharedSpace?.active ?? true)
  // Off until the team is ready: the space shows as "booking soon"
  const [bookingOpen, setBookingOpen] = useState(sharedSpace?.booking_open ?? false)
  const [keptImages, setKeptImages] = useState<string[]>(sharedSpace?.images ?? [])
  const [newFiles, setNewFiles] = useState<File[]>([])
  // One seat type and how many seats of it (for several types, add several shared spaces)
  const [seatType, setSeatType] = useState<SeatType>(sharedSpace?.seat_type ?? 'desk')
  const [seatCount, setSeatCount] = useState(String(sharedSpace?.seat_count ?? ''))
  const [amenities, setAmenities] = useState<string[]>(sharedSpace?.amenities ?? [])
  const [opensAt, setOpensAt] = useState(sharedSpace?.opens_at ?? '09:00')
  const [closesAt, setClosesAt] = useState(sharedSpace?.closes_at ?? '17:00')
  // One price for every seat, whatever its type
  const [prices, setPrices] = useState<Record<Period, string>>({
    hour: String(sharedSpace?.prices.hour ?? ''),
    day: String(sharedSpace?.prices.day ?? ''),
    month: String(sharedSpace?.prices.month ?? ''),
  })
  const [error, setError] = useState<string | null>(null)

  const floorNumber = Number(floor)
  const floorValid = Number.isInteger(floorNumber) && floorNumber >= MIN_FLOOR && floorNumber <= MAX_FLOOR
  const countNumber = Number(seatCount)
  const countValid = seatCount.trim() !== '' && Number.isInteger(countNumber) && countNumber >= 1
  const hoursValid = opensAt !== '' && closesAt !== '' && opensAt < closesAt
  const toggleAmenity = (key: string, on: boolean) =>
    setAmenities((cur) => (on ? [...cur, key] : cur.filter((a) => a !== key)))
  const priceNumbers = Object.fromEntries(
    PERIODS.map((p) => [p, prices[p].trim() === '' ? undefined : Number(prices[p])]),
  ) as Partial<Record<Period, number>>
  const pricesValid = PERIODS.every((p) => {
    const v = priceNumbers[p]
    return v === undefined || (Number.isFinite(v) && v >= 0)
  })
  const valid = name.trim() !== '' && floorValid && countValid && hoursValid && pricesValid
  const floorWords = (() => {
    const f = floorKey(floorNumber)
    return t(f.key, { n: f.n })
  })()

  const save = useMutation({
    mutationFn: async () => {
      const uploaded = await uploadSpaceImages(newFiles)
      const input: SharedSpaceInput = {
        name: name.trim(),
        floor: floorNumber,
        images: [...keptImages, ...uploaded],
        active,
        booking_open: bookingOpen,
        seat_type: seatType,
        seat_count: countNumber,
        amenities,
        opens_at: opensAt,
        closes_at: closesAt,
        prices: priceNumbers,
      }
      try {
        if (sharedSpace) await updateSharedSpace(sharedSpace.id, input)
        else await createSharedSpace(input)
      } catch (e) {
        await removeUnusedImages(uploaded)
        throw e
      }
      if (sharedSpace) await removeUnusedImages(sharedSpace.images.filter((p) => !keptImages.includes(p)))
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['shared_spaces'] })
      void queryClient.invalidateQueries({ queryKey: ['spaces'] })
      onOpenChange(false)
    },
    onError: () => setError('admin.shared.error.save'),
  })

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] grid-rows-[auto_minmax(0,1fr)_auto] sm:max-w-2xl">
        <DialogHeader className="pe-8">
          <DialogTitle>{t(editing ? 'admin.shared.editTitle' : 'admin.shared.addTitle')}</DialogTitle>
          <DialogDescription>{t('admin.shared.formHelp')}</DialogDescription>
          <Badge variant="outline" className="w-fit">
            {t('admin.spaces.audience.individual')}
          </Badge>
        </DialogHeader>

        <form
          id="shared-space-form"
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
              <FieldLabel htmlFor="shared-name">{t('admin.shared.name')}</FieldLabel>
              <Input id="shared-name" value={name} onChange={(e) => setName(e.target.value)} />
            </Field>

            <Field>
              <FieldLabel htmlFor="shared-floor">{t('admin.spaces.floor')}</FieldLabel>
              <Input
                id="shared-floor"
                type="number"
                min={MIN_FLOOR}
                max={MAX_FLOOR}
                dir="ltr"
                value={floor}
                onChange={(e) => setFloor(e.target.value)}
              />
              <FieldDescription className={floorValid ? undefined : 'text-destructive'}>
                {floorValid
                  ? `${floorWords} · ${t('admin.shared.floorHelp')}`
                  : t('admin.spaces.floorInvalid', { min: MIN_FLOOR, max: MAX_FLOOR })}
              </FieldDescription>
            </Field>

            <FieldSet>
              <FieldLegend variant="label">{t('admin.shared.seating')}</FieldLegend>
              <FieldDescription>{t('admin.shared.seatingHelp')}</FieldDescription>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field>
                  <FieldLabel htmlFor="shared-seat-type">{t('admin.shared.seatType')}</FieldLabel>
                  <Select value={seatType} onValueChange={(v) => setSeatType(v as SeatType)}>
                    <SelectTrigger id="shared-seat-type" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {SEAT_TYPES.map((k) => (
                        <SelectItem key={k} value={k}>
                          {t(`admin.spaces.seatTypes.${k}`)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <FieldDescription>{t(`admin.spaces.seatTypesHelp.${seatType}`)}</FieldDescription>
                </Field>
                <Field>
                  <FieldLabel htmlFor="shared-seat-count">{t('admin.shared.seatCount')}</FieldLabel>
                  <Input
                    id="shared-seat-count"
                    type="number"
                    min={1}
                    dir="ltr"
                    value={seatCount}
                    onChange={(e) => setSeatCount(e.target.value)}
                  />
                  {!countValid && (
                    <FieldDescription className="text-destructive">
                      {t('admin.shared.seatCountInvalid')}
                    </FieldDescription>
                  )}
                </Field>
              </div>
            </FieldSet>

            <SpaceImages
              kept={keptImages}
              files={newFiles}
              max={8}
              onChange={({ kept, files }) => {
                setKeptImages(kept)
                setNewFiles(files)
              }}
              onProblem={setError}
            />

            <FieldSet>
              <FieldLegend variant="label">{t('admin.spaces.amenities')}</FieldLegend>
              <FieldDescription>{t('admin.spaces.amenitiesHelp.individual')}</FieldDescription>
              <div className="grid grid-cols-2 gap-2">
                {SHARED_SPACE_AMENITIES.map((key) => (
                  <div key={key} className="flex items-center gap-2">
                    <Checkbox
                      id={`shared-amenity-${key}`}
                      checked={amenities.includes(key)}
                      onCheckedChange={(v) => toggleAmenity(key, v === true)}
                    />
                    <Label htmlFor={`shared-amenity-${key}`}>{t(`admin.spaces.amenity.${key}`)}</Label>
                  </div>
                ))}
              </div>
            </FieldSet>

            <FieldSet>
              <FieldLegend variant="label">{t('admin.spaces.hours')}</FieldLegend>
              <div className="grid grid-cols-2 gap-3">
                <Field>
                  <FieldLabel htmlFor="shared-opens">{t('admin.spaces.opensAt')}</FieldLabel>
                  <Input
                    id="shared-opens"
                    type="time"
                    dir="ltr"
                    value={opensAt}
                    onChange={(e) => setOpensAt(e.target.value)}
                  />
                </Field>
                <Field>
                  <FieldLabel htmlFor="shared-closes">{t('admin.spaces.closesAt')}</FieldLabel>
                  <Input
                    id="shared-closes"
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
              <FieldDescription>{t('admin.shared.hoursHelp')}</FieldDescription>
            </FieldSet>

            <FieldSet>
              <FieldLegend variant="label">{t('admin.spaces.prices')}</FieldLegend>
              <FieldDescription>{t('admin.shared.pricesHelp')}</FieldDescription>
              <div className="grid grid-cols-3 gap-3">
                {PERIODS.map((p) => (
                  <Field key={p}>
                    <FieldLabel htmlFor={`shared-price-${p}`}>
                      {t('admin.spaces.withCurrency', { label: t(`admin.spaces.per.${p}`) })}
                    </FieldLabel>
                    <Input
                      id={`shared-price-${p}`}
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
              <Switch id="shared-active" checked={active} onCheckedChange={setActive} />
              <FieldLabel htmlFor="shared-active">{t('admin.shared.activeLabel')}</FieldLabel>
            </Field>
            <Field orientation="horizontal">
              <Switch id="shared-booking-open" checked={bookingOpen} onCheckedChange={setBookingOpen} />
              <div className="space-y-0.5">
                <FieldLabel htmlFor="shared-booking-open">{t('admin.shared.bookingOpenLabel')}</FieldLabel>
                <FieldDescription>{t('admin.shared.bookingOpenHelp')}</FieldDescription>
              </div>
            </Field>
          </FieldGroup>
        </form>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {t('admin.staff.cancel')}
          </Button>
          <Button type="submit" form="shared-space-form" disabled={!valid || save.isPending}>
            {save.isPending ? t('admin.staff.creating') : t('admin.spaces.save')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
