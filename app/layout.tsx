import type { Metadata, Viewport } from 'next'
import { connection } from 'next/server'
import { Cairo, Cormorant_Garamond, Manrope } from 'next/font/google'
import './globals.css'
import './theme.css'
import './arabe.css'
import { LangueProvider } from '@/components/i18n/langue'
import { ThemeSync } from '@/components/theme-toggle'
import { sensEcriture } from '@/lib/i18n'
import { dictionnaire, getLangue, getT } from '@/lib/i18n/serveur'

const manrope = Manrope({ subsets: ['latin'], variable: '--font-manrope' })
// Italique chargé pour les citations et le bandeau défilant du site public.
const cormorant = Cormorant_Garamond({ subsets: ['latin'], style: ['normal', 'italic'], variable: '--font-cormorant' })
// Police des textes arabes (les caractères latins restent en Manrope) ; chargée seulement si une page l'utilise.
const cairo = Cairo({ subsets: ['arabic'], variable: '--font-arabe', preload: false })

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT()
  return {
    title: {
      default: t('Maitre Coif — Salon de coiffure & barbier'),
      template: '%s — Maitre Coif',
    },
    description: t('Réservez votre rendez-vous en ligne chez Maitre Coif, salon de coiffure & barbier à Sfax.'),
    generator: 'v0.app',
  }
}

export const viewport: Viewport = {
  colorScheme: 'dark light',
  themeColor: '#0A0A0A',
}

const THEME_SCRIPT = `try{var t=localStorage.getItem('mc-theme');document.documentElement.dataset.theme=t==='light'?'light':'dark'}catch(e){}`

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  // Hébergement sur un serveur dédié (Docker) : l'image est construite sans accès à la base de production,
  // donc aucune page ne doit être pré-rendue avec des données figées au moment du build. RENDER_DYNAMIC=1
  // (défini à la construction et à l'exécution de l'image) les rend à chaque requête. En développement local,
  // la variable n'existe pas et les pages gardent leur régénération périodique.
  if (process.env.RENDER_DYNAMIC === '1') await connection()
  const langue = await getLangue()

  return (
    <html lang={langue} dir={sensEcriture(langue)} className="bg-background" data-theme="dark" suppressHydrationWarning>
      <head>
        {/* Applique le thème choisi avant le premier affichage (sombre par défaut). */}
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className={`${manrope.variable} ${cormorant.variable} ${cairo.variable}`}>
        <ThemeSync />
        <LangueProvider langue={langue} dico={dictionnaire(langue)}>
          {children}
        </LangueProvider>
      </body>
    </html>
  )
}
