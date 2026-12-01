'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { useClerk } from '@clerk/nextjs'
import { Activity, ArrowUpRight, BarChart3, CalendarOff, CalendarRange, Gift, Images, LogOut, Package, Scissors, ShoppingBag, Users } from 'lucide-react'

import { ChoixLangue, useLocale, useT } from '@/components/i18n/langue'
import { ThemeLogo } from '@/components/theme-logo'
import { n_ } from '@/lib/i18n'
import { ThemeToggle } from '@/components/theme-toggle'
import type { ProchainRdv } from '@/lib/prochain-rdv'
import { siteUrl } from '@/lib/salon-host'
import { cn } from '@/lib/utils'
import type { Role } from '@prisma/client'

const SECTIONS = [
  { titre: n_('Au quotidien'), liens: [{ href: '/planning', label: n_('Planning'), icon: CalendarRange, adminOnly: false }] },
  {
    titre: n_('Gestion'),
    liens: [
      { href: '/equipe', label: n_('Équipe'), icon: Users, adminOnly: true },
      { href: '/services', label: n_('Services'), icon: Scissors, adminOnly: true },
      { href: '/packs', label: n_('Packs'), icon: Gift, adminOnly: true },
      { href: '/galerie', label: n_('Galerie'), icon: Images, adminOnly: true },
      { href: '/fermetures', label: n_('Fermetures'), icon: CalendarOff, adminOnly: true },
    ],
  },
  {
    titre: n_('Boutique'),
    liens: [
      { href: '/produits', label: n_('Produits'), icon: Package, adminOnly: true },
      { href: '/commandes', label: n_('Réservations produits'), icon: ShoppingBag, adminOnly: true },
    ],
  },
  {
    titre: n_('Analyse'),
    liens: [
      { href: '/statistiques', label: n_('Statistiques'), icon: BarChart3, adminOnly: true },
      { href: '/analytique', label: n_('Analytique'), icon: Activity, adminOnly: true },
    ],
  },
]

const FUSEAU = 'Africa/Tunis'

/** Bloc « En direct » : heure du salon et prochain rendez-vous. */
function EnDirect({ prochain }: { prochain: ProchainRdv | null }) {
  const [maintenant, setMaintenant] = useState<Date | null>(null)
  const router = useRouter()
  const t = useT()
  const locale = useLocale()

  // Rendu initial neutre : l'heure n'existe que côté navigateur (pas de décalage d'hydratation).
  useEffect(() => {
    setMaintenant(new Date())
    const horloge = window.setInterval(() => setMaintenant(new Date()), 15_000)
    // Le prochain rendez-vous vient du serveur : on le rafraîchit toutes les 2 minutes.
    const donnees = window.setInterval(() => router.refresh(), 120_000)
    return () => {
      window.clearInterval(horloge)
      window.clearInterval(donnees)
    }
  }, [router])

  const heure = maintenant ? maintenant.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: FUSEAU }) : '--:--'
  const jour = maintenant ? maintenant.toLocaleDateString(locale, { weekday: 'short', day: 'numeric', month: 'short', timeZone: FUSEAU }) : ' '

  return (
    <div className="ad-today" role="group" aria-label={t('Heure du salon et prochain rendez-vous')}>
      <div className="k">
        <span>
          <i aria-hidden="true" />
          {t('En direct')}
        </span>
        <span suppressHydrationWarning>{jour}</span>
      </div>
      <div className="clock" suppressHydrationWarning>
        {heure}
      </div>
      <div className="nx">
        <small>{t('Prochain rendez-vous')}</small>
        {prochain ? (
          <>
            <b>
              {prochain.jour === "aujourd'hui" ? '' : `${prochain.jour} · `}
              {prochain.heure} · {prochain.client}
            </b>
            <span>
              {prochain.prestations}
              {prochain.coiffeur ? ` · ${prochain.coiffeur}` : ''}
            </span>
          </>
        ) : (
          <span>{t('Aucun rendez-vous à venir.')}</span>
        )}
      </div>
    </div>
  )
}

