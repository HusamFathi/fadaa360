import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { formatNumber } from '@/lib/format'
import { getLandingStats, LANDING_STAT_LABEL, LANDING_STATS } from '@/lib/landingStats'

// A strip of numbers that shows what 360 Space does. They are counted by the database from the real
// records on every visit, so nobody has to keep them up to date.
export function ImpactStats() {
  const { t, i18n } = useTranslation()
  // No cache between visits: each new session asks the database again
  const stats = useQuery({ queryKey: ['landing-stats'], queryFn: getLandingStats, staleTime: 0, gcTime: 0 })

  // A number of zero says nothing yet: leave it out (and the whole section when there is nothing to show)
  const items = stats.data ? LANDING_STATS.filter((k) => stats.data[k] > 0) : []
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
          {items.map((k) => (
            <li key={k} className="last:max-md:col-span-2">
              <Card className="h-full py-0">
                <CardContent className="p-5 text-center">
                  <p className="text-3xl font-bold tabular-nums text-primary md:text-4xl">
                    {formatNumber(stats.data![k], i18n.language)}
                  </p>
                  <p className="mt-1 text-sm text-muted-foreground">{t(`landing.impact.${LANDING_STAT_LABEL[k]}`)}</p>
                </CardContent>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
