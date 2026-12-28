<template>
  <section :class="{ 'projection-mode': modeProjection }">
    <div class="live-header">
      <div class="live-title-block">
        <h1 class="live-title">
          {{ feuille?.seance?.module?.code }}: {{ feuille?.seance?.groupe?.nom }}
        </h1>
        <p v-if="feuille" class="text-muted live-subtitle">
          {{ feuille.seance.module.intitule }}
          <template v-if="feuille.seance.groupe?.option">
            · Option {{ feuille.seance.groupe.option }}
          </template>
          · {{ formatDateHeure(feuille.seance.debut) }} →
          {{ formatHeure(feuille.seance.fin) }}
        </p>
      </div>
      <div class="flex-wrap live-actions">
        <span :class="['badge', sseConnecte ? 'badge-success' : 'badge-info']">
          {{ sseConnecte ? 'Temps réel actif' : 'Synchro auto' }}
        </span>
        <button type="button" class="btn-secondary" @click="modeProjection = !modeProjection">
          {{ modeProjection ? 'Quitter plein écran' : 'Mode projection' }}
        </button>
        <button
          v-if="etat?.ouvert"
          type="button"
          class="btn-danger"
          @click="confirmerCloture = true"
        >
          Clôturer la séance
        </button>
        <router-link :to="`/enseignant/seances/${seanceId}/feuille`" class="btn btn-secondary">
          Feuille & PDF
        </router-link>
      </div>
    </div>

    <div v-if="erreur" class="alert alert-error" role="alert">{{ erreur }}</div>

    <div v-if="etat && !etat.ouvert" class="alert alert-warning flex-between">
      <span>Cette séance est actuellement <strong>{{ etat.statut }}</strong>.</span>
      <button
        v-if="etat.statut === 'planifiee'"
        type="button"
        class="btn-success"
        @click="ouvrir"
      >
        Ouvrir maintenant
      </button>
    </div>

    <div v-if="etat?.ouvert" class="card" style="margin-bottom: 1rem; text-align: center">
      <QrDisplay
        :seance-id="seanceId"
        :jeton="etat.jeton"
        :code-court="etat.codeCourt"
        :base-url="etat.qrBaseUrl || ''"
        :secondes-restantes="secondesRestantes"
        :projection="modeProjection"
      />
    </div>

    <div v-if="!modeProjection && feuille" class="card" style="margin-bottom: 1rem">
      <div class="flex-between" style="margin-bottom: 0.65rem">
        <strong>Compteurs en direct</strong>
        <button type="button" class="btn-secondary btn-xs" @click="rafraichirTout">
          Actualiser
        </button>
      </div>
      <PresenceCounter
        :effectif="totauxLive.effectif"
        :presents="totauxLive.presents"
        :retards="totauxLive.retards"
        :absents="totauxLive.absents"
        :total-assistes="totauxLive.totalAssistes"
      />
    </div>

    <!-- Tentatives de pointage refusées (jamais comptées comme présence ; traces conservées dans l'audit) -->
    <div v-if="!modeProjection && feuille" class="card" :class="{ 'refused-card': tentativesRefusees.length > 0 }" style="margin-bottom: 1rem">
      <div class="flex-between" style="margin-bottom: 0.6rem">
        <div class="flex-wrap">
          <h2 style="margin: 0; font-size: 1.1rem">
            Tentatives de pointage refusées ({{ tentativesRefusees.length }})
          </h2>
          <span v-if="tentativesRefusees.length > 0" class="badge badge-danger">Non comptabilisées</span>
        </div>
        <button
          v-if="tentativesRefusees.length > 0"
          type="button"
          class="btn-secondary btn-xs btn-clear-refused"
          :disabled="masquageEnCours"
          @click="confirmerEffacerTentatives = true"
        >
          Effacer la liste
        </button>
      </div>

      <p v-if="tentativesRefusees.length === 0" class="text-muted" style="margin: 0.25rem 0">
        Aucune tentative de pointage refusée
      </p>

      <template v-else>
        <p class="text-muted" style="margin: 0 0 0.75rem; font-size: 0.88rem">
          Ces tentatives ont été bloquées par la sécurité anti-partage d’appareils et ne sont pas
          enregistrées comme présences. Les retirer ici ne supprime pas les journaux de sécurité.
        </p>
        <div class="refused-list">
          <div v-for="t in tentativesRefusees" :key="t.id" class="refused-item">
            <div class="refused-info">
              <div class="refused-top">
                <strong>{{ t.etudiantNom }}</strong>
                <span class="text-muted refused-time">{{ formatDateHeureSecondes(t.heure) }}</span>
              </div>
              <div class="refused-motif">{{ t.motif }}</div>
            </div>
            <div class="refused-action">
              <span v-if="t.dejaPresent" class="badge badge-success">Déjà présent</span>
              <span v-else-if="t.dejaAutorise" class="badge badge-info">Autorisation accordée</span>
              <button
                v-else-if="t.peutAutoriser"
                type="button"
                class="btn-secondary btn-sm"
                @click="ouvrirAutorisation(t)"
              >
                Autoriser appareil
              </button>
              <button
                type="button"
                class="refused-trash-btn"
                aria-label="Retirer cette tentative de la liste"
                title="Retirer de la liste (conservée dans le journal d’audit)"
                @click="masquerUneTentative(t.id)"
              >
                <svg
                  viewBox="0 0 24 24"
                  width="18"
                  height="18"
                  fill="none"
                  stroke="currentColor"
                  stroke-width="2"
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  aria-hidden="true"
                >
                  <path d="M3 6h18" />
                  <path d="M8 6V4h8v2" />
                  <path d="M19 6l-1 14H6L5 6" />
                  <path d="M10 11v6" />
                  <path d="M14 11v6" />
                </svg>
              </button>
            </div>
          </div>
        </div>
      </template>
    </div>

    <!-- Couture réservée au futur module IA (Section 8) -->
    <div v-if="!modeProjection" class="card" style="margin-bottom: 1rem">
      <RisquesPanel :seance-id="seanceId" />
    </div>

    <div v-if="!modeProjection && feuille" class="card">
      <div class="flex-between" style="margin-bottom: 0.75rem">
        <div>
          <h2 style="margin: 0">Liste des présences en direct</h2>
          <p class="text-muted" style="margin: 0.2rem 0 0; font-size: 0.86rem">
            Module {{ feuille.seance.module.code }} · {{ feuille.seance.groupe.nom }}
            <template v-if="feuille.seance.groupe?.option">
              · Option {{ feuille.seance.groupe.option }}
            </template>
          </p>
        </div>
        <div class="live-filter-tabs">
          <button
            type="button"
            :class="['btn-xs', filtreListe === 'tous' ? 'btn-primary' : 'btn-secondary']"
            @click="filtreListe = 'tous'"
          >
            Tous ({{ totauxLive.effectif }})
          </button>
          <button
            type="button"
            :class="['btn-xs', filtreListe === 'pointes' ? 'btn-primary' : 'btn-secondary']"
            @click="filtreListe = 'pointes'"
          >
            Pointés ({{ totauxLive.totalAssistes }})
          </button>
          <button
            type="button"
            :class="['btn-xs', filtreListe === 'absents' ? 'btn-primary' : 'btn-secondary']"
            @click="filtreListe = 'absents'"
          >
            Absents ({{ totauxLive.absents }})
          </button>
        </div>
      </div>
      <GaleriePhotos :lignes="lignesLive" style="margin-bottom: 0.75rem" />
      <PresenceTable
        :lignes="lignesFiltrees"
        :afficher-groupe="true"
        :groupe-fallback="feuille.seance.groupe?.nom || ''"
        :option-fallback="feuille.seance.groupe?.option || ''"
      />
    </div>

    <div v-if="cibleAutorisation" class="dialog-backdrop" role="dialog" aria-modal="true">
      <div class="card dialog-box">
        <h3 style="margin-top: 0">Autorisation exceptionnelle d’appareil</h3>
        <p>
          Étudiant : <strong>{{ cibleAutorisation.etudiantNom }}</strong>
        </p>
        <p class="text-muted" style="font-size: 0.9rem">
          Autorisation ponctuelle à usage unique pour cette séance uniquement. L’appareil de
          confiance habituel de l’étudiant n’est pas modifié.
        </p>
        <div v-if="erreurAutorisation" class="alert alert-error" role="alert">
          {{ erreurAutorisation }}
        </div>
        <div class="form-group">
          <label for="live-auth-motif">Motif (tracé dans le journal d’audit)</label>
          <input
            id="live-auth-motif"
            v-model="motifAutorisation"
            type="text"
            class="form-control"
            placeholder="Ex. Téléphone déchargé, appareil emprunté vérifié..."
            required
          />
        </div>
        <div class="flex-wrap" style="justify-content: flex-end">
          <button type="button" class="btn-secondary" @click="cibleAutorisation = null">
            Annuler
          </button>
          <button
            type="button"
            class="btn-primary"
            :disabled="envoiAutorisation"
            @click="validerAutorisation"
          >
            {{ envoiAutorisation ? 'Enregistrement...' : 'Autoriser pour cette séance' }}
          </button>
        </div>
      </div>
    </div>

    <ConfirmDialog
      :ouvert="confirmerCloture"
      titre="Clôturer la séance ?"
      message="Aucun étudiant ne pourra plus pointer après la clôture."
      label-confirmer="Clôturer"
      :danger="true"
      @annuler="confirmerCloture = false"
      @confirmer="cloturer"
    />

    <ConfirmDialog
      :ouvert="confirmerEffacerTentatives"
      titre="Effacer la liste des tentatives refusées ?"
      message="Les tentatives seront retirées de cet affichage. Les traces de sécurité restent conservées dans le journal d’audit."
      label-confirmer="Effacer la liste"
      :danger="true"
      @annuler="confirmerEffacerTentatives = false"
      @confirmer="effacerToutesTentatives"
    />
  </section>
</template>

<script setup>
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { pb } from '@/lib/pb.js'
import { apiRequest } from '@/lib/api.js'
import { formatDateHeure, formatDateHeureSecondes, formatHeure } from '@/lib/format.js'
import { useAuthStore } from '@/stores/auth.js'
import { useToastStore } from '@/stores/toast.js'
import QrDisplay from '@/components/QrDisplay.vue'
import PresenceCounter from '@/components/PresenceCounter.vue'
import PresenceTable from '@/components/PresenceTable.vue'
import GaleriePhotos from '@/components/GaleriePhotos.vue'
import ConfirmDialog from '@/components/ConfirmDialog.vue'
import RisquesPanel from '@/components/RisquesPanel.vue'

const route = useRoute()
const auth = useAuthStore()
const toast = useToastStore()

const seanceId = route.params.id
const etat = ref(null)
const feuille = ref(null)
const presencesLive = ref([])
const tentativesRefusees = ref([])
const erreur = ref('')
const modeProjection = ref(route.query.projection === '1')
const confirmerCloture = ref(false)
const confirmerEffacerTentatives = ref(false)
const masquageEnCours = ref(false)
const secondesRestantes = ref(null)
const sseConnecte = ref(false)
const filtreListe = ref('tous')

const cibleAutorisation = ref(null)
const motifAutorisation = ref('')
const erreurAutorisation = ref('')
const envoiAutorisation = ref(false)

let timerEtat = null
let timerCompte = null
let timerSecours = null
let unsubscribePresences = null
let unsubscribeNotifs = null
let decalageServeurMs = 0

async function rafraichirEtat() {
  try {
    const data = await apiRequest(`/api/presenceqr/seance/${seanceId}/etat`)
    etat.value = data
    if (data.serveurMaintenant) {
      decalageServeurMs = Date.parse(data.serveurMaintenant) - Date.now()
    }
    mettreAJourCompteARebours()
  } catch (err) {
    erreur.value = err.message || 'Erreur lors du chargement de la séance.'
  }
}

function mettreAJourCompteARebours() {
  if (!etat.value?.ouvert || !etat.value?.jetonExpire) {
    secondesRestantes.value = null
    return
  }
  const expMs = Date.parse(String(etat.value.jetonExpire).replace(' ', 'T'))
  const nowServeur = Date.now() + decalageServeurMs
  const sec = Math.max(0, Math.ceil((expMs - nowServeur) / 1000))
  secondesRestantes.value = sec
}

async function chargerFeuille() {
  try {
    const data = await apiRequest(`/api/presenceqr/seance/${seanceId}/feuille`)
    feuille.value = data
    presencesLive.value = data.lignes
      .filter((l) => l.statut !== 'absent')
      .map((l) => ({
        id: l.presenceId,
        etudiant: l.etudiantId,
        statut: l.statut,
        arrivee: l.arrivee,
        saisie: l.saisie,
        photo: l.photo,
      }))
  } catch (err) {
    erreur.value = err.message || 'Impossible de charger la feuille.'
  }
}

async function chargerTentativesRefusees() {
  try {
    const data = await apiRequest(`/api/presenceqr/seance/${seanceId}/tentatives-refusees`)
    tentativesRefusees.value = data.items || []
  } catch {
    // non bloquant
  }
}

async function masquerUneTentative(tentativeId) {
  const precedent = tentativesRefusees.value
  tentativesRefusees.value = tentativesRefusees.value.filter((t) => t.id !== tentativeId)
  try {
    await apiRequest(`/api/presenceqr/seance/${seanceId}/tentatives-refusees/masquer`, {
      method: 'POST',
      body: { tentativeId, tout: false },
    })
  } catch (err) {
    tentativesRefusees.value = precedent
    toast.push(err.message || 'Impossible de retirer cette tentative.', 'error')
  }
}

async function effacerToutesTentatives() {
  confirmerEffacerTentatives.value = false
  masquageEnCours.value = true
  const precedent = tentativesRefusees.value
  tentativesRefusees.value = []
  try {
    await apiRequest(`/api/presenceqr/seance/${seanceId}/tentatives-refusees/masquer`, {
      method: 'POST',
      body: { tout: true },
    })
    toast.push('Liste effacée (traces conservées dans le journal d’audit).', 'info')
  } catch (err) {
    tentativesRefusees.value = precedent
    toast.push(err.message || 'Impossible d’effacer la liste.', 'error')
  } finally {
    masquageEnCours.value = false
  }
}

async function rafraichirTout() {
  await Promise.all([rafraichirEtat(), chargerFeuille(), chargerTentativesRefusees()])
}

const lignesLive = computed(() => {
  if (!feuille.value) return []
  const mapP = new Map()
  for (const p of presencesLive.value) {
    mapP.set(p.etudiant, p)
  }
  return feuille.value.lignes.map((l) => {
    const p = mapP.get(l.etudiantId)
    if (!p) {
      return { ...l, statut: 'absent', arrivee: null, saisie: null, photo: '' }
    }
    return {
      ...l,
      presenceId: p.id,
      statut: p.statut,
      arrivee: p.arrivee,
      saisie: p.saisie,
      photo: p.photo,
    }
  })
})

const lignesFiltrees = computed(() => {
  if (filtreListe.value === 'pointes') {
    return lignesLive.value.filter((l) => l.statut !== 'absent')
  }
  if (filtreListe.value === 'absents') {
    return lignesLive.value.filter((l) => l.statut === 'absent')
  }
  return lignesLive.value
})

const totauxLive = computed(() => {
  const effectif = lignesLive.value.length
  let presents = 0
  let retards = 0
  for (const l of lignesLive.value) {
    if (l.statut === 'present') presents += 1
    else if (l.statut === 'retard') retards += 1
  }
  return {
    effectif,
    presents,
    retards,
    absents: Math.max(0, effectif - presents - retards),
    totalAssistes: presents + retards,
  }
})

function appliquerPresenceSse(evt) {
  if (evt.record?.seance !== seanceId) return
  if (evt.action === 'create') {
    const idx = presencesLive.value.findIndex(
      (p) => p.id === evt.record.id || p.etudiant === evt.record.etudiant,
    )
    if (idx === -1) {
      presencesLive.value = [...presencesLive.value, evt.record]
    } else {
      const copie = [...presencesLive.value]
      copie[idx] = evt.record
      presencesLive.value = copie
    }
    // Mettre à jour l'état "déjà présent" sur les éventuelles tentatives refusées
    tentativesRefusees.value = tentativesRefusees.value.map((t) =>
      t.etudiantId === evt.record.etudiant ? { ...t, dejaPresent: true, peutAutoriser: false } : t,
    )
  } else if (evt.action === 'update') {
    presencesLive.value = presencesLive.value.map((p) =>
      p.id === evt.record.id ? evt.record : p,
    )
  } else if (evt.action === 'delete') {
    presencesLive.value = presencesLive.value.filter((p) => p.id !== evt.record.id)
    chargerTentativesRefusees()
  }
}

async function ouvrir() {
  erreur.value = ''
  try {
    etat.value = await apiRequest(`/api/presenceqr/seance/${seanceId}/ouvrir`, { method: 'POST' })
    toast.push('Séance ouverte.', 'success')
  } catch (err) {
    erreur.value = err.message
  }
}

async function cloturer() {
  confirmerCloture.value = false
  try {
    etat.value = await apiRequest(`/api/presenceqr/seance/${seanceId}/cloturer`, {
      method: 'POST',
    })
    toast.push('Séance clôturée.', 'info')
    await chargerTentativesRefusees()
  } catch (err) {
    erreur.value = err.message
  }
}

function ouvrirAutorisation(tentative) {
  cibleAutorisation.value = tentative
  motifAutorisation.value = ''
  erreurAutorisation.value = ''
}

async function validerAutorisation() {
  erreurAutorisation.value = ''
  const motif = motifAutorisation.value.trim()
  if (motif.length < 3) {
    erreurAutorisation.value = 'Veuillez saisir un motif d’au moins 3 caractères.'
    return
  }
  envoiAutorisation.value = true
  try {
    await apiRequest(`/api/presenceqr/seance/${seanceId}/autoriser-appareil`, {
      method: 'POST',
      body: {
        etudiantId: cibleAutorisation.value.etudiantId,
        motif,
      },
    })
    toast.push('Autorisation exceptionnelle accordée (usage unique).', 'success')
    cibleAutorisation.value = null
    await chargerTentativesRefusees()
  } catch (err) {
    erreurAutorisation.value = err.message || 'Impossible d’accorder l’autorisation.'
  } finally {
    envoiAutorisation.value = false
  }
}

function surVisibilite() {
  if (!document.hidden) {
    rafraichirTout()
  }
}

function surReconnexion() {
  rafraichirTout()
}

onMounted(async () => {
  await rafraichirTout()

  // Renouvellement automatique du jeton QR toutes les 5 s (serveur fait tourner le jeton toutes les 10 s)
  timerEtat = setInterval(rafraichirEtat, 5000)
  timerCompte = setInterval(mettreAJourCompteARebours, 1000)

  try {
    unsubscribePresences = await pb.collection('presences').subscribe('*', appliquerPresenceSse)
    sseConnecte.value = true
  } catch {
    sseConnecte.value = false
  }

  try {
    if (auth.user?.id) {
      unsubscribeNotifs = await pb.collection('notifications').subscribe('*', (evt) => {
        if (evt.record?.destinataire !== auth.user.id) return
        if (
          evt.action === 'create' &&
          evt.record?.type === 'anomalie_pointage' &&
          String(evt.record?.lien || '').includes(seanceId)
        ) {
          chargerTentativesRefusees()
        }
      })
    }
  } catch {
    // repli via polling
  }

  // Mécanisme de rafraîchissement de secours (4 s si SSE indisponible, 12 s en sécurité même avec SSE)
  timerSecours = setInterval(
    () => {
      if (typeof document !== 'undefined' && document.hidden) return
      chargerFeuille()
      chargerTentativesRefusees()
    },
    sseConnecte.value ? 12000 : 4000,
  )

  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', surVisibilite)
  }
  if (typeof window !== 'undefined') {
    window.addEventListener('online', surReconnexion)
  }
})

