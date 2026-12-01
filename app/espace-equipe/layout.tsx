import '../cinema.css'
import '../cinema-chrome.css'
import '../cinema-fixes.css'
import './espace.css'

import type { Metadata } from 'next'
import { ClerkSalonProvider } from '@/components/auth/clerk-salon-provider'
import { ThemeLogo } from '@/components/theme-logo'
import { ChoixLangue } from '@/components/i18n/langue'
import { ThemeToggle } from '@/components/theme-toggle'
import { getT } from '@/lib/i18n/serveur'

export const metadata: Metadata = {
  robots: { index: false, follow: false },
}

// Gabarit volontairement minimal : cet espace est servi sur le sous-domaine du
// salon, où les pages du site public (Services, Suivi…) n'existent pas.
// Même langage visuel que le site : un plateau sombre, un cône de lumière, un cadre de viseur.
export default async function EspaceSalonLayout({ children }: { children: React.ReactNode }) {
  const t = await getT()
  return (
    <ClerkSalonProvider>
    <div className="mc es">
      <div className="es-light" aria-hidden="true" />
      <div className="es-vf tl" aria-hidden="true" />
      <div className="es-vf tr" aria-hidden="true" />
      <div className="es-vf bl" aria-hidden="true" />
      <div className="es-vf br" aria-hidden="true" />
      <header className="es-top">
        <ThemeLogo priority />
        <span className="es-tag">{t('Espace salon')}</span>
        <ChoixLangue />
        <ThemeToggle />
      </header>
      {children}
      <div className="h-grain" aria-hidden="true" />
    </div>
    </ClerkSalonProvider>
  )
}
