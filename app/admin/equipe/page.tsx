import type { Metadata } from 'next'
import { redirect } from 'next/navigation'

import { auth } from '@/lib/auth'
import { AdminPageHead } from '@/components/admin/page-head'
import { prisma } from '@/lib/prisma'
import { EquipeManager } from '@/components/admin/equipe-manager'
import { getT } from '@/lib/i18n/serveur'

export async function generateMetadata(): Promise<Metadata> {
  const t = await getT()
  return {
    title: t('Équipe'),
  }
}

export const dynamic = 'force-dynamic'

export default async function AdminEquipePage() {
  const tr = await getT()
  const session = await auth()
  if (session?.user.role !== 'ADMIN') redirect('/planning')

  const equipe = await prisma.user.findMany({
    where: { role: { in: ['COIFFEUR', 'ADMIN'] } },
    orderBy: { dateCreation: 'asc' },
    select: {
      id: true,
      nom: true,
      prenom: true,
      email: true,
      telephone: true,
      role: true,
      photo: true,
      specialites: true,
      bio: true,
      actif: true,
      pauseDebut: true,
      pauseFin: true,
    },
  })

  return (
    <div>
      <AdminPageHead
        section="Équipe"
        titre={
          <>
            {tr("L'")}<em>{tr('équipe.')}</em>
          </>
        }
        description={tr('Ajoutez un membre : il reçoit automatiquement une invitation par email pour créer son accès au back-office.')}
      />
      <div className="ad-body">
        <EquipeManager initial={equipe} />
      </div>
    </div>
  )
}
