import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { formatNumber } from '@/lib/format'
import { listSiteStats, STAT_LABEL } from '@/lib/siteStats'

// A strip of numbers that shows what the organization has done since 2018.
// The figures come from the database: an admin edits them on the Statistics page.
export function ImpactStats() {
  const { t, i18n } = useTranslation()
  const stats = useQuery({ queryKey: ['site-stats'], queryFn: listSiteStats, staleTime: 5 * 60_000 })

  // Nothing to show (not loaded, or all left at zero): leave the whole section out
  const items = (stats.data ?? []).filter((s) => s.value > 0)
  if (!stats.isPending && items.length === 0) return null

  return (
    <section className="mt-16 md:mt-24" aria-labelledby="impact-title">
      <div className="text-center">
        <h2 id="impact-title" className="text-3xl font-bold tracking-tight md:text-4xl">
          {t('landing.impact.title')}
        </h2>
        <p className="mx-auto mt-3 max-w-2xl text-lg text-muted-foreground">{t('landing.impact.subtitle')}</p>
      </div>
      {stats.isPending ? (
        <div className="mt-8 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-5">
          {Array.from({ length: 5 }, (_, i) => (
            <Skeleton key={i} className="h-[6.5rem] rounded-xl" />
          ))}
        </div>
      ) : (
        <ul className="mt-8 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-5">
          {items.map((s) => (
            <li key={s.key} className="last:max-md:col-span-2">
              <Card className="h-full py-0">
                <CardContent className="p-5 text-center">
                  <p className="text-3xl font-bold tabular-nums text-primary md:text-4xl">
                    <bdi>{formatNumber(s.value, i18n.language)}+</bdi>
                  </p>
                  <p className="mt-1 text-sm text-muted-foreground">{t(`landing.impact.${STAT_LABEL[s.key]}`)}</p>
                </CardContent>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
