<template>
  <section class="checkin-wrap">
    <!-- Cas 1 : Saisie manuelle d'un code court (/etudiant/code) -->
    <div v-if="!seanceId" class="card checkin-card">
      <h1 style="margin-top: 0">Pointage par code court</h1>
      <p class="text-muted">
        Entrez le code affiché au tableau par votre enseignant (ex. <span class="mono">ABC-234</span>).
      </p>

      <div v-if="erreur" class="alert alert-error" role="alert">{{ erreur }}</div>

      <form @submit.prevent="chercherParCode">
        <div class="form-group">
          <label for="checkin-code">Code court</label>
          <input
            id="checkin-code"
            v-model="codeSaisi"
            type="text"
            class="form-control mono"
            placeholder="ABC-234"
            maxlength="8"
            autocomplete="off"
            autocapitalize="characters"
            required
          />
        </div>
        <button type="submit" class="btn-primary btn-full" :disabled="chargement">
          {{ chargement ? 'Vérification...' : 'Continuer' }}
        </button>
      </form>
    </div>

    <!-- Cas 2 : Confirmation et résultat sur /p/:id -->
    <div v-else class="card checkin-card">
      <h1 style="margin-top: 0">Enregistrement de présence</h1>

      <div v-if="chargementInfo" class="text-muted">Chargement des informations de séance...</div>

      <template v-else>
        <div v-if="seanceInfo" class="session-summary">
          <div>
            <strong>{{ seanceInfo.expand?.module?.code }}</strong> —
            {{ seanceInfo.expand?.module?.intitule }}
          </div>
          <div class="text-muted">
            Groupe : {{ seanceInfo.expand?.groupe?.nom || auth.groupeNom }}
            <template v-if="seanceInfo.expand?.groupe?.option || auth.option">
              (Option {{ seanceInfo.expand?.groupe?.option || auth.option }})
            </template>
            · {{ formatDateHeure(seanceInfo.debut) }} → {{ formatHeure(seanceInfo.fin) }}
          </div>
        </div>

        <div v-if="resultat" class="alert alert-success" role="status">
          <h2 style="margin: 0 0 0.5rem">Présence confirmée</h2>
          <p style="margin: 0.25rem 0">
            Statut :
            <strong v-if="resultat.statut === 'retard'">En retard</strong>
            <strong v-else>Présent</strong>
          </p>
          <p style="margin: 0.25rem 0">
            Heure serveur : <strong>{{ formatDateHeureSecondes(resultat.arrivee) }}</strong>
          </p>
          <p style="margin: 0.25rem 0">
            Mode : {{ resultat.saisie === 'code_court' ? 'Code court' : 'QR code' }}
          </p>
        </div>

        <div v-else>
          <div v-if="erreur" class="alert alert-error" role="alert">{{ erreur }}</div>

          <div v-if="erreurJeton" class="alert alert-warning" role="status">
            <strong>QR Code expiré ou invalide.</strong>
            <p style="margin: 0.35rem 0 0">
              Scannez le nouveau QR Code affiché à l’écran par votre enseignant pour enregistrer
              votre présence.
            </p>
          </div>

          <div v-if="erreurAppareil" class="alert alert-warning" role="status">
            <strong>Que faire ?</strong>
            <ul class="guidance-list">
              <li>Utilisez votre téléphone personnel habituel.</li>
              <li>
                En cas de changement d’appareil ou de compte oublié, consultez votre
                <router-link to="/profil">profil</router-link> pour demander une réinitialisation à
                l’administration.
              </li>
              <li>
                Si vous êtes en classe, votre enseignant peut accorder une autorisation
                exceptionnelle pour cette séance uniquement.
              </li>
            </ul>
          </div>

          <p v-if="jeton && !erreurJeton" class="qr-mode-note text-muted">
            Validation par QR Code prête: aucun code court requis.
          </p>

          <div v-if="!jeton && !codeCourt" class="form-group">
            <label for="fallback-code">Code court de la séance</label>
            <input
              id="fallback-code"
              v-model="codeSaisi"
              type="text"
              class="form-control mono"
              placeholder="ABC-234"
              autocomplete="off"
              autocapitalize="characters"
            />
          </div>

          <div v-if="!erreurJeton" :key="seanceId" class="form-group">
            <label>Photo de votre visage (obligatoire)</label>
            <CameraCapture face="user" @photo="(p) => (photo = p)" />
            <p class="text-muted qr-mode-note">
              La photo est visible seulement par vous, l’enseignant de la séance et l’administration,
              pour vérifier la présence.
            </p>
          </div>

          <button
            v-if="!erreurJeton"
            type="button"
            class="btn-primary btn-full"
            style="font-size: 1.05rem"
            :disabled="envoi || !photo"
            @click="confirmerPresence"
          >
            {{ envoi ? 'Enregistrement...' : 'Je confirme ma présence' }}
          </button>
        </div>

        <div class="checkin-actions">
          <router-link to="/etudiant/historique" class="btn btn-secondary">
            Voir mon historique
          </router-link>
          <router-link v-if="erreurAppareil" to="/profil" class="btn btn-secondary">
            Vérifier mon appareil
          </router-link>
          <router-link to="/" class="btn btn-secondary">Accueil</router-link>
        </div>
      </template>
    </div>
  </section>
</template>

