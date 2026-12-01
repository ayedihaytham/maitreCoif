import { StaffClerkForm } from '@/components/auth/staff-clerk-form'
import type { Metadata } from 'next'
import Link from 'next/link'

import { siteUrl } from '@/lib/salon-host'
import { getT } from '@/lib/i18n/serveur'

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT()
  return {
    title: t('Espace équipe'),
  }
}

export const dynamic = 'force-dynamic'

export default async function EspaceEquipePage() {
  const t = await getT()
  return (
    <main className="es-main">
      <div className="lbl">{t('Espace salon · Accès équipe')}</div>
      <h1>
        {t('Bienvenue dans')} <em>{t("l'espace salon.")}</em>
      </h1>
      <p className="es-lead">{t("Réservé aux coiffeurs et à l'administrateur du salon. L'accès se fait sur invitation.")}</p>
      <div className="es-card">
        {process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY ? (
          // Pas de lien « S'inscrire » : l'accès se fait uniquement sur invitation.
          <StaffClerkForm mode="sign-in" masquerInscription />
        ) : (
          <p className="es-lead">{t("L'authentification de l'équipe n'est pas configurée sur ce déploiement (clés Clerk manquantes).")}</p>
        )}
      </div>
      <Link href={siteUrl('/')} className="es-back">
        {t('Retour au site')}
      </Link>
    </main>
  )
}
