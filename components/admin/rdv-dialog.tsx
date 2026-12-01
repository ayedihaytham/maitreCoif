'use client'

import { useEffect, useState } from 'react'
import { Loader2 } from 'lucide-react'

import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { cn } from '@/lib/utils'
import { useT } from '@/components/i18n/langue'
import { n_ } from '@/lib/i18n'

interface Coiffeur {
  id: string
  nom: string
  prenom: string
}

interface Service {
  id: string
  nom: string
  duree: number
}

export interface RdvADeplacer {
  id: string
  coiffeurId: string
  clientNom: string
  service: { ids: string[]; nom: string; duree: number }
}

type Props = {
  open: boolean
  onOpenChange: (open: boolean) => void
  coiffeurs: Coiffeur[]
  /** Coiffeur présélectionné (colonne cliquée ou planning perso). */
  defaultCoiffeurId: string
  defaultDate: string
  /** Un coiffeur simple ne peut pas changer de coiffeur. */
  coiffeurFige: boolean
  /** Absent = création ; présent = déplacement de ce rendez-vous. */
  deplacement?: RdvADeplacer | null
  onDone: () => void
}

const selectClass = 'mt-1.5 h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm'

export function RdvDialog({ open, onOpenChange, coiffeurs, defaultCoiffeurId, defaultDate, coiffeurFige, deplacement, onDone }: Props) {
  const tr = useT()
  const deplace = Boolean(deplacement)
  const [services, setServices] = useState<Service[]>([])
  const [coiffeurId, setCoiffeurId] = useState(defaultCoiffeurId)
  const [choisis, setChoisis] = useState<string[]>([])
  const [date, setDate] = useState(defaultDate)
  const [heureDebut, setHeureDebut] = useState('')
  const [horsHoraires, setHorsHoraires] = useState(false)
  const [creneaux, setCreneaux] = useState<string[]>([])
  const [loadingCreneaux, setLoadingCreneaux] = useState(false)
  const [clientNom, setClientNom] = useState('')
  const [clientTelephone, setClientTelephone] = useState('')
  const [clientEmail, setClientEmail] = useState('')
  const [notes, setNotes] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Réinitialise le formulaire à chaque ouverture.
  useEffect(() => {
    if (!open) return
    setCoiffeurId(deplacement?.coiffeurId ?? defaultCoiffeurId)
    setChoisis([])
    setDate(defaultDate)
    setHeureDebut('')
    setHorsHoraires(false)
    setClientNom('')
    setClientTelephone('')
    setClientEmail('')
    setNotes('')
    setError(null)
  }, [open, deplacement, defaultCoiffeurId, defaultDate])

  useEffect(() => {
    if (!open || deplace) return
    fetch('/api/services')
      .then((r) => r.json())
      .then((data) => setServices(Array.isArray(data) ? data : []))
      .catch(() => {})
  }, [open, deplace])

  // Pour un déplacement on reprend le service du rendez-vous (donc sa durée).
  const serviceIdEffectif = (deplace ? deplacement?.service.ids : choisis)?.join(',') || undefined

  useEffect(() => {
    if (!open || !coiffeurId || !serviceIdEffectif || !date) {
      setCreneaux([])
      return
    }
    setLoadingCreneaux(true)
    setHeureDebut('')
    const controller = new AbortController()
    fetch(`/api/disponibilites?coiffeurId=${coiffeurId}&serviceId=${serviceIdEffectif}&date=${date}`, { signal: controller.signal })
      .then((r) => r.json())
      .then((data) => setCreneaux(data.creneaux ?? []))
      .catch(() => {})
      .finally(() => setLoadingCreneaux(false))
    return () => controller.abort()
  }, [open, coiffeurId, serviceIdEffectif, date])

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    if (!deplace && choisis.length === 0) {
      setError(tr('Choisissez au moins une prestation.'))
      return
    }
    if (!heureDebut) {
      setError(tr('Choisissez un créneau.'))
      return
    }
    setSubmitting(true)
    try {
      const res = deplace
        ? await fetch(`/api/rendez-vous/${deplacement!.id}/deplacer`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ date, heureDebut, coiffeurId }),
          })
        : await fetch('/api/admin/rendez-vous', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              coiffeurId,
              serviceIds: choisis,
              date,
              heureDebut,
              clientNom: clientNom.trim(),
              clientTelephone: clientTelephone.trim(),
              clientEmail: clientEmail.trim() || undefined,
              notes: notes.trim() || undefined,
            }),
          })
      const data = await res.json()
      if (!res.ok) {
        setError(typeof data.error === 'string' ? tr(data.error) : tr('Données invalides, vérifiez le formulaire.'))
        return
      }
      onOpenChange(false)
      onDone()
    } catch {
      setError(tr('Impossible de contacter le serveur.'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{deplace ? tr('Déplacer le rendez-vous') : tr('Nouveau rendez-vous')}</DialogTitle>
          <DialogDescription>
            {deplace
              ? tr("{clientNom} — {nom} ({duree} min). Le client est prévenu par email s'il en a renseigné un.", { clientNom: deplacement!.clientNom, nom: deplacement!.service.nom, duree: deplacement!.service.duree })
              : tr('Réservation saisie pour un client (appel, passage au salon). Il est prévenu par WhatsApp et par email si possible.')}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <Label htmlFor="rdv-coiffeur">{tr('Coiffeur')}</Label>
            <select
              id="rdv-coiffeur"
              value={coiffeurId}
              onChange={(e) => setCoiffeurId(e.target.value)}
              disabled={coiffeurFige}
              className={selectClass}
            >
              {coiffeurs.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.prenom} {c.nom}
                </option>
              ))}
            </select>
          </div>

          {!deplace && (
            <fieldset>
              <legend className="text-sm font-medium">{tr('Prestations (une ou plusieurs)')}</legend>
              <div className="mt-1.5 max-h-44 space-y-1 overflow-y-auto rounded-md border border-input p-2">
                {services.map((s) => (
                  <label key={s.id} className="flex cursor-pointer items-center gap-2.5 rounded px-1.5 py-1 text-sm hover:bg-muted/40">
                    <input
                      type="checkbox"
                      checked={choisis.includes(s.id)}
                      onChange={(e) => setChoisis((c) => (e.target.checked ? [...c, s.id] : c.filter((x) => x !== s.id)))}
                    />
                    <span className="flex-1">{s.nom}</span>
                    <span className="text-xs text-muted-foreground">{s.duree} {tr('min')}</span>
                  </label>
                ))}
              </div>
              {choisis.length > 1 && (
                <p className="mt-1.5 text-[11px] text-muted-foreground">
                  {tr('Durée totale :')}{' '}{services.filter((s) => choisis.includes(s.id)).reduce((t, s) => t + s.duree, 0)} {tr('min')}
                </p>
              )}
            </fieldset>
          )}

          <div>
            <Label htmlFor="rdv-date">{tr('Date')}</Label>
            <Input id="rdv-date" type="date" required value={date} onChange={(e) => setDate(e.target.value)} className="mt-1.5" />
          </div>

          <div>
            <p className="text-[10px] uppercase tracking-[0.16em] text-muted-foreground">{tr('Créneaux libres')}</p>
            {loadingCreneaux ? (
              <p className="mt-2 flex items-center gap-2 text-xs text-muted-foreground">
                <Loader2 className="size-3.5 animate-spin" /> {tr('Chargement…')}
              </p>
            ) : horsHoraires ? (
              <div className="mt-2">
                <Label htmlFor="rdv-heure">{tr('Heure de début')}</Label>
                <Input
                  id="rdv-heure"
                  type="time"
                  step={300}
                  required
                  value={heureDebut}
                  onChange={(e) => setHeureDebut(e.target.value)}
                  className="mt-1.5 w-32"
                />
                <p className="mt-1.5 text-[11px] text-muted-foreground">
                  {tr('Hors horaires habituels : seuls les chevauchements, fermetures et dates passées restent refusés.')}
                </p>
              </div>
            ) : !serviceIdEffectif ? (
              <p className="mt-2 text-xs text-muted-foreground">{tr("Choisissez d'abord une prestation.")}</p>
            ) : creneaux.length === 0 ? (
              <p className="mt-2 text-xs text-muted-foreground">{tr('Aucun créneau libre ce jour-là (horaires, fermeture ou complet).')}</p>
            ) : (
              <div className="mt-2 flex flex-wrap gap-2">
                {creneaux.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setHeureDebut(c)}
                    aria-pressed={heureDebut === c}
                    className={cn(
                      'border px-3 py-1.5 text-xs transition-colors',
                      heureDebut === c ? 'border-gold bg-gold text-background' : 'border-border/70 hover:border-gold/60',
                    )}
                  >
                    {c}
                  </button>
                ))}
              </div>
            )}
          </div>

          <label className="flex min-h-8 items-center gap-2 text-xs text-muted-foreground">
            <input
              type="checkbox"
              checked={horsHoraires}
              onChange={(e) => {
                setHorsHoraires(e.target.checked)
                setHeureDebut('')
              }}
            />
            {tr('Choisir une heure hors des créneaux proposés')}
          </label>

          {!deplace && (
            <>
              <div>
                <Label htmlFor="rdv-nom">{tr('Nom du client *')}</Label>
                <Input id="rdv-nom" required minLength={2} value={clientNom} onChange={(e) => setClientNom(e.target.value)} className="mt-1.5" />
              </div>
              <div>
                <Label htmlFor="rdv-tel">{tr('Téléphone *')}</Label>
                <Input id="rdv-tel" type="tel" required minLength={6} value={clientTelephone} onChange={(e) => setClientTelephone(e.target.value)} className="mt-1.5" />
              </div>
              <div>
                <Label htmlFor="rdv-email">{tr('Email (optionnel)')}</Label>
                <Input id="rdv-email" type="email" value={clientEmail} onChange={(e) => setClientEmail(e.target.value)} className="mt-1.5" />
              </div>
              <div>
                <Label htmlFor="rdv-notes">{tr('Note (optionnel)')}</Label>
                <Input id="rdv-notes" maxLength={500} value={notes} onChange={(e) => setNotes(e.target.value)} className="mt-1.5" />
              </div>
            </>
          )}

          {error && <p className="text-xs text-destructive">{error}</p>}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              {tr('Annuler')}
            </Button>
            <Button type="submit" disabled={submitting || !heureDebut}>
              {submitting && <Loader2 className="size-4 animate-spin" />}
              {deplace ? tr('Déplacer') : tr('Créer le rendez-vous')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
