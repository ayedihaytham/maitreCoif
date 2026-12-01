// Fausses données du banc d'essai (/dev-preview) pour les écrans du back-office rendus côté serveur.
import type { StatsAffichees } from '@/components/admin/statistiques-view'
import { remplirSerie } from '@/lib/analytique'

export const stats: StatsAffichees = {
  chiffreAffairesTotal: 420,
  nombreRendezVous: 18,
  tauxRemplissageGlobal: 0.42,
  parStatut: { CONFIRME: 8, EN_ATTENTE: 3, TERMINE: 5, ANNULE: 2 },
  parCoiffeur: [
    { id: 'a', nom: 'ahmed kallel', rendezVous: 10, chiffreAffaires: 260, tauxRemplissage: 0.5 },
    { id: 'b', nom: 'houcem h', rendezVous: 8, chiffreAffaires: 160, tauxRemplissage: 0.3 },
  ],
} as StatsAffichees

const serieFictive = remplirSerie(
  Array.from({ length: 30 }, (_, i) => {
    const d = new Date(Date.UTC(2026, 10, 6) - (29 - i) * 86_400_000).toISOString().slice(0, 10)
    const v = 12 + ((i * 7) % 23) + (i > 20 ? 14 : 0)
    return { jour: d, visiteurs: v, pagesVues: v * 3 }
  }),
  30,
  '2026-11-06',
)
export const analytique = {
  jours: 30 as const,
  visiteurs: 842,
  pagesVues: 2615,
  reservations: 57,
  conversion: 57 / 842,
  serie: serieFictive,
  pages: [
    { page: '/', vues: 1120, visiteurs: 790 },
    { page: '/reservation', vues: 640, visiteurs: 312 },
    { page: '/services', vues: 390, visiteurs: 288 },
    { page: '/equipe', vues: 260, visiteurs: 201 },
    { page: '/galerie', vues: 140, visiteurs: 98 },
    { page: '/suivi', vues: 65, visiteurs: 41 },
  ],
  entonnoir: [
    { etape: 'Ont ouvert la réservation', personnes: 312 },
    { etape: 'Ont choisi un coiffeur', personnes: 201 },
    { etape: 'Ont choisi leurs prestations', personnes: 150 },
    { etape: 'Ont choisi un créneau', personnes: 96 },
    { etape: 'Réservation confirmée', personnes: 57 },
  ],
  clics: [
    { cible: 'reserver-barre', clics: 410 },
    { cible: 'reserver-accueil', clics: 295 },
    { cible: 'reserver-prestation', clics: 120 },
    { cible: 'toute-la-galerie', clics: 44 },
    { cible: 'theme', clics: 31 },
  ],
  sources: [
    { source: '$direct', visiteurs: 400 },
    { source: 'google.com', visiteurs: 250 },
    { source: 'instagram.com', visiteurs: 140 },
    { source: 'l.facebook.com', visiteurs: 52 },
  ],
  appareils: [
    { appareil: 'Téléphone', visiteurs: 590 },
    { appareil: 'Ordinateur', visiteurs: 230 },
    { appareil: 'Tablette', visiteurs: 22 },
  ],
  pays: [
    { pays: 'Tunisia', visiteurs: 780 },
    { pays: 'France', visiteurs: 41 },
    { pays: 'Libya', visiteurs: 9 },
  ],
  villes: [
    { ville: 'Sfax', visiteurs: 512 },
    { ville: 'Tunis', visiteurs: 203 },
    { ville: 'Sousse', visiteurs: 65 },
  ],
}

