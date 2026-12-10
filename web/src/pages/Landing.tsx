import { ArrowRight } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import logo from '@/assets/tanmia360-logo.jpg'
import community from '@/assets/landing/community.jpg'
import discussion from '@/assets/landing/discussion.jpg'
import skills from '@/assets/landing/skills.jpg'
import workshop from '@/assets/landing/workshop.jpg'
import { SpacePricing } from '@/components/landing/SpacePricing'
import { LangToggle } from '@/components/LangToggle'
import { ThemeToggle } from '@/components/ThemeToggle'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { InteractiveImageAccordion } from '@/components/ui/interactive-image-accordion'

const YEAR = new Date().getFullYear()

// The root page of the site: introduces the organization to visitors
export default function Landing() {
  const { t } = useTranslation()

  const photos = [
    { id: 'workshop', title: t('landing.captions.workshop'), imageUrl: workshop, imagePosition: '55% 50%' },
    { id: 'community', title: t('landing.captions.community'), imageUrl: community, imagePosition: '45% 50%' },
    { id: 'skills', title: t('landing.captions.skills'), imageUrl: skills, imagePosition: '50% 50%' },
    { id: 'discussion', title: t('landing.captions.discussion'), imageUrl: discussion, imagePosition: '55% 50%' },
  ]

  return (
    <div className="flex min-h-svh flex-col">
      <header className="container mx-auto flex items-center justify-between gap-4 px-4 py-4">
        <Link to="/" className="flex items-center gap-3">
          <img src={logo} alt="" className="size-10 rounded-xl" />
          <span className="text-lg font-bold tracking-tight">{t('app.name')}</span>
        </Link>
        <div className="flex items-center gap-1">
          <ThemeToggle />
          <LangToggle />
          <Button variant="ghost" size="lg" asChild>
            <Link to="/login">{t('landing.signIn')}</Link>
          </Button>
          <Button size="lg" className="max-sm:hidden" asChild>
            <Link to="/signup">{t('landing.bookNow')}</Link>
          </Button>
        </div>
      </header>

      <main className="container mx-auto flex-1 px-4 py-10 md:py-16">
        <section className="grid items-center gap-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:gap-14">
          <div className="text-center lg:text-start">
            <Badge variant="secondary" className="mb-5">
              {t('landing.badge')}
            </Badge>
            <h1 className="text-4xl font-bold leading-tight tracking-tight text-balance md:text-5xl">
              {t('landing.title')}
            </h1>
            <p className="mx-auto mt-5 max-w-xl text-lg leading-relaxed text-muted-foreground lg:mx-0">
              {t('landing.body')}
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-3 lg:justify-start">
              <Button size="lg" className="h-11 px-5 text-base" asChild>
                <Link to="/signup">
                  {t('landing.bookNow')}
                  <ArrowRight data-icon="inline-end" className="rtl:rotate-180" />
                </Link>
              </Button>
            </div>
          </div>

          <div role="group" aria-label={t('landing.gallery')}>
            <InteractiveImageAccordion items={photos} defaultIndex={0} />
          </div>
        </section>

        <SpacePricing />
      </main>

      <footer className="container mx-auto px-4 py-6 text-center text-sm text-muted-foreground">
        {t('landing.footer', { year: YEAR })}
      </footer>
    </div>
  )
}
