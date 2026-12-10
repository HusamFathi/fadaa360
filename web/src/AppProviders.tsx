import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { ThemeProvider } from 'next-themes'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { DirectionProvider } from '@/components/ui/direction'
import { Toaster } from '@/components/ui/sonner'
import { TooltipProvider } from '@/components/ui/tooltip'
import { AuthProvider } from '@/lib/auth'

const queryClient = new QueryClient()

// Everything the pages need: data cache, login state, and the text direction for shadcn components
export function AppProviders({ children }: { children: ReactNode }) {
  const { i18n } = useTranslation()
  return (
    <ThemeProvider
      attribute="data-theme"
      themes={['light', 'dark']}
      value={{ light: 'tanmia-light', dark: 'tanmia-dark' }}
      defaultTheme="system"
      storageKey="tanmia-theme"
      enableSystem
    >
      <QueryClientProvider client={queryClient}>
        <DirectionProvider dir={i18n.language === 'ar' ? 'rtl' : 'ltr'}>
          <TooltipProvider>
            <AuthProvider>{children}</AuthProvider>
            <Toaster position="top-center" dir={i18n.language === 'ar' ? 'rtl' : 'ltr'} />
          </TooltipProvider>
        </DirectionProvider>
      </QueryClientProvider>
    </ThemeProvider>
  )
}
