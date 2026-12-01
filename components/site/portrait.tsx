'use client'

import type { CSSProperties } from 'react'
import Image from 'next/image'

import { useT } from '@/components/i18n/langue'
import type { Portrait } from '@/lib/portraits'

// Portrait rond d'un membre de l'équipe : découpe de la planche, vraie photo
// ou monogramme (cf. lib/portraits.ts). `taille` en px, 220 par défaut (CSS).
export function PortraitRond({ portrait, nom, taille }: { portrait: Portrait; nom: string; taille?: number }) {
  const t = useT()
  const style = taille ? ({ '--d': `${taille}px` } as CSSProperties) : undefined

  if (portrait.type === 'planche') {
    return <div className={`pt ${portrait.position}`} role="img" aria-label={t('Portrait de {nom}', { nom })} style={style} />
  }

  if (portrait.type === 'photo') {
    return (
      <div className="pt photo" style={style}>
        <Image src={portrait.src} alt={t('Portrait de {nom}', { nom })} fill sizes={`${taille ?? 220}px`} />
      </div>
    )
  }

  return (
    <div className="pt no-ph" role="img" aria-label={t('Portrait à venir pour {nom}', { nom })} style={style}>
      {portrait.initiales}
    </div>
  )
}
