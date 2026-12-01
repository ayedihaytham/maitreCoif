import type { Metadata } from 'next'

import { PanierView } from '@/components/boutique/panier-view'
import { getT } from '@/lib/i18n/serveur'

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT()
  return {
    title: t('Mon panier'),
    description: t('Confirmez votre réservation de produits et de packs chez Maitre Coif.'),
    robots: { index: false, follow: false },
  }
}

export default async function PanierPage() {
  const t = await getT()
  return (
    <main>
      <div className="wrap page-head sec">
        <div className="lbl">{t('Boutique · Mon panier')}</div>
        <h1 className="page-h1">
          {t('Ma')} <em>{t('réservation.')}</em>
        </h1>
        <p className="lead">{t('Vérifiez vos articles, laissez-nous vos coordonnées : nous les mettons de côté et vous prévenons par email. Vous réglez au salon.')}</p>
        <PanierView />
      </div>
    </main>
  )
}
