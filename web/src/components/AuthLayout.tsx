import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { LangToggle } from '@/components/LangToggle'
import logo from '@/assets/tanmia360-logo.jpg'

// Shared frame for the login and 2-step screens
export function AuthLayout({ children }: { children: ReactNode }) {
  const { t } = useTranslation()
  return (
    <div className="relative grid min-h-screen place-items-center bg-muted/40 p-4">
      <div className="absolute end-4 top-4">
        <LangToggle />
      </div>
      <div className="w-full max-w-sm">
        <div className="mb-6 flex flex-col items-center gap-3">
          <img src={logo} alt="Tanmia 360" className="size-20 rounded-2xl shadow-sm" />
          <p className="text-lg font-semibold tracking-tight">{t('app.name')}</p>
        </div>
        {children}
      </div>
    </div>
  )
}
