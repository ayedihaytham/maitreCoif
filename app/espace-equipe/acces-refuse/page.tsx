import type { Metadata } from 'next'

import { StaffSignOutButton } from '@/components/auth/staff-sign-out'
import { getT } from '@/lib/i18n/serveur'

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT()
  return {
    title: t('Accès refusé'),
  }
}

// Rendu à la demande : le bouton dépend de la session Clerk, absente au build.
export const dynamic = 'force-dynamic'

export default async function AccesRefusePage() {
  const t = await getT()
  return (
    <main className="es-main">
      <div className="lbl">{t('Espace salon · Accès équipe')}</div>
      <h1>
        {t('Accès')} <em>{t('refusé.')}</em>
      </h1>
      <p className="es-lead">
        {t("Ce compte est bien connecté, mais son adresse email n'est pas celle d'un membre actif de l'équipe. Demandez à l'administrateur du salon de vérifier votre fiche dans « Équipe », ou connectez-vous avec une autre adresse.")}
      </p>
      <div className="es-card">
        {process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY && (
          <StaffSignOutButton redirectUrl="/connexion" variant="outline" label={t('Changer de compte')} />
        )}
      </div>
    </main>
  )
}
