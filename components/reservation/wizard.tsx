'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { Check, ChevronLeft, ChevronRight, Loader2 } from 'lucide-react'

import { useLangue, useT } from '@/components/i18n/langue'
import { PortraitRond } from '@/components/site/portrait'
import { localeIntl, n_, type Langue } from '@/lib/i18n'
import { TurnstileWidget } from '@/components/reservation/turnstile'
import { suivre } from '@/lib/analytics'
import { cn, formatPrix } from '@/lib/utils'
import type { Portrait } from '@/lib/portraits'

interface Coiffeur {
  id: string
  nom: string
  prenom: string
  specialites: string[]
  role: string
  portrait: Portrait
}

interface Service {
  id: string
  nom: string
  description: string | null
  prix: number
  duree: number
  categorie: string | null
}

/** Pack de prestations : se choisit comme une prestation (une seule fois), au prix remisé. */
interface Pack {
  id: string
  nom: string
  description: string | null
  serviceIds: string[]
  prestations: string[]
  duree: number
  normal: number
  prix: number
  pourcentage: number
}

interface CreneauGrille {
  heure: string
  libre: boolean
}

type EtatJour = 'libre' | 'complet' | 'ferme'

const MAX_PRESTATIONS = 5 // aligné sur lib/prestations.ts
const STEPS = [n_('Coiffeur'), n_('Prestations'), n_('Créneau'), n_('Coordonnées')]
// Noms des étapes envoyés au suivi d'audience (entonnoir de réservation du back-office).
const ETAPES_SUIVI = ['coiffeur', 'prestations', 'creneau', 'coordonnees'] as const
const JOURS_PROPOSES = 21
const JOURS_PAR_PAGE = 7
const JOURS_COURTS: Record<Langue, string[]> = {
  fr: ['DIM', 'LUN', 'MAR', 'MER', 'JEU', 'VEN', 'SAM'],
  ar: ['أحد', 'اثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت'],
}
const MOIS_COURTS: Record<Langue, string[]> = {
  fr: ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'],
  ar: ['جانفي', 'فيفري', 'مارس', 'أفريل', 'ماي', 'جوان', 'جويلية', 'أوت', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'],
}
const PERIODES: [string, number, number][] = [
  [n_('Matin'), 0, 720],
  [n_('Après-midi'), 720, 1020],
  [n_('Soir'), 1020, 1440],
]

const pad = (n: number) => (n < 10 ? `0${n}` : `${n}`)
const enMinutes = (heure: string) => {
  const [h, m] = heure.split(':').map(Number)
  return h * 60 + m
}
const ajouterMinutes = (heure: string, minutes: number) => {
  const t = enMinutes(heure) + minutes
  return `${pad(Math.floor(t / 60))}:${pad(t % 60)}`
}

function jourApres(todayISO: string, decalage: number) {
  const d = new Date(`${todayISO}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + decalage)
  return d
}

function dateLongue(iso: string, langue: Langue) {
  const t = new Date(`${iso}T00:00:00Z`).toLocaleDateString(localeIntl(langue), {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  })
  return t.charAt(0).toUpperCase() + t.slice(1)
}

export function ReservationWizard({
  coiffeurs,
  services,
  packs = [],
  preselectedCoiffeurId,
  preselectedServiceId,
  preselectedPackId,
  todayISO,
}: {
  coiffeurs: Coiffeur[]
  services: Service[]
  packs?: Pack[]
  preselectedCoiffeurId?: string
  preselectedServiceId?: string
  preselectedPackId?: string
  /** Jour courant dans le fuseau du salon (calculé côté serveur). */
  todayISO: string
}) {
  const t = useT()
  const langue = useLangue()
  const coiffeurInitial = coiffeurs.some((c) => c.id === preselectedCoiffeurId) ? preselectedCoiffeurId! : ''
  const packInitial = packs.some((k) => k.id === preselectedPackId) ? preselectedPackId! : ''
  const serviceInitial = !packInitial && services.some((s) => s.id === preselectedServiceId) ? [preselectedServiceId!] : []

  // On démarre à la première étape dont la réponse manque.
  const [step, setStep] = useState(!coiffeurInitial ? 0 : serviceInitial.length === 0 && !packInitial ? 1 : 2)
  const [coiffeurId, setCoiffeurId] = useState(coiffeurInitial)
  const [serviceIds, setServiceIds] = useState<string[]>(serviceInitial)
  // Un pack remplace les prestations choisies une à une (et inversement) : l'un ou l'autre.
  const [packId, setPackId] = useState(packInitial)
  // À chaque changement d'étape, on remonte au début de l'étape (sinon, sur téléphone, la page reste au bas de la liste précédente),
  // et on retient l'instant d'arrivée : un second appui sur le bouton fixe du bas (« Continuer » puis « Confirmer » sont au même endroit)
  // ne doit pas valider un formulaire encore vide.
  const racine = useRef<HTMLDivElement>(null)
  const arriveeEtape = useRef(0)
  const premierAffichage = useRef(true)
  // Onglet de l'étape « Prestations » : les packs d'abord quand il y en a ; sinon seulement les prestations.
  const [onglet, setOnglet] = useState<'packs' | 'services'>(packs.length > 0 && serviceInitial.length === 0 ? 'packs' : 'services')
  const pack = packs.find((k) => k.id === packId)
  // Les appels d'API reçoivent les prestations séparées par des virgules (celles du pack, le cas échéant).
  const serviceId = pack ? pack.serviceIds.join(',') : serviceIds.join(',')
  const [date, setDate] = useState('')
  const [heureDebut, setHeureDebut] = useState('')
  const [page, setPage] = useState(0)

  const [etats, setEtats] = useState<Record<string, EtatJour>>({})
  const [loadingJours, setLoadingJours] = useState(false)
  const [grille, setGrille] = useState<CreneauGrille[]>([])
  const [loadingGrille, setLoadingGrille] = useState(false)

  const [clientNom, setClientNom] = useState('')
  const [clientTelephone, setClientTelephone] = useState('')
  const [clientEmail, setClientEmail] = useState('')
  const [notes, setNotes] = useState('')
  const [website, setWebsite] = useState('') // honeypot
  const [turnstileToken, setTurnstileToken] = useState('')
  const [turnstileKey, setTurnstileKey] = useState(0) // un jeton Turnstile est à usage unique

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [confirmation, setConfirmation] = useState<{ codeSuivi: string } | null>(null)

  const coiffeur = coiffeurs.find((c) => c.id === coiffeurId)
  // « service » regroupe les prestations choisies : libellé, durée et prix cumulés.
  const choisies = serviceIds.map((id) => services.find((s) => s.id === id)).filter((s): s is Service => Boolean(s))
  const service = pack
    ? { nom: pack.nom, duree: pack.duree, prix: pack.prix }
    : choisies.length > 0
      ? { nom: choisies.map((s) => s.nom).join(' + '), duree: choisies.reduce((t, s) => t + s.duree, 0), prix: choisies.reduce((t, s) => t + s.prix, 0) }
      : undefined
  const heureFin = service && heureDebut ? ajouterMinutes(heureDebut, service.duree) : ''

  const jours = useMemo(
    () =>
      Array.from({ length: JOURS_PROPOSES }, (_, i) => {
        const d = jourApres(todayISO, i)
        return {
          iso: d.toISOString().slice(0, 10),
          dow: JOURS_COURTS[langue][d.getUTCDay()],
          num: d.getUTCDate(),
          mois: MOIS_COURTS[langue][d.getUTCMonth()],
        }
      }),
    [todayISO, langue],
  )

  // Changement d'étape : retour au début de l'étape et instant d'arrivée (voir plus haut).
  useEffect(() => {
    arriveeEtape.current = Date.now()
    if (premierAffichage.current) {
      premierAffichage.current = false
      return
    }
    racine.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [step])

  // État (libre / complet / fermé) des prochains jours pour ce coiffeur et ce service.
  // Entonnoir : une étape est comptée quand le visiteur l'atteint (l'étape « coiffeur » est la page elle-même).
  useEffect(() => {
    if (step > 0) suivre('reservation_etape', { etape: ETAPES_SUIVI[step] })
  }, [step])

  useEffect(() => {
    if (!coiffeurId || !serviceId) {
      setEtats({})
      return
    }
    const controller = new AbortController()
    setLoadingJours(true)
    const params = new URLSearchParams({ coiffeurId, serviceId, from: todayISO, count: String(JOURS_PROPOSES) })
    fetch(`/api/disponibilites/jours?${params}`, { signal: controller.signal })
      .then((res) => res.json())
      .then((data: { jours?: { date: string; etat: EtatJour }[] }) => {
        const liste = data.jours ?? []
        setEtats(Object.fromEntries(liste.map((j) => [j.date, j.etat])))
        const premier = liste.findIndex((j) => j.etat === 'libre')
        setDate((actuelle) => (actuelle && liste.some((j) => j.date === actuelle && j.etat === 'libre') ? actuelle : (liste[premier]?.date ?? '')))
        if (premier >= 0) setPage(Math.floor(premier / JOURS_PAR_PAGE))
      })
      .catch(() => {})
      .finally(() => setLoadingJours(false))
    return () => controller.abort()
  }, [coiffeurId, serviceId, todayISO])

  // Créneaux du jour choisi (libres et occupés).
  useEffect(() => {
    if (!coiffeurId || !serviceId || !date) {
      setGrille([])
      return
    }
    setLoadingGrille(true)
    setHeureDebut('')
    const controller = new AbortController()
    const params = new URLSearchParams({ coiffeurId, serviceId, date })
    fetch(`/api/disponibilites?${params}`, { signal: controller.signal })
      .then((res) => res.json())
      .then((data: { grille?: CreneauGrille[]; creneaux?: string[] }) =>
        setGrille(data.grille ?? (data.creneaux ?? []).map((heure) => ({ heure, libre: true }))),
      )
      .catch(() => {})
      .finally(() => setLoadingGrille(false))
    return () => controller.abort()
  }, [coiffeurId, serviceId, date])

  // Saisie d'un champ du formulaire : l'erreur de ce champ disparaît dès qu'on le corrige.
  function saisir(champ: 'clientNom' | 'clientTelephone' | 'clientEmail', setter: (valeur: string) => void) {
    return (e: React.ChangeEvent<HTMLInputElement>) => {
      setter(e.target.value)
      if (fieldErrors[champ]) setFieldErrors(({ [champ]: _ignore, ...reste }) => reste)
    }
  }

  function choisirCoiffeur(id: string) {
    if (id !== coiffeurId) {
      setCoiffeurId(id)
      setDate('')
      setHeureDebut('')
    }
    setStep(serviceIds.length > 0 || packId ? 2 : 1)
  }

  function choisirPack(id: string) {
    setPackId((actuel) => (actuel === id ? '' : id))
    setServiceIds([])
    setDate('')
    setHeureDebut('')
  }

  function choisirService(id: string) {
    setPackId('')
    // Bascule : on peut cumuler jusqu'à MAX_PRESTATIONS prestations.
    setServiceIds((actuels) => (actuels.includes(id) ? actuels.filter((x) => x !== id) : actuels.length >= MAX_PRESTATIONS ? actuels : [...actuels, id]))
    setDate('')
    setHeureDebut('')
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    // Double appui sur le bouton du bas juste après « Continuer » : on ignore, sans message d'erreur.
    if (Date.now() - arriveeEtape.current < 900) return
    setFieldErrors({})
    setSubmitError(null)

    const errors: Record<string, string> = {}
    if (clientNom.trim().length < 2) errors.clientNom = n_('Nom requis (2 caractères minimum)')
    if (clientTelephone.trim().length < 6) errors.clientTelephone = n_('Numéro de téléphone invalide')
    if (clientEmail && !/^\S+@\S+\.\S+$/.test(clientEmail)) errors.clientEmail = n_('Email invalide')
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors)
      // Amène le premier champ en erreur au centre de l'écran (la barre fixe du bas ne le masque pas).
      requestAnimationFrame(() => document.querySelector('.inp.bad')?.scrollIntoView({ behavior: 'smooth', block: 'center' }))
      return
    }

    // Anti-robot : le widget Cloudflare doit être validé avant d'envoyer (s'il est configuré).
    if (process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY && !turnstileToken) {
      setSubmitError(n_('Merci de valider la vérification anti-robot avant de confirmer.'))
      return
    }

    setSubmitting(true)
    try {
      const res = await fetch('/api/rendez-vous', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          coiffeurId,
          ...(pack ? { packId: pack.id } : { serviceIds }),
          date,
          heureDebut,
          clientNom: clientNom.trim(),
          clientTelephone: clientTelephone.trim(),
          clientEmail: clientEmail.trim() || undefined,
          notes: notes.trim() || undefined,
          website,
          turnstileToken,
        }),
      })
      const data = await res.json()
      if (!res.ok) {
        setSubmitError(data.error ?? n_('Une erreur est survenue, merci de réessayer.'))
        setTurnstileToken('')
        setTurnstileKey((k) => k + 1)
        return
      }
      setConfirmation({ codeSuivi: data.codeSuivi })
      suivre('reservation_confirmee', pack ? { pack: true } : { prestations: serviceIds.length })
      window.scrollTo({ top: 0, behavior: 'smooth' })
    } catch {
      setSubmitError(n_('Impossible de contacter le serveur, merci de réessayer.'))
    } finally {
      setSubmitting(false)
    }
  }

  // ───────────── Confirmation : billet horizontal avec le code de suivi ─────────────
  if (confirmation && coiffeur && service) {
    return (
      <div>
        <div className="done-h">
          <div className="lbl">{t('Rendez-vous confirmé')}</div>
          <h2 className="page-h1">
            {t("C'est")} <em>{t('confirmé.')}</em>
          </h2>
          <p className="lead" style={{ margin: '20px auto 0', maxWidth: 620 }}>
            {t("Votre rendez-vous est confirmé, aucune validation supplémentaire n'est nécessaire. Conservez votre code de suivi ou scannez le QR code pour le consulter, l'annuler ou demander une modification à tout moment.")}
          </p>
        </div>

        <div className="hz">
          <div className="hz-main">
            <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
              <PortraitRond portrait={coiffeur.portrait} nom={`${coiffeur.prenom} ${coiffeur.nom}`} taille={60} />
              <div>
                <div style={{ font: '400 34px/1.05 var(--mc-serif)' }}>
                  {coiffeur.prenom} {coiffeur.nom}
                </div>
                <div style={{ marginTop: 6, fontSize: 13.5, color: 'var(--mc-muted)' }}>
                  {service.nom} · {t('{n} min', { n: service.duree })} · {formatPrix(service.prix)}
                </div>
              </div>
            </div>
            <div className="kv">
              <div>
                <div className="lbl dim" style={{ fontSize: 10.5 }}>
                  {t('Date')}
                </div>
                <p>{dateLongue(date, langue)}</p>
              </div>
              <div>
                <div className="lbl dim" style={{ fontSize: 10.5 }}>
                  {t('Heure')}
                </div>
                <p style={{ color: 'var(--mc-gold-ink)' }}>
                  {heureDebut} — {heureFin}
                </p>
              </div>
            </div>
            <p style={{ margin: '30px 0 0', fontSize: 13, lineHeight: 1.6, color: 'var(--mc-muted)' }}>
              {clientEmail.trim()
                ? t('Un email de confirmation est envoyé à {email}.', { email: clientEmail.trim() })
                : t('Aucun email renseigné : aucune notification ne sera envoyée, notez bien votre code.')}{' '}
              {t('Route Afran Km 5, Sfax.')}
            </p>
          </div>
          <div className="hz-cut" />
          <div className="hz-stub">
            <div className="lbl dim" style={{ fontSize: 10.5 }}>
              {t('Code de suivi')}
            </div>
            <div className="code">{confirmation.codeSuivi}</div>
            {/* QR code : mène directement au suivi de ce rendez-vous (statut, annulation, modification) */}
            <div className="qr-tile">
              {/* eslint-disable-next-line @next/next/no-img-element -- image générée par /api/qr, déjà optimisée */}
              <img
                src={`/api/qr/${encodeURIComponent(confirmation.codeSuivi)}`}
                width={168}
                height={168}
                alt={t('QR code du rendez-vous {code} : scannez-le pour suivre votre réservation', { code: confirmation.codeSuivi })}
              />
            </div>
            <p className="qr-hint">{t('Scannez pour suivre votre rendez-vous')}</p>
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'center', gap: 16, marginTop: 40, flexWrap: 'wrap' }}>
          <Link className="btn btn-gold" href={`/suivi?code=${encodeURIComponent(confirmation.codeSuivi)}`}>
            {t('Suivre ma réservation')}
          </Link>
          <Link className="btn btn-ghost" href="/">
            {t("Retour à l'accueil")}
          </Link>
        </div>
      </div>
    )
  }

  const pageJours = jours.slice(page * JOURS_PAR_PAGE, (page + 1) * JOURS_PAR_PAGE)
  const peutContinuer = step === 2 && Boolean(heureDebut)
  const actionMobile = step === 1 || step === 2 ? t('Continuer') : step === 3 ? t('Confirmer') : null
  // Barre fixe du bas (téléphone) : dès qu'une prestation ou un pack est choisi, on peut continuer sans redescendre au bout de la liste.
  const afficherBarre = (step === 1 && Boolean(service && coiffeurId)) || (step === 2 && Boolean(coiffeur && service)) || step === 3

  return (
    <div ref={racine} style={{ scrollMarginTop: 84 }} className={cn(afficherBarre && 'has-mbar')}>
      <ol className="steps" aria-label={t('Étapes de la réservation')}>
        {STEPS.map((label, i) => {
          const etat = i < step ? 'done' : i === step ? 'cur' : ''
          return (
            <li key={label}>
              <button
                type="button"
                className={cn('stp', etat)}
                disabled={i >= step}
                aria-current={i === step ? 'step' : undefined}
                onClick={() => setStep(i)}
              >
                <span className="n">{i < step ? <Check className="size-4" aria-hidden="true" /> : i + 1}</span>
                <span className="t">{t(label)}</span>
              </button>
            </li>
          )
        })}
      </ol>

      <div className="cols">
        <div>
          {/* ───────── 1 · Coiffeur ───────── */}
          {step === 0 && (
            <div>
              <h2 className="sec-t">
                <b>{t('Choisissez votre coiffeur')}</b>
              </h2>
              <div className="choices">
                {coiffeurs.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    className={cn('choice', coiffeurId === c.id && 'sel')}
                    aria-pressed={coiffeurId === c.id}
                    onClick={() => choisirCoiffeur(c.id)}
                  >
                    <PortraitRond portrait={c.portrait} nom={`${c.prenom} ${c.nom}`} taille={64} />
                    <span className="ct">
                      <div className="nm">
                        {c.prenom} {c.nom}
                      </div>
                      <div className="sb">
                        {c.role}
                        {c.specialites.length > 0 && ` · ${c.specialites.join(', ')}`}
                      </div>
                    </span>
                    <ChevronRight className="size-5" style={{ color: 'var(--mc-gold-ink)' }} aria-hidden="true" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* ───────── 2 · Service ───────── */}
          {step === 1 && (
            <div>
              <h2 className="sec-t">
                <b>{t('Choisissez vos prestations')}</b>
              </h2>
              {packs.length > 0 && (
                <div className="bq-toolbar" style={{ marginBottom: 22 }}>
                  <div className="bq-seg" role="tablist" aria-label={t('Packs et services')}>
                    <button type="button" role="tab" aria-selected={onglet === 'packs'} className={cn(onglet === 'packs' && 'on')} onClick={() => setOnglet('packs')}>
                      {t('Packs')} <small>{packs.length}</small>
                    </button>
                    <button type="button" role="tab" aria-selected={onglet === 'services'} className={cn(onglet === 'services' && 'on')} onClick={() => setOnglet('services')}>
                      {t('Services')} <small>{services.length}</small>
                    </button>
                  </div>
                </div>
              )}

              {packs.length > 0 && onglet === 'packs' ? (
                <>
                  <p className="hint" style={{ margin: '-6px 0 18px' }}>
                    {t('Un pack réunit plusieurs prestations à prix réduit : un seul rendez-vous, au créneau de votre choix.')}
                  </p>
                  <div className="choices" role="tabpanel">
                    {packs.map((k) => (
                      <button key={k.id} type="button" className={cn('choice', packId === k.id && 'sel')} aria-pressed={packId === k.id} onClick={() => choisirPack(k.id)}>
                        <span className="ct">
                          <div className="nm">
                            {k.nom}
                            {k.pourcentage > 0 && <span className="pk-off-inline"> −{k.pourcentage} %</span>}
                          </div>
                          <div className="sb">
                            {k.prestations.join(' + ')} · {t('{n} min', { n: k.duree })}
                          </div>
                        </span>
                        <span className="pr">
                          {k.prix < k.normal && <s style={{ marginInlineEnd: 8, opacity: 0.6, fontWeight: 400 }}>{formatPrix(k.normal)}</s>}
                          {formatPrix(k.prix)}
                        </span>
                      </button>
                    ))}
                  </div>
                </>
              ) : (
                <>
                  <p className="hint" style={{ margin: '-6px 0 18px' }}>
                    {t("Vous pouvez en cumuler plusieurs (jusqu'à {n}) : la durée et le prix s'additionnent.", { n: MAX_PRESTATIONS })}
                  </p>
                  <div className="choices" role={packs.length > 0 ? 'tabpanel' : undefined}>
                    {services.map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        className={cn('choice', serviceIds.includes(s.id) && 'sel')}
                        aria-pressed={serviceIds.includes(s.id)}
                        onClick={() => choisirService(s.id)}
                      >
                        <span className="ct">
                          <div className="nm">{s.nom}</div>
                          <div className="sb">
                            {s.description ? `${s.description} · ` : ''}
                            {t('{n} min', { n: s.duree })}
                          </div>
                        </span>
                        <span className="pr">{formatPrix(s.prix)}</span>
                      </button>
                    ))}
                  </div>
                </>
              )}
              {service && (
                <div className="svc-total" aria-live="polite">
                  <span>
                    {pack ? t('Pack « {nom} »', { nom: pack.nom }) : t(choisies.length > 1 ? '{n} prestations' : '{n} prestation', { n: choisies.length })} · {t('{n} min', { n: service.duree })}
                  </span>
                  <strong>{formatPrix(service.prix)}</strong>
                </div>
              )}
              <div style={{ display: 'flex', gap: 12, marginTop: 22, flexWrap: 'wrap' }}>
                <button type="button" className="btn btn-ghost btn-sm back" onClick={() => setStep(0)}>
                  <ChevronLeft className="size-4" aria-hidden="true" /> {t('Retour')}
                </button>
                <button type="button" className="btn btn-gold" disabled={!service || !coiffeurId} onClick={() => setStep(2)}>
                  {coiffeurId ? t('Continuer') : t('Choisissez d’abord un coiffeur')}
                </button>
              </div>
            </div>
          )}

          {/* ───────── 3 · Créneau ───────── */}
          {step === 2 && coiffeur && service && (
            <div>
              <div className="recap">
                <div className="rc">
                  <PortraitRond portrait={coiffeur.portrait} nom={`${coiffeur.prenom} ${coiffeur.nom}`} taille={44} />
                  <span>
                    <small>{t('Coiffeur')}</small>
                    {coiffeur.prenom} {coiffeur.nom}
                  </span>
                </div>
                <div className="rc">
                  <span>
                    <small>{pack ? t('Pack') : choisies.length > 1 ? t('Prestations') : t('Service')}</small>
                    {service.nom} · {t('{n} min', { n: service.duree })} · {formatPrix(service.prix)}
                  </span>
                </div>
              </div>

              <div className="week" style={{ marginTop: 34 }}>
                <h2 className="sec-t" style={{ margin: 0 }}>
                  <b>{t('Choisissez le jour')}</b>
                </h2>
                <div className="week-btns">
                  <button type="button" aria-label={t('Jours précédents')} disabled={page === 0} onClick={() => setPage((p) => p - 1)}>
                    <ChevronLeft className="size-4" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    aria-label={t('Jours suivants')}
                    disabled={(page + 1) * JOURS_PAR_PAGE >= JOURS_PROPOSES}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    <ChevronRight className="size-4" aria-hidden="true" />
                  </button>
                </div>
              </div>

              <div className="days" role="group" aria-label={t('Jours disponibles')}>
                {pageJours.map((j) => {
                  const etat = etats[j.iso]
                  const inconnu = loadingJours || etat === undefined
                  return (
                    <button
                      key={j.iso}
                      type="button"
                      className={cn('day', date === j.iso && 'sel')}
                      aria-pressed={date === j.iso}
                      disabled={inconnu || etat !== 'libre'}
                      onClick={() => setDate(j.iso)}
                    >
                      <span className="dw">{j.dow}</span>
                      <span className="dn">{j.num}</span>
                      <span className="dm">{inconnu || etat === 'libre' ? j.mois : etat === 'complet' ? t('Complet') : t('Fermé')}</span>
                    </button>
                  )
                })}
              </div>

              {!loadingJours && Object.keys(etats).length > 0 && !date && (
                <p className="empty" style={{ marginTop: 26 }}>
                  {t('Plus aucun créneau disponible dans les {n} prochains jours pour cette prestation.', { n: JOURS_PROPOSES })}
                  <br />
                  {t('Essayez un autre coiffeur ou contactez le salon.')}
                </p>
              )}

              {date && (
                <div>
                  <h2 className="sec-t" style={{ margin: '38px 0 0' }}>
                    <b>{t("Choisissez l'heure")}</b> · {dateLongue(date, langue)}
                  </h2>

                  {loadingGrille ? (
                    <div className="loading">
                      <Loader2 className="size-4" aria-hidden="true" /> {t('Chargement des créneaux…')}
                    </div>
                  ) : grille.length === 0 ? (
                    <p className="empty" style={{ marginTop: 20 }}>
                      {t('Aucun créneau disponible ce jour-là.')}
                    </p>
                  ) : (
                    <>
                      {PERIODES.map(([nom, debut, fin]) => {
                        const items = grille.filter((c) => enMinutes(c.heure) >= debut && enMinutes(c.heure) < fin)
                        if (items.length === 0) return null
                        return (
                          <div key={nom}>
                            <div className="gt">{t(nom)}</div>
                            <div className="slots" role="group" aria-label={t('Créneaux : {periode}', { periode: t(nom).toLowerCase() })}>
                              {items.map((c) => (
                                <button
                                  key={c.heure}
                                  type="button"
                                  className={cn('slot', heureDebut === c.heure && 'sel')}
                                  aria-pressed={heureDebut === c.heure}
                                  disabled={!c.libre}
                                  onClick={() => setHeureDebut(c.heure)}
                                >
                                  {c.heure}
                                </button>
                              ))}
                            </div>
                          </div>
                        )
                      })}
                      <div className="legend">
                        <span>
                          <i style={{ background: 'var(--mc-gold)', borderColor: 'var(--mc-gold)' }} />
                          {t('Votre choix')}
                        </span>
                        <span>
                          <i style={{ borderStyle: 'dashed' }} />
                          {t('Déjà réservé ou passé')}
                        </span>
                        <span>
                          <i style={{ background: 'var(--mc-panel2)' }} />
                          {t('Disponible')}
                        </span>
                      </div>
                    </>
                  )}
                </div>
              )}

              <button type="button" className="btn btn-ghost btn-sm back" style={{ marginTop: 30 }} onClick={() => setStep(1)}>
                <ChevronLeft className="size-4" aria-hidden="true" /> {t('Retour')}
              </button>
            </div>
          )}

          {/* ───────── 4 · Coordonnées ───────── */}
          {step === 3 && coiffeur && service && (
            <form id="coord-form" onSubmit={handleSubmit} noValidate>
              <div className="recap">
                <div className="rc">
                  <PortraitRond portrait={coiffeur.portrait} nom={`${coiffeur.prenom} ${coiffeur.nom}`} taille={44} />
                  <span>
                    <small>{t('Coiffeur')}</small>
                    {coiffeur.prenom} {coiffeur.nom}
                  </span>
                </div>
                <div className="rc">
                  <span>
                    <small>{pack ? t('Pack') : choisies.length > 1 ? t('Prestations') : t('Service')}</small>
                    {service.nom} · {t('{n} min', { n: service.duree })} · {formatPrix(service.prix)}
                  </span>
                </div>
              </div>

              <h2 className="sec-t" style={{ margin: '34px 0 22px' }}>
                <b>{t('Vos coordonnées')}</b>
              </h2>

              <label className="fld">
                <span>{t('Nom complet *')}</span>
                <input
                  className={cn('inp', fieldErrors.clientNom && 'bad')}
                  type="text"
                  autoComplete="name"
                  value={clientNom}
                  onChange={saisir('clientNom', setClientNom)}
                  aria-invalid={Boolean(fieldErrors.clientNom)}
                />
                {fieldErrors.clientNom && (
                  <p className="err" role="alert">
                    {t(fieldErrors.clientNom)}
                  </p>
                )}
              </label>
              <label className="fld">
                <span>{t('Téléphone *')}</span>
                <input
                  className={cn('inp', fieldErrors.clientTelephone && 'bad')}
                  type="tel"
                  autoComplete="tel"
                  value={clientTelephone}
                  onChange={saisir('clientTelephone', setClientTelephone)}
                  aria-invalid={Boolean(fieldErrors.clientTelephone)}
                />
                {fieldErrors.clientTelephone && (
                  <p className="err" role="alert">
                    {t(fieldErrors.clientTelephone)}
                  </p>
                )}
              </label>
              <label className="fld">
                <span>{t('Email (optionnel)')}</span>
                <input
                  className={cn('inp', fieldErrors.clientEmail && 'bad')}
                  type="email"
                  autoComplete="email"
                  value={clientEmail}
                  onChange={saisir('clientEmail', setClientEmail)}
                  aria-invalid={Boolean(fieldErrors.clientEmail)}
                />
                {fieldErrors.clientEmail ? (
                  <p className="err" role="alert">
                    {t(fieldErrors.clientEmail)}
                  </p>
                ) : (
                  <p className="hint">
                    {t("Sans email, vous ne recevrez ni confirmation ni rappel : notez simplement votre code de suivi à l'écran suivant.")}
                  </p>
                )}
              </label>
              <label className="fld">
                <span>{t('Note pour le coiffeur (optionnel)')}</span>
                <textarea className="inp" value={notes} onChange={(e) => setNotes(e.target.value)} rows={3} />
              </label>

              <div className="hidden" aria-hidden="true">
                <label htmlFor="website">Site web</label>
                <input id="website" tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
              </div>

              {process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY && (
                <p className="hint" style={{ margin: '4px 0 10px' }}>
                  {t('Vérification de sécurité : elle protège le salon contre les réservations automatiques.')}
                </p>
              )}
              <TurnstileWidget key={turnstileKey} onToken={setTurnstileToken} />

              {submitError && (
                <p className="err" role="alert" style={{ marginBottom: 18 }}>
                  {t(submitError)}
                </p>
              )}

              <button type="button" className="btn btn-ghost btn-sm back" onClick={() => setStep(2)}>
                <ChevronLeft className="size-4" aria-hidden="true" /> {t('Retour')}
              </button>
            </form>
          )}
        </div>

        {/* ───────── Billet récapitulatif ───────── */}
        <aside aria-label={t('Récapitulatif de votre rendez-vous')}>
          <div className="tk">
            <div className="tk-p">
              <div className="lbl">{t('Votre rendez-vous')}</div>
              {coiffeur ? (
                <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginTop: 22 }}>
                  <PortraitRond portrait={coiffeur.portrait} nom={`${coiffeur.prenom} ${coiffeur.nom}`} taille={60} />
                  <div>
                    <div style={{ font: '400 30px/1.05 var(--mc-serif)' }}>
                      {coiffeur.prenom} {coiffeur.nom}
                    </div>
                    <div className="mut" style={{ marginTop: 6, fontSize: 13 }}>
                      {coiffeur.role}
                    </div>
                  </div>
                </div>
              ) : (
                <p className="mut" style={{ margin: '22px 0 0', fontSize: 14, lineHeight: 1.6 }}>
                  {t('Choisissez un coiffeur pour commencer votre réservation.')}
                </p>
              )}
              <div style={{ marginTop: 20, fontSize: 14.5, color: 'var(--mc-soft)' }}>
                {service ? `${service.nom} · ${t('{n} min', { n: service.duree })}` : <span className="mut">{t('Prestation à choisir')}</span>}
              </div>
            </div>
            <div className="tk-cut" />
            <div className="tk-p">
              <div className="lbl dim" style={{ fontSize: 10.5 }}>
                {t('Date')}
              </div>
              <div className="val">{date && step >= 2 ? dateLongue(date, langue) : '—'}</div>
              <div className="lbl dim" style={{ marginTop: 22, fontSize: 10.5 }}>
                {t('Heure')}
              </div>
              <div className="big">{heureDebut && heureFin ? `${heureDebut} — ${heureFin}` : '– – : – –'}</div>
            </div>
            <div className="tk-cut" />
            <div className="tk-p">
              <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between' }}>
                <span className="lbl dim" style={{ fontSize: 10.5 }}>
                  {t('Total à régler au salon')}
                </span>
                <span style={{ font: '600 20px/1 var(--mc-sans)', color: 'var(--mc-gold-ink)', fontVariantNumeric: 'tabular-nums' }}>
                  {service ? formatPrix(service.prix) : '—'}
                </span>
              </div>
              <div className="bars" aria-hidden="true" style={{ marginTop: 22 }} />
              {step === 2 && (
                <button type="button" className="btn btn-gold" style={{ width: '100%', marginTop: 24 }} disabled={!peutContinuer} onClick={() => setStep(3)}>
                  {t('Continuer')}
                </button>
              )}
              {step === 3 && (
                <button type="submit" form="coord-form" className="btn btn-gold" style={{ width: '100%', marginTop: 24 }} disabled={submitting}>
                  {submitting ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : null}
                  {t('Confirmer la réservation')}
                </button>
              )}
            </div>
          </div>
          <ul className="assure">
            <li>
              <Check className="size-4" aria-hidden="true" />
              {t('Confirmation immédiate, sans validation manuelle.')}
            </li>
            <li>
              <Check className="size-4" aria-hidden="true" />
              {t("Annulation possible jusqu'à 2 h avant le rendez-vous.")}
            </li>
          </ul>
        </aside>
      </div>

      {/* Barre fixe sur mobile : le billet reste visible pendant le défilement */}
      {afficherBarre && actionMobile && (
        <div className="mbar">
          {step === 1 ? (
            <div>
              <div className="lbl dim" style={{ fontSize: 9.5 }}>
                {pack ? t('Pack « {nom} »', { nom: pack.nom }) : t(choisies.length > 1 ? '{n} prestations' : '{n} prestation', { n: choisies.length })}
              </div>
              <div className="t">{service ? formatPrix(service.prix) : ''}</div>
              <div className="s">{service ? t('{n} min', { n: service.duree }) : ''}</div>
            </div>
          ) : (
            <div>
              <div className="lbl dim" style={{ fontSize: 9.5 }}>
                {t('Récapitulatif')}{date ? ` · ${dateLongue(date, langue)}` : ''}
              </div>
              <div className="t">{heureDebut && heureFin ? `${heureDebut} — ${heureFin}` : '– – : – –'}</div>
              <div className="px">{service ? formatPrix(service.prix) : ''}</div>
            </div>
          )}
          {step === 1 ? (
            <button type="button" className="btn btn-gold btn-sm" onClick={() => setStep(2)}>
              {actionMobile}
            </button>
          ) : step === 2 ? (
            <button type="button" className="btn btn-gold btn-sm" disabled={!peutContinuer} onClick={() => setStep(3)}>
              {actionMobile}
            </button>
          ) : (
            <button type="submit" form="coord-form" className="btn btn-gold btn-sm" disabled={submitting}>
              {actionMobile}
            </button>
          )}
        </div>
      )}
    </div>
  )
}
