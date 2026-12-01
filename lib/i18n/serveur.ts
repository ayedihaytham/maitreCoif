import { cookies } from 'next/headers'

import { AR } from '@/lib/i18n/ar'
import { COOKIE_LANGUE, creerT, langueValide, type Dico, type Langue, type T } from '@/lib/i18n'

/** Langue de la requête (cookie posé par le bouton FR / ع).
 *  Pas de try/catch : la lecture du cookie signale à Next.js que la page se rend à la demande. */
export async function getLangue(): Promise<Langue> {
  return langueValide((await cookies()).get(COOKIE_LANGUE)?.value)
}

export function dictionnaire(langue: Langue): Dico | null {
  return langue === 'ar' ? AR : null
}

/** Fonction de traduction côté serveur (pages, mises en page). */
export async function getT(): Promise<T> {
  return creerT(dictionnaire(await getLangue()))
}
