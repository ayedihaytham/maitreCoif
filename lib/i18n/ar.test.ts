import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

import { AR } from '@/lib/i18n/ar'
import { creerT } from '@/lib/i18n'

const RACINE = join(__dirname, '..', '..')

function fichiers(dossier: string): string[] {
  return readdirSync(dossier).flatMap((nom) => {
    const chemin = join(dossier, nom)
    if (statSync(chemin).isDirectory()) return /node_modules|\.next|dev-preview/.test(nom) ? [] : fichiers(chemin)
    return /\.tsx?$/.test(nom) && !/\.test\.tsx?$/.test(nom) && !/i18n[\\/]ar\.ts$/.test(chemin) ? [chemin] : []
  })
}

/** Premiers arguments littéraux de t(), tr() et n_() dans le code. */
function clesDuCode(): Set<string> {
  const cles = new Set<string>()
  const motif = /\b(?:t|tr|n_)\(\s*('(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*")/g
  for (const f of ['app', 'components', 'lib'].flatMap((d) => fichiers(join(RACINE, d)))) {
    for (const m of readFileSync(f, 'utf8').matchAll(motif)) {
      const brut = m[1]
      const texte = brut.startsWith('"') ? (JSON.parse(brut) as string) : brut.slice(1, -1).replace(/\\'/g, "'").replace(/\\\\/g, '\\')
      if (/[A-Za-zÀ-ÿ]/.test(texte) && !/^[A-Z_]+$/.test(texte)) cles.add(texte)
    }
  }
  return cles
}

describe('dictionnaire arabe', () => {
  it('traduit chaque texte de l’interface', () => {
    const manquantes = [...clesDuCode()].filter((k) => !(k in AR))
    expect(manquantes).toEqual([])
  })

  it('garde les mêmes {variables} que le français', () => {
    const variables = (s: string) => [...s.matchAll(/\{\w+\}/g)].map((m) => m[0]).sort()
    const differences = Object.entries(AR).filter(([fr, ar]) => variables(fr).join() !== variables(ar).join())
    expect(differences).toEqual([])
  })
})

describe('creerT', () => {
  it('traduit, remplace les variables et retombe sur le français', () => {
    const t = creerT({ 'Bonjour {nom}': 'مرحبًا {nom}', Les: '' })
    expect(t('Bonjour {nom}', { nom: 'Ali' })).toBe('مرحبًا Ali')
    expect(t('Les')).toBe('')
    expect(t('Absent')).toBe('Absent')
    expect(creerT(null)('Réserver {n}', { n: 2 })).toBe('Réserver 2')
  })
})
