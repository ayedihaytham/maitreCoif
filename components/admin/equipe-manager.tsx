'use client'

import { useRef, useState } from 'react'
import { Camera, Loader2, Mail, Pencil, Plus, Star, User, UserX, X, Trash2, UserCheck } from 'lucide-react'

import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { cn } from '@/lib/utils'
import { resizeImageToDataUrl } from '@/lib/image-client'
import { attribuerPortraits } from '@/lib/portraits'
import { PortraitRond } from '@/components/site/portrait'
import type { Role } from '@prisma/client'
import { useT } from '@/components/i18n/langue'
import { n_ } from '@/lib/i18n'

interface Coiffeur {
  id: string
  nom: string
  prenom: string
  email: string
  telephone: string | null
  role: Role
  photo: string | null
  specialites: string[]
  bio: string | null
  actif: boolean
  pauseDebut: string | null
  pauseFin: string | null
}

interface Disponibilite {
  jourSemaine: number
  heureDebut: string
  heureFin: string
}

const JOURS = [
  { value: 1, label: n_('Lundi') },
  { value: 2, label: n_('Mardi') },
  { value: 3, label: n_('Mercredi') },
  { value: 4, label: n_('Jeudi') },
  { value: 5, label: n_('Vendredi') },
  { value: 6, label: n_('Samedi') },
  { value: 0, label: n_('Dimanche') },
]

const emptyForm = {
  nom: '',
  prenom: '',
  email: '',
  telephone: '',
  bio: '',
  specialites: '',
  role: 'COIFFEUR' as Role,
  photo: '',
  pauseDebut: '',
  pauseFin: '',
}

const MESSAGES_INVITATION: Record<string, string> = {
  envoyee:
    n_("Invitation envoyée par email. Le compte Clerk est créé quand la personne ouvre le lien et choisit son mot de passe ; d'ici là, elle apparaît dans Clerk (Users, Invitations)."),
  deja_inscrit: n_("Cette adresse a déjà un compte Clerk : elle peut se connecter à l'espace salon (« Mot de passe oublié » si besoin)."),
  non_configure: n_('Aucune invitation envoyée : la configuration de Clerk ou du sous-domaine salon est incomplète.'),
  echec: n_("Clerk a refusé l'invitation. Corrigez la cause, puis utilisez le bouton « Inviter » de ce membre."),
}

function messageInvitation(statut: unknown, detail: unknown, tr: (s: string, v?: Record<string, string>) => string) {
  const base = MESSAGES_INVITATION[statut as string]
  if (!base) return null
  return typeof detail === 'string' && detail ? tr('{message} Détail : {detail}', { message: tr(base), detail }) : tr(base)
}

