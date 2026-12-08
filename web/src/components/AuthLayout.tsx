import { ArrowLeft } from 'lucide-react'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { LangToggle } from '@/components/LangToggle'
import { Button } from '@/components/ui/button'
import { PortalBackdrop } from '@/components/ui/pro-sign-in-animation'
import logo from '@/assets/tanmia360-logo.jpg'

// Shared frame for the sign-in, sign-up, account and 2-step screens: animated backdrop, the logo,
// the form card, and a footer line
// `wide` is for the sign-in and sign-up cards, which are two columns from tablet width and bring their own logo
export function AuthLayout({ children, wide = false }: { children: ReactNode; wide?: boolean }) {
  const { t } = useTranslation()
  const rise = 'animate-[floo-rise_0.7s_ease-out_both] motion-reduce:animate-none'
  return (
    <PortalBackdrop className="flex flex-col">
      <header className="flex items-center justify-between p-4 text-white/85">
        <Button variant="ghost" size="sm" asChild>
          <Link to="/">
            <ArrowLeft className="rtl:rotate-180" />
            {t('auth.backHome')}
          </Link>
        </Button>
        <LangToggle />
      </header>

      <main className="grid flex-1 place-items-center px-4 py-6">
        <div className={wide ? 'w-full max-w-sm md:max-w-4xl' : 'w-full max-w-sm'}>
          {!wide && (
            <div className={`${rise} mb-6 flex flex-col items-center gap-3`}>
              <img src={logo} alt="Tanmia 360" className="size-20 rounded-2xl shadow-md" />
              <p className="text-lg font-semibold tracking-tight text-white">{t('app.name')}</p>
            </div>
          )}
          <div
            className={`${rise} [animation-delay:120ms] [&_[data-slot=card]]:bg-card/95 [&_[data-slot=card]]:backdrop-blur-md [&_[data-slot=card]]:shadow-2xl [&_[data-slot=card]]:shadow-black/40 text-foreground`}
          >
            {children}
          </div>
        </div>
      </main>

      <footer className="p-4 text-center text-xs text-white/60">{t('auth.footer')}</footer>
    </PortalBackdrop>
  )
}
