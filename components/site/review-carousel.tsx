'use client'

import type { CSSProperties } from 'react'
import { useState } from 'react'
import { Star } from 'lucide-react'

import { useT } from '@/components/i18n/langue'
import { cn } from '@/lib/utils'

export interface AvisAffiche {
  id: string
  note: number
  texte: string
  client: string
  meta: string
}

// Citation en grand, mot après mot comme des sous-titres ; plusieurs avis =>
// points pour passer de l'un à l'autre.
export function ReviewCarousel({ avis }: { avis: AvisAffiche[] }) {
  const [index, setIndex] = useState(0)
  const t = useT()
  const a = avis[index] ?? avis[0]
  if (!a) return null

  const mots = `« ${a.texte} »`.split(/\s+/)

  return (
    <div aria-live="polite">
      <blockquote style={{ margin: 0 }}>
        {/* key : un nouvel avis rejoue l'apparition des mots */}
        <p className="h-quote" key={a.id}>
          {mots.map((mot, i) => (
            <span key={i} className="w" style={{ '--w': i } as CSSProperties}>
              {mot}
            </span>
          ))}
        </p>
        <div className="stars" role="img" aria-label={t('{n} étoiles sur 5', { n: a.note })}>
          {Array.from({ length: a.note }).map((_, i) => (
            <Star key={i} className="size-5" fill="currentColor" aria-hidden="true" />
          ))}
        </div>
        <footer className="who">
          <div className="lbl" style={{ letterSpacing: '.24em' }}>
            {a.client}
          </div>
          {a.meta && <small>{a.meta}</small>}
        </footer>
      </blockquote>

      {avis.length > 1 && (
        <div className="dots" role="group" aria-label={t('Choisir un avis')}>
          {avis.map((x, i) => (
            <button
              key={x.id}
              type="button"
              className={cn('dot', i === index && 'on')}
              aria-label={t('Avis de {nom}', { nom: x.client })}
              aria-current={i === index}
              onClick={() => setIndex(i)}
            />
          ))}
        </div>
      )}
    </div>
  )
}
