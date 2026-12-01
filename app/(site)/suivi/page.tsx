import type { Metadata } from 'next'

import { Cinema } from '@/components/site/cinema'
import { PageHero } from '@/components/site/page-hero'
import { SuiviLookup } from '@/components/reservation/suivi-lookup'
import { getT } from '@/lib/i18n/serveur'
import { n_ } from '@/lib/i18n'

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT()
  return {
    title: t('Suivi de réservation'),
    description: t('Retrouvez votre rendez-vous avec votre code de suivi.'),
  }
}

export default async function SuiviPage({ searchParams }: { searchParams: Promise<{ code?: string }> }) {
  const { code } = await searchParams

  return (
    <main>
      <Cinema hud={false} />
      <PageHero
        courte
        etiquette={n_('Suivi de réservation')}
        image="/maitre-coif-facade.jpg"
        lignes={[{ t: n_('Retrouvez') }, { t: n_('votre rendez-vous.'), or: true }]}
        texte={n_("Entrez le code de suivi reçu lors de la réservation : le statut de votre rendez-vous s'affiche aussitôt.")}
      />
      <div className="wrap sec">
        <SuiviLookup initialCode={code?.slice(0, 20) ?? ''} />
      </div>
    </main>
  )
}