export function EquipeManager({ initial }: { initial: Coiffeur[] }) {
  const tr = useT()
  const [equipe, setEquipe] = useState(initial)
  const portraits = attribuerPortraits(equipe)
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<Coiffeur | null>(null)
  const [form, setForm] = useState(emptyForm)
  const [dispos, setDispos] = useState<Record<number, { active: boolean; heureDebut: string; heureFin: string }>>(
    () => Object.fromEntries(JOURS.map((j) => [j.value, { active: false, heureDebut: '10:00', heureFin: '19:30' }])),
  )
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [photoUploading, setPhotoUploading] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [invitingId, setInvitingId] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  function openCreate() {
    setEditing(null)
    setForm(emptyForm)
    setNotice(null)
    setDispos(Object.fromEntries(JOURS.map((j) => [j.value, { active: false, heureDebut: '10:00', heureFin: '19:30' }])))
    setError(null)
    setOpen(true)
  }

  async function openEdit(c: Coiffeur) {
    setEditing(c)
    setForm({
      nom: c.nom,
      prenom: c.prenom,
      email: c.email,
      telephone: c.telephone ?? '',
      bio: c.bio ?? '',
      specialites: c.specialites.join(', '),
      role: c.role,
      photo: c.photo ?? '',
      pauseDebut: c.pauseDebut ?? '',
      pauseFin: c.pauseFin ?? '',
    })
    setError(null)
    setOpen(true)

    const res = await fetch(`/api/admin/equipe/${c.id}/disponibilites`)
    if (res.ok) {
      const data: Disponibilite[] = await res.json()
      const next = Object.fromEntries(
        JOURS.map((j) => {
          const found = data.find((d) => d.jourSemaine === j.value)
          return [j.value, found ? { active: true, heureDebut: found.heureDebut, heureFin: found.heureFin } : { active: false, heureDebut: '10:00', heureFin: '19:30' }]
        }),
      )
      setDispos(next)
    }
  }

  async function handlePhotoChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return

    setError(null)
    setPhotoUploading(true)
    try {
      const dataUrl = await resizeImageToDataUrl(file, 500, 0.85)
      setForm((f) => ({ ...f, photo: dataUrl }))
    } catch (err) {
      setError(err instanceof Error ? err.message : tr("Impossible de traiter l'image."))
    } finally {
      setPhotoUploading(false)
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setLoading(true)
    try {
      const payload = {
        nom: form.nom,
        prenom: form.prenom,
        email: form.email,
        telephone: form.telephone || undefined,
        bio: form.bio || undefined,
        specialites: form.specialites
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        role: form.role,
        photo: form.photo,
        pauseDebut: form.pauseDebut,
        pauseFin: form.pauseFin,
      }

      const res = await fetch(editing ? `/api/admin/equipe/${editing.id}` : '/api/admin/equipe', {
        method: editing ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = await res.json()
      if (!res.ok) {
        setError(typeof data.error === 'string' ? tr(data.error) : tr('Une erreur est survenue.'))
        return
      }

      const coiffeurId = editing ? editing.id : data.id
      await fetch(`/api/admin/equipe/${coiffeurId}/disponibilites`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          disponibilites: Object.entries(dispos)
            .filter(([, v]) => v.active)
            .map(([jourSemaine, v]) => ({ jourSemaine: Number(jourSemaine), heureDebut: v.heureDebut, heureFin: v.heureFin })),
        }),
      })

      if (!editing || data.invitation) setNotice(messageInvitation(data.invitation, data.invitationDetail, tr))

      const refreshed = await fetch('/api/admin/equipe').then((r) => r.json())
      setEquipe(refreshed)
      setOpen(false)
    } finally {
      setLoading(false)
    }
  }

  async function handleInvite(c: Coiffeur) {
    setNotice(null)
    setInvitingId(c.id)
    try {
      const res = await fetch(`/api/admin/equipe/${c.id}/invitation`, { method: 'POST' })
      const data = await res.json()
      setNotice(res.ok ? messageInvitation(data.invitation, data.invitationDetail, tr) : (tr(data.error) ?? tr('Une erreur est survenue.')))
    } catch {
      setNotice(tr('Impossible de contacter le serveur.'))
    } finally {
      setInvitingId(null)
    }
  }

  async function changerActif(c: Coiffeur, actif: boolean) {
    setNotice(null)
    if (!actif && !confirm(tr("Désactiver {prenom} {nom} ? Il n'apparaîtra plus à la réservation et perdra l'accès au back-office. L'historique de ses rendez-vous est conservé et vous pourrez le réactiver.", { prenom: c.prenom, nom: c.nom }))) return
    const res = await fetch(`/api/admin/equipe/${c.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ actif }),
    })
    const data = await res.json().catch(() => ({}))
    if (!res.ok) {
      setNotice(typeof data.error === 'string' ? tr(data.error) : tr('Impossible de modifier ce membre.'))
      return
    }
    setEquipe((prev) => prev.map((e) => (e.id === c.id ? { ...e, actif } : e)))
    setNotice(actif ? tr('{prenom} {nom} est de nouveau actif.', { prenom: c.prenom, nom: c.nom }) : tr('{prenom} {nom} est désactivé.', { prenom: c.prenom, nom: c.nom }))
  }

  async function supprimer(c: Coiffeur) {
    setNotice(null)
    const nom = `${c.prenom} ${c.nom}`
    if (!confirm(tr('Supprimer définitivement {nom} ? Ses horaires seront effacés. Cette action est irréversible.', { nom }))) return

    let res = await fetch(`/api/admin/equipe/${c.id}`, { method: 'DELETE' })
    let data = await res.json().catch(() => ({}))

    // Des rendez-vous sont à son nom : on montre ce qui disparaîtrait et on demande une 2e confirmation.
    if (res.status === 409 && data.rendezVous) {
      const { total, aVenir, passes } = data.rendezVous as { total: number; aVenir: number; passes: number }
      const detail = [
        passes > 0 ? tr("{passes} rendez-vous terminé(s) ou annulé(s) (leur historique et le chiffre d'affaires associé seront effacés)", { passes }) : '',
        aVenir > 0 ? tr("{aVenir} rendez-vous à venir (les clients qui ont laissé un email seront prévenus de l'annulation)", { aVenir }) : '',
      ]
        .filter(Boolean)
        .join('\n- ')
      if (
        !confirm(
          tr("{nom} a {total} rendez-vous :\n- {detail}\n\nLes supprimer avec lui, définitivement ?\n\nPour garder l'historique, annulez ici et choisissez plutôt « Désactiver ».", { nom, total, detail }),
        )
      )
        return
      res = await fetch(`/api/admin/equipe/${c.id}?cascade=1`, { method: 'DELETE' })
      data = await res.json().catch(() => ({}))
    }

    if (!res.ok) {
      setNotice(tr(data.error) ?? tr('Suppression impossible.'))
      return
    }
    setEquipe((prev) => prev.filter((e) => e.id !== c.id))
    setNotice(
      data.rendezVousSupprimes
        ? data.clientsPrevenus
          ? tr('{nom} a été supprimé avec {n} rendez-vous ; {clients} client(s) prévenu(s) par email.', { nom, n: data.rendezVousSupprimes, clients: data.clientsPrevenus })
          : tr('{nom} a été supprimé avec {n} rendez-vous.', { nom, n: data.rendezVousSupprimes })
        : tr('{nom} a été supprimé.', { nom }),
    )
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 22 }}>
        <button type="button" className="ad-btn gold" onClick={openCreate}>
          <Plus aria-hidden="true" /> {tr('Ajouter un coiffeur')}
        </button>
      </div>

      {notice && (
        <p role="status" className="ad-note">
          {notice}
        </p>
      )}

      <div className="ad-list">
        {portraits.map((c) => (
          <article key={c.id} className={`ad-card ad-item${c.actif ? '' : ' off'}`}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 18, minWidth: 0 }}>
              <PortraitRond portrait={c.portrait} nom={`${c.prenom} ${c.nom}`} taille={64} />
              <div style={{ minWidth: 0 }}>
                <div className="nm">
                  {c.prenom} {c.nom}
                </div>
                <div className="sub" style={{ overflowWrap: 'anywhere' }}>
                  {c.email}
                  {c.telephone ? ` · ${c.telephone}` : ''}
                  {c.pauseDebut && c.pauseFin ? tr(' · pause {pauseDebut}–{pauseFin}', { pauseDebut: c.pauseDebut, pauseFin: c.pauseFin }) : ''}
                </div>
                <div className="meta">
                  {c.role === 'ADMIN' && (
                    <span className="ad-tag">
                      <Star className="size-3" aria-hidden="true" /> {tr('Gérant')}
                    </span>
                  )}
                  {!c.actif && <span className="ad-tag mut">{tr('Désactivé')}</span>}
                  {c.specialites.map((sp) => (
                    <span className="ad-tag mut" key={sp}>
                      {sp}
                    </span>
                  ))}
                </div>
              </div>
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              <button type="button" className="ad-btn line sm" onClick={() => openEdit(c)}>
                <Pencil aria-hidden="true" /> {tr('Modifier')}
              </button>
              {c.actif && (
                <button type="button" className="ad-btn line sm" disabled={invitingId === c.id} onClick={() => handleInvite(c)}>
                  {invitingId === c.id ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Mail aria-hidden="true" />} {tr('Inviter')}
                </button>
              )}
              {c.actif ? (
                <button type="button" className="ad-btn danger sm" onClick={() => changerActif(c, false)}>
                  <UserX aria-hidden="true" /> {tr('Désactiver')}
                </button>
              ) : (
                <button type="button" className="ad-btn line sm" onClick={() => changerActif(c, true)}>
                  <UserCheck aria-hidden="true" /> {tr('Activer')}
                </button>
              )}
              <button type="button" className="ad-btn danger sm" onClick={() => supprimer(c)}>
                <Trash2 aria-hidden="true" /> {tr('Supprimer')}
              </button>
            </div>
          </article>
        ))}
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[85vh] max-w-lg overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>{editing ? tr('Modifier le coiffeur') : tr('Ajouter un coiffeur')}</DialogTitle>
            <DialogDescription>
              {editing ? tr('Mettez à jour les informations et les disponibilités.') : tr("Créez un compte pour un nouveau membre de l'équipe.")}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <Label>{tr('Photo')}</Label>
              <div className="mt-1.5 flex items-center gap-4">
                <div className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-full border border-gold/30 bg-anthracite">
                  {photoUploading ? (
                    <Loader2 className="size-5 animate-spin text-muted-foreground" />
                  ) : form.photo ? (
                    <img src={form.photo} alt="" className="size-full object-cover" />
                  ) : (
                    <User className="size-6 text-muted-foreground" />
                  )}
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handlePhotoChange}
                />
                <Button type="button" variant="outline" size="sm" onClick={() => fileInputRef.current?.click()} disabled={photoUploading}>
                  <Camera className="size-3.5" /> {form.photo ? tr('Changer') : tr('Choisir une photo')}
                </Button>
                {form.photo && (
                  <Button type="button" variant="ghost" size="sm" onClick={() => setForm((f) => ({ ...f, photo: '' }))}>
                    <X className="size-3.5" /> {tr('Retirer')}
                  </Button>
                )}
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <Label htmlFor="prenom">{tr('Prénom')}</Label>
                <Input id="prenom" required value={form.prenom} onChange={(e) => setForm((f) => ({ ...f, prenom: e.target.value }))} className="mt-1.5" />
              </div>
              <div>
                <Label htmlFor="nom">{tr('Nom')}</Label>
                <Input id="nom" required value={form.nom} onChange={(e) => setForm((f) => ({ ...f, nom: e.target.value }))} className="mt-1.5" />
              </div>
            </div>
            <div>
              <Label htmlFor="email">{tr('Email')}</Label>
              <Input id="email" type="email" required value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} className="mt-1.5" />
            </div>
            <div>
              <Label htmlFor="telephone">{tr('Téléphone')}</Label>
              <Input id="telephone" value={form.telephone} onChange={(e) => setForm((f) => ({ ...f, telephone: e.target.value }))} className="mt-1.5" />
            </div>
            {/* Champs « Spécialités » et « Bio » masqués du formulaire (les valeurs existantes en base sont conservées et renvoyées telles quelles). */}
            <div>
              <Label>{tr('Rôle')}</Label>
              <Select value={form.role} onValueChange={(v) => setForm((f) => ({ ...f, role: v as Role }))}>
                <SelectTrigger className="mt-1.5 w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="COIFFEUR">{tr('Coiffeur')}</SelectItem>
                  <SelectItem value="ADMIN">{tr('Administrateur (gérant)')}</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <p className="text-[11px] leading-5 text-muted-foreground">
              {editing
                ? tr("Une fois la personne connectée, son accès est lié à son compte Clerk : vous pouvez corriger son email ici sans lui couper l'accès. Tant qu'elle ne s'est jamais connectée, changer son email lui envoie une nouvelle invitation.")
                : tr('Aucun mot de passe à définir : la personne reçoit une invitation par email pour créer son accès.')}
            </p>

            <div>
              <Label>{tr('Pause déjeuner')}</Label>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <Input type="time" aria-label={tr('Début de la pause déjeuner')} value={form.pauseDebut} onChange={(e) => setForm((f) => ({ ...f, pauseDebut: e.target.value }))} className="w-32" />
                <span className="text-xs text-muted-foreground">à</span>
                <Input type="time" aria-label={tr('Fin de la pause déjeuner')} value={form.pauseFin} onChange={(e) => setForm((f) => ({ ...f, pauseFin: e.target.value }))} className="w-32" />
                {(form.pauseDebut || form.pauseFin) && (
                  <button type="button" className="text-xs text-muted-foreground underline" onClick={() => setForm((f) => ({ ...f, pauseDebut: '', pauseFin: '' }))}>
                    {tr('Retirer')}
                  </button>
                )}
              </div>
              <p className="mt-1.5 text-[11px] leading-5 text-muted-foreground">{tr("Aucun rendez-vous n'est proposé pendant la pause, chaque jour travaillé. Laissez vide s'il n'y en a pas.")}</p>
            </div>

            <div>
              <Label>{tr('Disponibilités hebdomadaires')}</Label>
              <div className="mt-2 space-y-2">
                {JOURS.map((j) => {
                  const d = dispos[j.value]
                  return (
                    <div key={j.value} className={cn('flex flex-wrap items-center gap-3 border p-2.5', d.active ? 'border-gold/50' : 'border-border/50')}>
                      <button
                        type="button"
                        onClick={() => setDispos((prev) => ({ ...prev, [j.value]: { ...prev[j.value], active: !prev[j.value].active } }))}
                        className={cn(
                          'w-24 shrink-0 border px-2 py-1 text-[10px] uppercase tracking-[0.1em]',
                          d.active ? 'border-gold bg-gold text-background' : 'border-border/70 text-muted-foreground',
                        )}
                      >
                        {tr(j.label)}
                      </button>
                      {d.active && (
                        <>
                          <Input
                            type="time"
                            value={d.heureDebut}
                            onChange={(e) => setDispos((prev) => ({ ...prev, [j.value]: { ...prev[j.value], heureDebut: e.target.value } }))}
                            className="w-28"
                          />
                          <span className="text-xs text-muted-foreground">à</span>
                          <Input
                            type="time"
                            value={d.heureFin}
                            onChange={(e) => setDispos((prev) => ({ ...prev, [j.value]: { ...prev[j.value], heureFin: e.target.value } }))}
                            className="w-28"
                          />
                        </>
                      )}
                    </div>
                  )
                })}
              </div>
            </div>

            {error && <p className="text-xs text-destructive">{error}</p>}

            <DialogFooter>
              <Button type="submit" disabled={loading || photoUploading}>
                {loading && <Loader2 className="size-4 animate-spin" />}
                {tr('Enregistrer')}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