onBeforeUnmount(async () => {
  if (timerEtat) clearInterval(timerEtat)
  if (timerCompte) clearInterval(timerCompte)
  if (timerSecours) clearInterval(timerSecours)
  if (typeof document !== 'undefined') {
    document.removeEventListener('visibilitychange', surVisibilite)
  }
  if (typeof window !== 'undefined') {
    window.removeEventListener('online', surReconnexion)
  }
  if (unsubscribePresences) {
    try {
      await unsubscribePresences()
    } catch {
      // ignore
    }
  }
  if (unsubscribeNotifs) {
    try {
      await unsubscribeNotifs()
    } catch {
      // ignore
    }
  }
})
</script>

<style scoped>
.projection-mode {
  max-width: 960px;
  margin: 0 auto;
}

.live-header {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 0.75rem;
  margin-bottom: 1rem;
}

.live-title-block {
  min-width: 0;
}

.live-title {
  margin: 0;
  font-size: clamp(1.25rem, 3vw, 1.75rem);
  overflow-wrap: anywhere;
}

.live-subtitle {
  margin: 0.25rem 0 0;
  font-size: 0.92rem;
}

.live-actions {
  align-items: center;
}

.live-filter-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
}

.btn-xs {
  min-height: 36px;
  padding: 0.3rem 0.65rem;
  font-size: 0.82rem;
}

