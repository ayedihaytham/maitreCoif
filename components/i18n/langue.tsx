'use client'

import { createContext, useContext, useMemo, type ReactNode } from 'react'
import { Languages } from 'lucide-react'

import { COOKIE_LANGUE, creerT, localeIntl, type Dico, type Langue, type T } from '@/lib/i18n'
import { cn } from '@/lib/utils'

const Contexte = createContext<{ langue: Langue; t: T }>({ langue: 'fr', t: creerT(null) })

/** Rend la langue et la fonction de traduction disponibles dans tous les composants « client ». */
export function LangueProvider({ langue, dico, children }: { langue: Langue; dico: Dico | null; children: ReactNode }) {
  const valeur = useMemo(() => ({ langue, t: creerT(dico) }), [langue, dico])
  return <Contexte.Provider value={valeur}>{children}</Contexte.Provider>
}

export const useT = () => useContext(Contexte).t
export const useLangue = () => useContext(Contexte).langue
export const useLocale = () => localeIntl(useContext(Contexte).langue)

/** Domaine du cookie : partagé entre le site public et le sous-domaine du salon (ex. .maitrecoif.com). */
function domaineCookie() {
  const h = window.location.hostname
  if (h === 'localhost' || h.endsWith('.localhost') || /^[\d.]+$/.test(h)) return ''
  const parties = h.split('.')
  return parties.length >= 2 ? `; domain=.${parties.slice(-2).join('.')}` : ''
}

export function changerLangue(langue: Langue) {
  document.cookie = `${COOKIE_LANGUE}=${langue}; path=/; max-age=31536000; samesite=lax${domaineCookie()}`
  window.location.reload()
}

/** Bouton FR / ع : bascule entre le français et l'arabe. */
export function ChoixLangue({ className }: { className?: string }) {
  const langue = useLangue()
  const autre: Langue = langue === 'ar' ? 'fr' : 'ar'
  return (
    <button
      type="button"
      className={cn('choix-langue', className)}
      onClick={() => changerLangue(autre)}
      aria-label={autre === 'ar' ? 'العربية' : 'Français'}
      title={autre === 'ar' ? 'العربية' : 'Français'}
      lang={autre}
    >
      <Languages aria-hidden="true" className="size-3.5" />
      <span>{autre === 'ar' ? 'ع' : 'FR'}</span>
    </button>
  )
}
