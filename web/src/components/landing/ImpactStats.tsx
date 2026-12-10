import { useTranslation } from 'react-i18next'
import { Card, CardContent } from '@/components/ui/card'
import { formatNumber } from '@/lib/format'

// Figures published by Tanmia 360 on tanmia360.org (every one is "N or more")
const STATS = [
  { key: 'trainingHours', value: 6000 },
  { key: 'projects', value: 1700 },
  { key: 'registered', value: 3500 },
  { key: 'direct', value: 2000 },
  { key: 'indirect', value: 1000 },
] as const

// A strip of numbers that shows what the organization has done since 2018
export function ImpactStats() {
  const { t, i18n } = useTranslation()

  return (
    <section className="mt-16 md:mt-24" aria-labelledby="impact-title">
      <div className="text-center">
        <h2 id="impact-title" className="text-3xl font-bold tracking-tight md:text-4xl">
          {t('landing.impact.title')}
        </h2>
        <p className="mx-auto mt-3 max-w-2xl text-lg text-muted-foreground">{t('landing.impact.subtitle')}</p>
      </div>
      <ul className="mt-8 grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-5">
        {STATS.map((s) => (
          <li key={s.key} className="last:max-md:col-span-2">
            <Card className="h-full py-0">
              <CardContent className="p-5 text-center">
                <p className="text-3xl font-bold tabular-nums text-primary md:text-4xl">
                  <bdi>{formatNumber(s.value, i18n.language)}+</bdi>
                </p>
                <p className="mt-1 text-sm text-muted-foreground">{t(`landing.impact.${s.key}`)}</p>
              </CardContent>
            </Card>
          </li>
        ))}
      </ul>
    </section>
  )
}
