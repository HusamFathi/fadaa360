import { Mail, MapPin, Phone } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import logo from '@/assets/tanmia360-logo.jpg'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'

const YEAR = new Date().getFullYear()

// Contact details of Tanmia 360 (from tanmia360.org)
const PHONE = { href: 'tel:+218918666360', text: '+218 91 866 6360' }
const EMAIL = 'info@tanmia360.org'

// Brand names are the same in every language
const SOCIALS = [
  { name: 'Facebook', href: 'https://www.facebook.com/Tanmia360' },
  { name: 'Instagram', href: 'https://instagram.com/tanmia360' },
  { name: 'X', href: 'https://twitter.com/tanmia360' },
  { name: 'LinkedIn', href: 'https://www.linkedin.com/company/18822672' },
]

const linkClass =
  'rounded-sm text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring'

// The bottom of the landing page: who we are, where to go next, how to reach us
export function LandingFooter() {
  const { t } = useTranslation()

  return (
    <footer className="border-t bg-muted/40">
      <div className="container mx-auto px-4 py-10 md:py-12">
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_minmax(0,1.6fr)_minmax(0,1fr)] lg:gap-10">
          <div className="space-y-4">
            <Link to="/" className="inline-flex items-center gap-3">
              <img src={logo} alt="" className="size-10 rounded-xl" />
              <span className="text-lg font-bold tracking-tight">{t('app.name')}</span>
            </Link>
            <p className="max-w-sm leading-relaxed text-muted-foreground">{t('landing.footer.tagline')}</p>
          </div>

          <nav aria-labelledby="footer-explore">
            <h2 id="footer-explore" className="mb-3 text-sm font-semibold">
              {t('landing.footer.explore')}
            </h2>
            <ul className="-ms-3 flex flex-col items-start gap-1">
              <li>
                <Button variant="link" className="text-muted-foreground" asChild>
                  <a href="#pricing">{t('landing.footer.spaces')}</a>
                </Button>
              </li>
              <li>
                <Button variant="link" className="text-muted-foreground" asChild>
                  <Link to="/signup">{t('landing.bookNow')}</Link>
                </Button>
              </li>
              <li>
                <Button variant="link" className="text-muted-foreground" asChild>
                  <Link to="/login">{t('landing.signIn')}</Link>
                </Button>
              </li>
            </ul>
          </nav>

          <div>
            <h2 className="mb-3 text-sm font-semibold">{t('landing.footer.contact')}</h2>
            <ul className="space-y-3 text-muted-foreground">
              <li className="flex items-start gap-2">
                <MapPin className="mt-1 size-4 shrink-0" aria-hidden />
                <address className="not-italic">{t('landing.footer.address')}</address>
              </li>
              <li className="flex items-center gap-2">
                <Phone className="size-4 shrink-0" aria-hidden />
                <a href={PHONE.href} className={linkClass} dir="ltr">
                  {PHONE.text}
                </a>
              </li>
              <li className="flex items-center gap-2">
                <Mail className="size-4 shrink-0" aria-hidden />
                <a href={`mailto:${EMAIL}`} className={linkClass}>
                  {EMAIL}
                </a>
              </li>
            </ul>
          </div>

          <nav aria-labelledby="footer-follow">
            <h2 id="footer-follow" className="mb-3 text-sm font-semibold">
              {t('landing.footer.follow')}
            </h2>
            <ul className="-ms-3 flex flex-col items-start gap-1">
              {SOCIALS.map((s) => (
                <li key={s.name}>
                  <Button variant="link" className="text-muted-foreground" asChild>
                    <a href={s.href} target="_blank" rel="noopener noreferrer">
                      {s.name}
                    </a>
                  </Button>
                </li>
              ))}
            </ul>
          </nav>
        </div>

        <Separator className="my-8" />

        <p className="text-center text-sm text-muted-foreground md:text-start">
          {t('landing.footer.rights', { year: YEAR })}
        </p>
      </div>
    </footer>
  )
}