.btn-sm {
  min-height: 40px;
  padding: 0.35rem 0.75rem;
  font-size: 0.86rem;
}

.refused-card {
  border-color: #fecaca;
  background-color: #fff5f5;
}

.refused-list {
  display: flex;
  flex-direction: column;
  gap: 0.6rem;
}

.refused-item {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.6rem;
  padding: 0.7rem 0.85rem;
  border-radius: var(--radius-sm);
  border: 1px solid #fecaca;
  background: #ffffff;
}

.refused-info {
  flex: 1 1 220px;
  min-width: 0;
}

.refused-top {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.4rem 0.75rem;
}

.refused-time {
  font-size: 0.82rem;
}

.refused-motif {
  font-size: 0.88rem;
  color: var(--color-danger);
  margin-top: 0.15rem;
  overflow-wrap: anywhere;
}

.refused-action {
  display: flex;
  align-items: center;
  gap: 0.45rem;
}

.btn-clear-refused {
  color: var(--color-danger);
  border-color: #fecaca;
}

.btn-clear-refused:hover:not(:disabled) {
  background: var(--color-danger-soft);
}

.refused-trash-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 40px;
  min-height: 40px;
  padding: 0.3rem;
  border-radius: var(--radius-sm);
  border: 1px solid transparent;
  background: transparent;
  color: var(--color-text-muted);
  flex-shrink: 0;
}

.refused-trash-btn:hover {
  background: var(--color-danger-soft);
  color: var(--color-danger);
}

@media (max-width: 640px) {
  .live-actions {
    width: 100%;
  }

  .live-actions button,
  .live-actions .btn {
    flex: 1 1 auto;
  }

  .live-filter-tabs {
    width: 100%;
  }

  .live-filter-tabs button {
    flex: 1 1 0;
  }

  .refused-action {
    width: 100%;
    justify-content: flex-end;
  }

  .refused-action .btn-sm {
    flex: 1 1 auto;
  }
}
</style>