interface Props {
  role: Role
  nom: string
  prochain?: ProchainRdv | null
  /** Nombre de rendez-vous du jour (pastille sur « Planning »). */
  aujourdhui?: number
  /** Réservations de produits à préparer (pastille sur « Réservations produits »). */
  aPreparer?: number
  /** Fournie par le conteneur connecté à Clerk ; absente = bouton de déconnexion masqué. */
  onSignOut?: () => void
}

const initiales = (nom: string) =>
  nom
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((m) => m[0]?.toUpperCase())
    .join('') || 'É'

// Présentation seule (aucune dépendance à Clerk) : testable et prévisualisable sans compte.
export function AdminSidebar({ role, nom, prochain = null, aujourdhui = 0, aPreparer = 0, onSignOut }: Props) {
  const pathname = usePathname()
  const t = useT()
  const isAdmin = role === 'ADMIN'

  return (
    <aside className="ad-side" aria-label={t('Navigation du back-office')}>
      <Link className="ad-brand" href="/planning" aria-label={t('Maitre Coif, planning')}>
        <ThemeLogo priority />
        <span className="bt">
          <b>Maitre Coif</b>
          <small>{t('Espace salon')}</small>
        </span>
      </Link>

      <EnDirect prochain={prochain} />

      <nav className="ad-nav" aria-label={t('Sections')}>
        {SECTIONS.map((section) => {
          const liens = section.liens.filter((l) => !l.adminOnly || isAdmin)
          if (liens.length === 0) return null
          return (
            <div key={section.titre} className="grp">
              <div className="sec">{t(section.titre)}</div>
              {liens.map((link) => {
                const Icon = link.icon
                const actif = pathname.startsWith(link.href)
                return (
                  <Link key={link.href} href={link.href} className={cn(actif && 'on')} aria-current={actif ? 'page' : undefined} title={t(link.label)}>
                    <Icon aria-hidden="true" />
                    <span className="t">{t(link.label)}</span>
                    {link.href === '/planning' && aujourdhui > 0 && (
                      <span className="n">
                        <span aria-hidden="true">{aujourdhui}</span>
                        <span className="sr-only">{t("{n} rendez-vous aujourd'hui", { n: aujourdhui })}</span>
                      </span>
                    )}
                    {link.href === '/commandes' && aPreparer > 0 && (
                      <span className="n">
                        <span aria-hidden="true">{aPreparer}</span>
                        <span className="sr-only">{t(aPreparer > 1 ? '{n} réservations de produits à préparer' : '{n} réservation de produits à préparer', { n: aPreparer })}</span>
                      </span>
                    )}
                  </Link>
                )
              })}
            </div>
          )
        })}
      </nav>

      <div className="ad-user">
        <span className="av" aria-hidden="true">
          {initiales(nom)}
        </span>
        <div className="who">
          <b>{nom || t('Équipe')}</b>
          <small>{isAdmin ? t('Gérant') : t('Coiffeur')}</small>
        </div>
      </div>

      <div className="ad-tools">
        <ChoixLangue />
        <ThemeToggle libelle={t('Thème')} />
        <a href={siteUrl('/')} title={t('Retour au site')}>
          <ArrowUpRight aria-hidden="true" />
          <span>{t('Site')}</span>
        </a>
        {onSignOut && (
          <button type="button" onClick={onSignOut} title={t('Déconnexion')}>
            <LogOut aria-hidden="true" />
            <span>{t('Sortir')}</span>
          </button>
        )}
      </div>
    </aside>
  )
}

/** Version connectée : la déconnexion passe par Clerk. */
export function AdminSidebarClerk(props: Omit<Props, 'onSignOut'>) {
  const { signOut } = useClerk()
  return <AdminSidebar {...props} onSignOut={() => signOut({ redirectUrl: siteUrl('/') })} />
}
