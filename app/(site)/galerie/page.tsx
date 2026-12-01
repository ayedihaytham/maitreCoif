import type { Metadata } from 'next'

import { Cinema } from '@/components/site/cinema'
import { GalerieGrille } from '@/components/site/galerie-grille'
import { PageHero } from '@/components/site/page-hero'
import { prisma } from '@/lib/prisma'
import { getT } from '@/lib/i18n/serveur'
import { n_ } from '@/lib/i18n'

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT()
  return {
    title: t('Galerie'),
    description: t('Les photos du salon Maitre Coif : le cadre, l’enseigne et nos réalisations.'),
  }
}

// Régénérée toutes les minutes : les photos ajoutées depuis le back-office apparaissent seules.
export const revalidate = 60

export default async function GaleriePage() {
  const t = await getT()
  // Seuls l'identifiant et la légende sont lus : l'image elle-même est servie par /api/galerie/[id]/image.
  const photos = await prisma.photoSalon.findMany({
    orderBy: [{ ordre: 'asc' }, { dateCreation: 'asc' }],
    select: { id: true, legende: true },
  })

  return (
    <main>
      <Cinema hud={false} />
      <PageHero
        courte
        etiquette={n_('La galerie')}
        image="/maitre-coif-interieur.jpg"
        lignes={[{ t: n_('Le salon') }, { t: n_('en images.'), or: true }]}
        texte={n_("Le cadre, l'enseigne et le travail de l'équipe : un aperçu de ce qui vous attend chez Maitre Coif.")}
      />
      <div className="wrap sec">
        {photos.length === 0 ? (
          <p className="empty-state">{t('Les photos arrivent bientôt.')}</p>
        ) : (
          <GalerieGrille photos={photos} />
        )}
      </div>
    </main>
  )
}
