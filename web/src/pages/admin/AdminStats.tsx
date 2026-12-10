import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Field, FieldDescription, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { formatNumber } from '@/lib/format'
import { listSiteStats, STAT_LABEL, type SiteStat, type StatKey, updateSiteStat } from '@/lib/siteStats'

// Whole numbers only; empty or negative is not accepted
const isValid = (text: string) => /^\d{1,9}$/.test(text.trim())

function StatsForm({ stats }: { stats: SiteStat[] }) {
  const { t, i18n } = useTranslation()
  const queryClient = useQueryClient()
  // What the person is typing, as text, so an empty box is possible while editing
  const [draft, setDraft] = useState<Record<string, string>>(() =>
    Object.fromEntries(stats.map((s) => [s.key, String(s.value)])),
  )
  const [error, setError] = useState<string | null>(null)

  const changed = stats.filter((s) => draft[s.key]?.trim() !== String(s.value))
  const allValid = stats.every((s) => isValid(draft[s.key] ?? ''))

  const save = useMutation({
    mutationFn: () => Promise.all(changed.map((s) => updateSiteStat(s.key as StatKey, Number(draft[s.key]!.trim())))),
    onSuccess: async () => {
      setError(null)
      await queryClient.invalidateQueries({ queryKey: ['site-stats'] })
      toast.success(t('admin.stats.saved'))
    },
    onError: () => setError('admin.stats.error.save'),
  })

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        if (allValid && changed.length > 0) save.mutate()
      }}
      className="space-y-4"
    >
      {error && (
        <Alert variant="destructive">
          <AlertDescription>{t(error)}</AlertDescription>
        </Alert>
      )}

      <Card>
        <CardHeader>
          <CardTitle>{t('admin.stats.cardTitle')}</CardTitle>
          <CardDescription>{t('admin.stats.help')}</CardDescription>
        </CardHeader>
        <CardContent>
          <FieldGroup className="grid gap-5 sm:grid-cols-2">
            {stats.map((s) => {
              const text = draft[s.key] ?? ''
              const valid = isValid(text)
              return (
                <Field key={s.key} data-invalid={!valid}>
                  <FieldLabel htmlFor={`stat-${s.key}`}>{t(`landing.impact.${STAT_LABEL[s.key]}`)}</FieldLabel>
                  <Input
                    id={`stat-${s.key}`}
                    dir="ltr"
                    inputMode="numeric"
                    autoComplete="off"
                    value={text}
                    aria-invalid={!valid}
                    onChange={(e) => setDraft((d) => ({ ...d, [s.key]: e.target.value }))}
                  />
                  <FieldDescription>
                    {valid
                      ? t('admin.stats.preview', { value: formatNumber(Number(text.trim()), i18n.language) })
                      : t('admin.stats.invalid')}
                  </FieldDescription>
                </Field>
              )
            })}
          </FieldGroup>
        </CardContent>
      </Card>

      <Button type="submit" disabled={!allValid || changed.length === 0 || save.isPending}>
        {t('admin.stats.save')}
      </Button>
    </form>
  )
}

// The impact numbers shown on the public landing page. They are the organization's own figures
// (training hours, projects, people reached), so an admin types them here.
export default function AdminStats() {
  const { t } = useTranslation()
  const list = useQuery({ queryKey: ['site-stats'], queryFn: listSiteStats })

  return (
    <div className="max-w-3xl space-y-6">
      <h1 className="text-2xl font-bold">{t('admin.stats.title')}</h1>

      {list.isError && (
        <Alert variant="destructive">
          <AlertDescription>{t('admin.stats.error.load')}</AlertDescription>
        </Alert>
      )}
      {list.isPending && <Skeleton className="h-72 rounded-xl" />}
      {list.isSuccess && <StatsForm stats={list.data} />}
    </div>
  )
}
