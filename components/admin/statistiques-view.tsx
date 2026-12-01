import type { CSSProperties } from 'react'
import Link from 'next/link'

import { AdminPageHead } from '@/components/admin/page-head'
import { cn } from '@/lib/utils'
import { getT } from '@/lib/i18n/serveur'
import { n_ } from '@/lib/i18n'

export type PeriodeStats = 'semaine' | 'mois' | 'annee'

export interface StatsAffichees {
  chiffreAffairesTotal: number
  nombreRendezVous: number
  tauxRemplissageGlobal: number
  parStatut: Record<string, number>
  parCoiffeur: { id: string; nom: string; rendezVous: number; chiffreAffaires: number; tauxRemplissage: number }[]
}

const PERIODES: { value: PeriodeStats; label: string }[] = [
  { value: 'semaine', label: n_('7 jours') },
  { value: 'mois', label: n_('Ce mois-ci') },
  { value: 'annee', label: n_('Cette année') },
]

const LIBELLE_PERIODE: Record<PeriodeStats, string> = {
  semaine: n_('sur les 7 derniers jours'),
  mois: n_('ce mois-ci'),
  annee: n_('cette année'),
}

// Une couleur par statut (jamais la couleur seule : chaque statut a aussi son libellé et son nombre).
const STATUTS: { key: string; label: string; couleur: string }[] = [
  { key: 'CONFIRME', label: n_('Confirmés'), couleur: '#d4af37' },
  { key: 'TERMINE', label: n_('Terminés'), couleur: '#7bd88f' },
  { key: 'ANNULE', label: n_('Annulés'), couleur: '#ff6b6e' },
]

const pourcent = (v: number) => Math.round(v * 100)

// Présentation seule (données fournies) : la page serveur gère l'accès et la lecture en base.
export async function StatistiquesView({ stats, periode }: { stats: StatsAffichees; periode: PeriodeStats }) {
  const tr = await getT()
  const totalStatuts = STATUTS.reduce((n, s) => n + (stats.parStatut[s.key] ?? 0), 0)
  const caMax = Math.max(1, ...stats.parCoiffeur.map((c) => c.chiffreAffaires))
  const classement = [...stats.parCoiffeur].sort((a, b) => b.chiffreAffaires - a.chiffreAffaires || b.rendezVous - a.rendezVous)
  const taux = pourcent(stats.tauxRemplissageGlobal)

  return (
    <div>
      <AdminPageHead
        section="Statistiques"
        titre={
          <>
            {tr('Les')}{' '}<em>{tr('statistiques.')}</em>
          </>
        }
        description={tr("Le chiffre d'affaires ne compte que les prestations terminées ; le taux de remplissage compare les créneaux réservés aux horaires des coiffeurs.")}
      >
        <div className="ad-seg" role="group" aria-label={tr('Période')}>
          {PERIODES.map((p) => (
            <Link key={p.value} href={`/statistiques?periode=${p.value}`} className={cn(periode === p.value && 'on')} aria-current={periode === p.value ? 'true' : undefined}>
              {tr(p.label)}
            </Link>
          ))}
        </div>
      </AdminPageHead>

      <div className="ad-body">
        <div className="st-hero">
          <section className="big" aria-label={tr("Chiffre d'affaires")}>
            <span className="lbl">{tr("Chiffre d'affaires ·")}{' '}{tr(LIBELLE_PERIODE[periode])}</span>
            <div className="st-num">
              {stats.chiffreAffairesTotal.toFixed(3)}
              <small>{tr('DT')}</small>
            </div>
            <p className="st-note">{tr("Prestations terminées uniquement. Les rendez-vous confirmés à venir s'ajoutent dès qu'ils sont marqués « Terminé ».")}</p>
          </section>

          <section className="ad-card st-box" aria-label={tr('Rendez-vous')}>
            <span className="lbl dim">{tr('Rendez-vous')}</span>
            <div className="v">{stats.nombreRendezVous}</div>
            <p className="st-note" style={{ margin: 0 }}>
              {stats.parStatut.ANNULE ? tr('dont {ANNULE} annulé(s)', { ANNULE: stats.parStatut.ANNULE }) : tr('aucune annulation')}
            </p>
          </section>

          <section className="ad-card st-box" aria-label={tr('Taux de remplissage')}>
            <span className="lbl dim">{tr('Taux de remplissage')}</span>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <div className="st-gauge" style={{ '--v': taux } as CSSProperties} role="img" aria-label={tr('{taux} % des créneaux réservés', { taux })}>
                <span>{taux} %</span>
              </div>
            </div>
          </section>
        </div>

        <section className="st-sec" aria-labelledby="st-statuts">
          <h2 id="st-statuts">{tr('Répartition des rendez-vous')}</h2>
          <div className="st-bar" role="img" aria-label={tr('Répartition par statut')}>
            {totalStatuts > 0 &&
              STATUTS.map((s) => {
                const n = stats.parStatut[s.key] ?? 0
                return n > 0 ? <i key={s.key} style={{ width: `${(n / totalStatuts) * 100}%`, background: s.couleur }} /> : null
              })}
          </div>
          <div className="st-legend">
            {STATUTS.map((s) => (
              <div key={s.key}>
                <span className="lbl dim" style={{ display: 'inline-flex', alignItems: 'center' }}>
                  <span className="dot" style={{ background: s.couleur }} aria-hidden="true" />
                  {tr(s.label)}
                </span>
                <span className="n">{stats.parStatut[s.key] ?? 0}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="st-sec" aria-labelledby="st-equipe">
          <h2 id="st-equipe">{tr("Classement de l'équipe")}</h2>
          {classement.length === 0 ? (
            <p className="ad-empty">{tr('Aucun coiffeur actif.')}</p>
          ) : (
            <div className="st-rank">
              {classement.map((c, i) => (
                <article className="ad-card st-line" key={c.id}>
                  <div>
                    <div className="nm">
                      <span style={{ color: 'var(--a-gold)', marginRight: 12, fontVariantNumeric: 'lining-nums' }}>{String(i + 1).padStart(2, '0')}</span>
                      {c.nom}
                    </div>
                    <div className="sub">
                      {c.rendezVous} {tr('rendez-vous · remplissage')}{' '}{pourcent(c.tauxRemplissage)} %
                    </div>
                  </div>
                  <div className="track" role="img" aria-label={tr("Chiffre d'affaires de {nom} : {c} DT", { nom: c.nom, c: c.chiffreAffaires.toFixed(3) })}>
                    <i style={{ width: `${(c.chiffreAffaires / caMax) * 100}%` }} />
                  </div>
                  <div>
                    <div className="ca">{c.chiffreAffaires.toFixed(3)} {tr('DT')}</div>
                    <div className="fill">{pourcent(c.tauxRemplissage)} %</div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
