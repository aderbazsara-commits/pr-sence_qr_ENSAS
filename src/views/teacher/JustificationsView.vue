<template>
  <section>
    <h1 style="margin-top: 0">Justifications d’absence</h1>

    <div v-if="erreur" class="alert alert-error" role="alert">{{ erreur }}</div>

    <div class="card">
      <div v-if="chargement" class="text-muted">Chargement des justifications...</div>
      <div v-else-if="justifications.length === 0" class="text-muted">
        Aucune justification reçue pour vos séances.
      </div>
      <div v-else class="table-responsive">
        <table>
          <thead>
            <tr>
              <th>Étudiant</th>
              <th>Séance</th>
              <th>Motif présenté</th>
              <th>Décision</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="j in justifications" :key="j.id">
              <td>{{ j.etudiantNom }}</td>
              <td>
                <strong>{{ j.moduleCode }}</strong>
                <div class="text-muted" style="font-size: 0.82rem">
                  {{ formatDateHeure(j.seanceDebut) }}
                </div>
              </td>
              <td style="max-width: 300px">
                {{ j.texte }}
                <div v-if="j.piece">
                  <button type="button" class="btn-secondary btn-sm" @click="ouvrirPdf(j)">
                    Voir le PDF
                  </button>
                </div>
              </td>
              <td>
                <span
                  :class="[
                    'badge',
                    j.statut === 'acceptee'
                      ? 'badge-success'
                      : j.statut === 'refusee'
                        ? 'badge-danger'
                        : 'badge-info',
                  ]"
                >
                  {{ libelle(j.statut) }}
                </span>
                <div v-if="j.commentaire" class="text-muted" style="font-size: 0.82rem">
                  {{ j.commentaire }}
                </div>
              </td>
              <td>
                <button
                  type="button"
                  class="btn-secondary btn-sm"
                  @click="ouvrirDecision(j)"
                >
                  Décider
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <div v-if="cible" class="dialog-backdrop" role="dialog" aria-modal="true">
      <div class="card dialog-box">
        <h3 style="margin-top: 0">Décision sur justification</h3>
        <p>{{ cible.texte }}</p>
        <p v-if="cible.piece">
          <button type="button" class="btn-secondary btn-sm" @click="ouvrirPdf(cible)">
            Voir le PDF joint
          </button>
        </p>
        <div class="form-group">
          <label for="justif-comment">Commentaire (obligatoire pour un refus)</label>
          <textarea
            id="justif-comment"
            v-model="commentaire"
            rows="3"
            class="form-control"
            placeholder="Commentaire de décision..."
          />
        </div>
        <div class="flex-wrap" style="justify-content: flex-end">
          <button type="button" class="btn-secondary" @click="cible = null">Annuler</button>
          <button type="button" class="btn-danger" @click="decider('refusee')">Refuser</button>
          <button type="button" class="btn-success" @click="decider('acceptee')">Accepter</button>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup>
import { onMounted, ref } from 'vue'
import { pb } from '@/lib/pb.js'
import { apiRequest } from '@/lib/api.js'
import { formatDateHeure } from '@/lib/format.js'
import { useToastStore } from '@/stores/toast.js'

const toast = useToastStore()

const justifications = ref([])
const chargement = ref(true)
const erreur = ref('')
const cible = ref(null)
const commentaire = ref('')

function libelle(s) {
  if (s === 'acceptee') return 'Acceptée'
  if (s === 'refusee') return 'Refusée'
  return 'En attente'
}

async function charger() {
  chargement.value = true
  erreur.value = ''
  try {
    const res = await apiRequest('/api/presenceqr/justifications')
    justifications.value = res.items || []
  } catch (err) {
    erreur.value = err.message || 'Impossible de charger les justifications.'
  } finally {
    chargement.value = false
  }
}

function ouvrirDecision(j) {
  cible.value = j
  commentaire.value = j.commentaire || ''
}

// Le PDF est un fichier protégé : il faut un jeton de fichier de courte durée
async function ouvrirPdf(j) {
  erreur.value = ''
  try {
    const token = await pb.files.getToken()
    const url = pb.files.getURL(
      { id: j.id, collectionId: 'pbc_justif_0001', collectionName: 'justifications' },
      j.piece,
      { token },
    )
    window.open(url, '_blank', 'noopener')
  } catch (err) {
    erreur.value = err.message || 'Impossible d’ouvrir le document.'
  }
}

async function decider(statut) {
  erreur.value = ''
  if (statut === 'refusee' && !commentaire.value.trim()) {
    erreur.value = 'Un commentaire est obligatoire pour refuser une justification.'
    return
  }
  try {
    await pb.collection('justifications').update(cible.value.id, {
      statut,
      commentaire: commentaire.value.trim(),
    })
    toast.push('Décision enregistrée et journalisée.', 'success')
    cible.value = null
    await charger()
  } catch (err) {
    erreur.value = err.message || 'Impossible d’enregistrer la décision.'
  }
}

onMounted(charger)
</script>

<style scoped>
.btn-sm {
  min-height: 36px;
  padding: 0.35rem 0.7rem;
  font-size: 0.85rem;
}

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
