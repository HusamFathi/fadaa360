import { useTranslation } from 'react-i18next'
import { Field, FieldDescription, FieldLabel, FieldLegend, FieldSet } from '@/components/ui/field'
import { Input } from '@/components/ui/input'

type Props = {
  // Which seat kinds to count: rooms also have a plain chair, shared spaces do not
  kinds: readonly string[]
  values: Record<string, string>
  onChange: (kind: string, value: string) => void
  // Total of all counts, or null when a count is not a valid whole number
  total: number | null
}

// How many of each seat type a room or shared space has. The capacity is the total.
export function SeatCountsField({ kinds, values, onChange, total }: Props) {
  const { t } = useTranslation()
  return (
    <FieldSet>
      <FieldLegend variant="label">{t('admin.spaces.seating')}</FieldLegend>
      <FieldDescription>{t('admin.spaces.seatingHelp')}</FieldDescription>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {kinds.map((kind) => (
          <Field key={kind}>
            <FieldLabel htmlFor={`seat-${kind}`}>{t(`admin.spaces.seatTypes.${kind}`)}</FieldLabel>
            <Input
              id={`seat-${kind}`}
              type="number"
              min={0}
              dir="ltr"
              value={values[kind]}
              onChange={(e) => onChange(kind, e.target.value)}
            />
            <FieldDescription>{t(`admin.spaces.seatTypesHelp.${kind}`)}</FieldDescription>
          </Field>
        ))}
      </div>
      {total !== null && total >= 1 ? (
        <FieldDescription className="font-medium text-foreground">
          {t('admin.spaces.capacityTotal', { count: total })}
        </FieldDescription>
      ) : (
        <FieldDescription className="text-destructive">{t('admin.spaces.seatingInvalid')}</FieldDescription>
      )}
    </FieldSet>
  )
}
