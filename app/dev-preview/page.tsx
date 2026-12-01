import { notFound } from 'next/navigation'

import { AnalytiqueNonConfigure, AnalytiqueView } from '@/components/admin/analytique-view'
import { StatistiquesView } from '@/components/admin/statistiques-view'
import { analytique, stats } from './donnees'
import { PreviewClient } from './preview-client'

// Banc d'essai du back-office avec de fausses données, pour l'audit d'accessibilité et de
// contraste (scripts/a11y-audit.mjs) sans session Clerk. Désactivé partout sauf si le
// serveur est lancé avec DEV_PREVIEW=1 : en production la page n'existe pas (404).
export const dynamic = 'force-dynamic'

export default async function DevPreviewPage({ searchParams }: { searchParams: Promise<{ v?: string }> }) {
  if (process.env.DEV_PREVIEW !== '1' || process.env.NODE_ENV === 'production' && process.env.RENDER_DYNAMIC === '1') notFound()
  const v = (await searchParams).v ?? 'plan'
  // Les écrans « statistiques » et « analytique » sont des composants serveur : rendus ici, passés au banc d'essai.
  const serveur =
    v === 'stats' ? (
      <StatistiquesView periode="mois" stats={stats} />
    ) : v === 'ana' ? (
      <AnalytiqueView donnees={analytique} periode={30} erreurs={['entonnoir : PostHog a répondu 500 (exemple d’erreur affichée)']} />
    ) : v === 'ana0' ? (
      <AnalytiqueNonConfigure />
    ) : null
  return <PreviewClient serveur={serveur} />
}