<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { pb } from '@/lib/pb.js'
import { apiRequest } from '@/lib/api.js'
import CameraCapture from '@/components/CameraCapture.vue'
import { formatDateHeure, formatDateHeureSecondes, formatHeure } from '@/lib/format.js'
import { normaliserCodeCourt } from '@/logic/shortcode.js'
import { useAuthStore } from '@/stores/auth.js'

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()

const seanceId = computed(() => (route.params.id ? String(route.params.id) : ''))
const jeton = computed(() => {
  const val = Array.isArray(route.query.j) ? route.query.j[0] : route.query.j
  return typeof val === 'string' ? val.trim() : ''
})
const codeCourt = computed(() => {
  const val = Array.isArray(route.query.c) ? route.query.c[0] : route.query.c
  return typeof val === 'string' ? val.trim() : ''
})

const codeSaisi = ref('')
const seanceInfo = ref(null)
const chargementInfo = ref(false)
const chargement = ref(false)
const envoi = ref(false)
const erreur = ref('')
const codeErreur = ref('')
const resultat = ref(null)
const photo = ref(null)
const ticket = ref('')

async function preparerPointage() {
  ticket.value = ''
  if (!seanceId.value || !jeton.value) return
  try {
    const data = await apiRequest('/api/presenceqr/pointer/preparer', {
      method: 'POST',
      body: { seanceId: seanceId.value, jeton: jeton.value },
    })
    ticket.value = data.ticket
  } catch (err) {
    erreur.value = err.message || 'QR code invalide.'
    codeErreur.value = err.code || ''
  }
}


const erreurAppareil = computed(() =>
  ['APPAREIL_ASSOCIE_AUTRE_COMPTE', 'APPAREIL_NON_RECONNU', 'APPAREIL_DEJA_UTILISE'].includes(
    codeErreur.value,
  ),
)

const erreurJeton = computed(
  () =>
    Boolean(jeton.value) &&
    ['JETON_EXPIRE', 'JETON_INVALIDE'].includes(codeErreur.value),
)

async function chargerSeance() {
  if (!seanceId.value) return
  chargementInfo.value = true
  erreur.value = ''
  codeErreur.value = ''
  try {
    seanceInfo.value = await pb.collection('seances').getOne(seanceId.value, {
      expand: 'module,groupe',
    })
  } catch {
    erreur.value = 'Séance introuvable ou inaccessible pour votre groupe.'
  } finally {
    chargementInfo.value = false
  }
}

async function chercherParCode() {
  erreur.value = ''
  codeErreur.value = ''
  const norm = normaliserCodeCourt(codeSaisi.value)
  if (!norm) {
    erreur.value = 'Format de code invalide (ex. ABC-234).'
    return
  }
  chargement.value = true
  try {
    const data = await apiRequest(`/api/presenceqr/code-court/${encodeURIComponent(norm)}`)
    await router.push({ path: `/p/${data.id}`, query: { c: norm } })
  } catch (err) {
    erreur.value = err.message || 'Code invalide.'
    codeErreur.value = err.code || ''
  } finally {
    chargement.value = false
  }
}

async function confirmerPresence() {
  erreur.value = ''
  codeErreur.value = ''
  if (!jeton.value && !codeCourt.value && !normaliserCodeCourt(codeSaisi.value)) {
    erreur.value = 'Jeton QR ou code court requis.'
    return
  }
  envoi.value = true
  try {
    const body = new FormData()
    body.append('seanceId', seanceId.value)
    if (ticket.value) {
      body.append('ticket', ticket.value)
    } else if (jeton.value) {
      body.append('jeton', jeton.value)
    } else {
      body.append('codeCourt', codeCourt.value || normaliserCodeCourt(codeSaisi.value))
    }
    if (photo.value) body.append('photo', photo.value, 'visage.jpg')

    resultat.value = await apiRequest('/api/presenceqr/pointer', {
      method: 'POST',
      body,
    })
  } catch (err) {
    erreur.value = err.message || 'Pointage refusé.'
    codeErreur.value = err.code || ''
  } finally {
    envoi.value = false
  }
}

watch(
  () => [seanceId.value, jeton.value, codeCourt.value],
  ([newId], [oldId]) => {
    resultat.value = null
    erreur.value = ''
    codeErreur.value = ''
    if (newId !== oldId) {
      photo.value = null
      chargerSeance()
    }
    preparerPointage()
  },
)

onMounted(() => {
  chargerSeance()
  preparerPointage()
})
</script>

<style scoped>
.checkin-wrap {
  display: flex;
  justify-content: center;
  padding: 0.75rem 0;
}

.checkin-card {
  width: 100%;
  max-width: 520px;
}

.btn-full {
  width: 100%;
}

.session-summary {
  padding: 0.75rem 1rem;
  border-radius: var(--radius-sm);
  background: var(--color-surface-alt);
  border: 1px solid var(--color-border);
  margin-bottom: 1rem;
  overflow-wrap: anywhere;
}

.guidance-list {
  margin: 0.4rem 0 0;
  padding-left: 1.2rem;
  font-size: 0.9rem;
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
}

.checkin-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin-top: 1rem;
}

.qr-mode-note {
  margin: 0 0 0.75rem;
  font-size: 0.9rem;
}

@media (max-width: 480px) {
  .checkin-actions .btn {
    flex: 1 1 100%;
  }
}
</style>