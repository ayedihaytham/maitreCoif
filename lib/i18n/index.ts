// Langues de l'interface. Le texte français sert de clé : t('Réserver') rend « احجز » en arabe et le texte
// d'origine s'il manque une traduction (rien ne casse). La langue est mémorisée dans un cookie : les adresses
// des pages ne changent pas (site public et sous-domaine du salon).

export type Langue = 'fr' | 'ar'
export const LANGUES: Langue[] = ['fr', 'ar']
export const COOKIE_LANGUE = 'mc-langue'

export type Dico = Record<string, string>
export type Variables = Record<string, string | number>
export type T = (texte: string, variables?: Variables) => string

export function langueValide(valeur: string | undefined | null): Langue {
  return valeur === 'ar' ? 'ar' : 'fr'
}

/** Fonction de traduction : cherche le texte français dans le dictionnaire, puis remplace les {variables}. */
export function creerT(dico: Dico | null): T {
  return (texte, variables) => {
    // Une traduction peut être vide (ex. l'article « Les » d'un titre, sans équivalent en arabe).
    let s = dico && Object.prototype.hasOwnProperty.call(dico, texte) ? dico[texte] : texte
    if (variables) for (const [cle, valeur] of Object.entries(variables)) s = s.split(`{${cle}}`).join(String(valeur))
    return s
  }
}

/** Locale des dates et nombres : chiffres latins dans les deux langues (usage tunisien). */
export function localeIntl(langue: Langue): string {
  return langue === 'ar' ? 'ar-TN-u-nu-latn' : 'fr-FR'
}

export const sensEcriture = (langue: Langue) => (langue === 'ar' ? 'rtl' : 'ltr')

/** Marque un texte traduit plus tard (ex. libellés rangés dans une liste puis passés à t()) : ne change rien,
 *  mais permet de vérifier qu'il a bien sa traduction (lib/i18n/ar.test.ts). */
export const n_ = (texte: string) => texte
