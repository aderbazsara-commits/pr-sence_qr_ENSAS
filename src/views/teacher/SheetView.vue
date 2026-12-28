<template>
  <section>
    <div class="flex-between" style="margin-bottom: 1rem">
      <div>
        <h1 style="margin: 0">Feuille de présence</h1>
        <p v-if="feuille" class="text-muted" style="margin: 0.25rem 0 0">
          {{ feuille.seance.module.code }}: {{ feuille.seance.module.intitule }} ·
          {{ feuille.seance.groupe.nom }}
          <template v-if="feuille.seance.groupe?.option">
            (Option {{ feuille.seance.groupe.option }})
          </template>
          · {{ formatDateHeure(feuille.seance.debut) }} →
          {{ formatHeure(feuille.seance.fin) }}
        </p>
      </div>
      <div class="flex-wrap">
        <button type="button" class="btn-primary" :disabled="exportEnCours" @click="telechargerPdf">
          {{ exportEnCours ? 'Génération PDF...' : 'Exporter en PDF' }}
        </button>
        <router-link :to="`/enseignant/seances/${seanceId}/direct`" class="btn btn-secondary">
          Vue en direct / QR
        </router-link>
      </div>
    </div>

    <div v-if="erreur" class="alert alert-error" role="alert">{{ erreur }}</div>

    <div v-if="feuille" class="card" style="margin-bottom: 1rem">
      <PresenceCounter
        :effectif="feuille.totaux.effectif"
        :presents="feuille.totaux.presents"
        :retards="feuille.totaux.retards"
        :absents="feuille.totaux.absents"
        :total-assistes="feuille.totaux.totalAssistes"
      />
    </div>

    <!-- Couture réservée au futur module IA (Section 8) -->
    <div class="card" style="margin-bottom: 1rem">
      <RisquesPanel :seance-id="seanceId" />
    </div>

    <div v-if="feuille" class="card">
      <h2 style="margin-top: 0">Liste nominale (présents et absents)</h2>
      <GaleriePhotos :lignes="feuille.lignes" style="margin-bottom: 0.75rem" />
      <PresenceTable
        :lignes="feuille.lignes"
        :editable="true"
        :autorisable="feuille.seance.statut !== 'close'"
        :afficher-groupe="true"
        :groupe-fallback="feuille.seance.groupe?.nom || ''"
        :option-fallback="feuille.seance.groupe?.option || ''"
        @ajouter="(l) => demanderActionManuelle(l, 'ajouter')"
        @retirer="(l) => demanderActionManuelle(l, 'retirer')"
        @autoriser-appareil="(l) => demanderActionManuelle(l, 'autoriser_appareil')"
      />
    </div>

    <div v-if="cibleManuelle" class="dialog-backdrop" role="dialog" aria-modal="true">
      <div class="card dialog-box">
        <h3 style="margin-top: 0">
          {{
            actionManuelle === 'ajouter'
              ? 'Ajouter une présence'
              : actionManuelle === 'autoriser_appareil'
                ? 'Autoriser un appareil exceptionnel'
                : 'Retirer une présence'
          }}
        </h3>
        <p>
          Étudiant : <strong>{{ cibleManuelle.nom }}</strong>
        </p>
        <p v-if="actionManuelle === 'autoriser_appareil'" class="text-muted" style="font-size: 0.9rem">
          Autorisation ponctuelle à usage unique pour cette séance uniquement (n’altère pas
          l’appareil de confiance habituel de l’étudiant).
        </p>
        <div class="form-group">
          <label for="manuel-motif">Motif (tracé dans le journal d’audit)</label>
          <input
            id="manuel-motif"
            v-model="motifManuel"
            type="text"
            class="form-control"
            :placeholder="
              actionManuelle === 'autoriser_appareil'
                ? 'Ex. Batterie déchargée, téléphone emprunté...'
                : 'Ex. Oubli de téléphone, erreur de saisie...'
            "
            required
          />
        </div>
        <div v-if="actionManuelle === 'ajouter'" class="form-group">
          <label>Photo de l’étudiant (obligatoire)</label>
          <CameraCapture
            :key="cibleManuelle.etudiantId"
            face="environment"
            @photo="(p) => (photoManuelle = p)"
          />
        </div>
        <div class="flex-wrap" style="justify-content: flex-end">
          <button type="button" class="btn-secondary" @click="cibleManuelle = null">Annuler</button>
          <button
            type="button"
            :class="actionManuelle === 'retirer' ? 'btn-danger' : 'btn-primary'"
            :disabled="actionManuelle === 'ajouter' && !photoManuelle"
            @click="validerActionManuelle"
          >
            Confirmer
          </button>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup>
import { onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { pb } from '@/lib/pb.js'
import { apiRequest } from '@/lib/api.js'
import RisquesPanel from '@/components/RisquesPanel.vue'
import { formatDateHeure, formatHeure } from '@/lib/format.js'
import { useToastStore } from '@/stores/toast.js'
import PresenceCounter from '@/components/PresenceCounter.vue'
import PresenceTable from '@/components/PresenceTable.vue'
import CameraCapture from '@/components/CameraCapture.vue'
import GaleriePhotos from '@/components/GaleriePhotos.vue'

const route = useRoute()
const toast = useToastStore()
const seanceId = route.params.id

const feuille = ref(null)
const erreur = ref('')
const exportEnCours = ref(false)

const cibleManuelle = ref(null)
const actionManuelle = ref('ajouter')
const motifManuel = ref('')
const photoManuelle = ref(null)

async function charger() {
  erreur.value = ''
  try {
    feuille.value = await apiRequest(`/api/presenceqr/seance/${seanceId}/feuille`)
  } catch (err) {
    erreur.value = err.message || 'Impossible de charger la feuille.'
  }
}

function demanderActionManuelle(ligne, action) {
  cibleManuelle.value = ligne
  actionManuelle.value = action
  motifManuel.value = ''
  photoManuelle.value = null
}

async function validerActionManuelle() {
  erreur.value = ''
  try {
    if (actionManuelle.value === 'autoriser_appareil') {
      if (motifManuel.value.trim().length < 3) {
        erreur.value = 'Veuillez indiquer un motif (au moins 3 caractères).'
        return
      }
      await apiRequest(`/api/presenceqr/seance/${seanceId}/autoriser-appareil`, {
        method: 'POST',
        body: {
          etudiantId: cibleManuelle.value.etudiantId,
          motif: motifManuel.value.trim(),
        },
      })
      toast.push('Autorisation exceptionnelle d’appareil accordée (usage unique).', 'success')
      cibleManuelle.value = null
      return
    }
    const body = new FormData()
    body.append('etudiantId', cibleManuelle.value.etudiantId)
    body.append('action', actionManuelle.value)
    body.append('motif', motifManuel.value.trim())
    if (actionManuelle.value === 'ajouter' && photoManuelle.value) {
      body.append('photo', photoManuelle.value, 'visage.jpg')
    }
    await apiRequest(`/api/presenceqr/seance/${seanceId}/manuelle`, { method: 'POST', body })
    toast.push('Feuille mise à jour et action journalisée.', 'success')
    cibleManuelle.value = null
    await charger()
  } catch (err) {
    erreur.value = err.message || 'Impossible de modifier la présence.'
  }
}

async function telechargerPdf() {
  exportEnCours.value = true
  erreur.value = ''
  try {
    const res = await fetch(`${window.location.origin}/api/presenceqr/seance/${seanceId}/pdf`, {
      headers: { Authorization: pb.authStore.token },
    })
    if (!res.ok) throw new Error('Échec de la génération du PDF.')
    const blob = await res.blob()
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `feuille-${seanceId}.pdf`
    document.body.appendChild(a)
    a.click()
    a.remove()
    URL.revokeObjectURL(url)
  } catch (err) {
    erreur.value = err.message
  } finally {
    exportEnCours.value = false
  }
}

onMounted(() => {
  charger()
})
</script>

<style scoped>
.dialog-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(15, 23, 42, 0.55);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: max(0.75rem, env(safe-area-inset-top)) max(0.75rem, env(safe-area-inset-right))
    max(0.75rem, env(safe-area-inset-bottom)) max(0.75rem, env(safe-area-inset-left));
  z-index: 95;
}

.dialog-box {
  width: 100%;
  max-width: 460px;
  max-height: calc(100dvh - 2rem);
  overflow-y: auto;
}
</style>