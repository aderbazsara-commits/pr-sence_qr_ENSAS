<template>
  <section>
    <div class="flex-between" style="margin-bottom: 1rem">
      <div>
        <h1 style="margin: 0">Mon historique de présences</h1>
        <p v-if="auth.groupe" class="text-muted" style="margin: 0.25rem 0 0">
          {{ auth.filiere }} · {{ auth.anneeLibelle }}
          <template v-if="auth.option"> · Option {{ auth.option }}</template>
          · Groupe <strong>{{ auth.groupeNom }}</strong>
        </p>
      </div>
      <div v-if="modulesUniques.length > 0" class="history-filter">
        <select
          v-model="filtreModule"
          class="form-control"
          aria-label="Filtrer par module"
        >
          <option value="">Tous mes modules</option>
          <option v-for="m in modulesUniques" :key="m.id" :value="m.id">
            {{ m.code }}: {{ m.intitule }}
          </option>
        </select>
      </div>
    </div>

    <div v-if="erreur" class="alert alert-error" role="alert">{{ erreur }}</div>

    <div v-if="!chargement && lignes.length > 0" class="card absence-summary" style="margin-bottom: 1rem">
      <div>
        <div class="absence-label">Absences</div>
        <div class="absence-values">{{ abiCount }} ABI / {{ abjCount }} ABJ</div>
      </div>
      <div class="absence-legend text-muted">
        ABI : non justifiée(s) · ABJ : justifiée(s)
      </div>
    </div>

    <div class="card" style="margin-bottom: 1rem">
      <div v-if="chargement" class="text-muted">Chargement de votre historique...</div>
      <div v-else-if="lignes.length === 0" class="text-muted">
        Aucune séance enregistrée pour votre groupe.
      </div>
      <div v-else class="table-responsive">
        <table>
          <thead>
            <tr>
              <th>Module</th>
              <th>Date et horaires</th>
              <th>Statut</th>
              <th>Heure serveur</th>
              <th>Justification</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="l in lignes" :key="l.seance.id">
              <td>
                <strong>{{ l.seance.expand?.module?.code }}</strong>
                <div class="text-muted" style="font-size: 0.85rem">
                  {{ l.seance.expand?.module?.intitule }}
                </div>
              </td>
              <td>{{ formatDateHeure(l.seance.debut) }} → {{ formatHeure(l.seance.fin) }}</td>
              <td>
                <span v-if="l.presence?.statut === 'present'" class="badge badge-success">
                  Présent
                </span>
                <span v-else-if="l.presence?.statut === 'retard'" class="badge badge-warning">
                  En retard
                </span>
                <span v-else-if="l.seance.statut === 'close'" class="badge badge-danger">
                  Absent
                </span>
                <span v-else class="badge badge-neutral">{{ l.seance.statut }}</span>
              </td>
              <td>{{ l.presence ? formatDateHeureSecondes(l.presence.arrivee) : '—' }}</td>
              <td>
                <template v-if="l.justification">
                  <span
                    :class="[
                      'badge',
                      l.justification.statut === 'acceptee'
                        ? 'badge-success'
                        : l.justification.statut === 'refusee'
                          ? 'badge-danger'
                          : 'badge-info',
                    ]"
                  >
                    {{ libelleJustif(l.justification.statut) }}
                  </span>
                  <div
                    v-if="l.justification.commentaire"
                    class="text-muted"
                    style="font-size: 0.82rem; margin-top: 0.25rem"
                  >
                    Motif : {{ l.justification.commentaire }}
                  </div>
                </template>
                                <template v-else-if="!l.presence && l.seance.statut === 'close'">
                  <template v-if="dansLeDelai(l.seance)">
                    <button
                      type="button"
                      class="btn-secondary btn-sm"
                      @click="ouvrirJustification(l.seance)"
                    >
                      Justifier l’absence
                    </button>
                    <div class="text-muted" style="font-size: 0.82rem">
                      Jusqu’au {{ formatDateHeure(dateLimite(l.seance)) }}
                    </div>
                  </template>
                  <span v-else class="badge badge-neutral">Délai dépassé</span>
                </template>
                <span v-else class="text-muted">—</span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <div v-if="seanceCible" ref="formJustif" class="card">
      <h2 style="margin-top: 0">
        Déposer une justification: {{ seanceCible.expand?.module?.code }} ({{
          formatDateHeure(seanceCible.debut)
        }})
      </h2>
      <div v-if="erreurJustif" class="alert alert-error" role="alert">{{ erreurJustif }}</div>
      <form @submit.prevent="envoyerJustification">
        <div class="form-group">
          <label for="justif-texte">Description du motif de l’absence</label>
          <textarea
            id="justif-texte"
            v-model="texteJustif"
            rows="4"
            class="form-control"
            minlength="5"
            maxlength="2000"
            required
            placeholder="Expliquez brièvement la raison de votre absence..."
          />
        </div>
        <div class="form-group">
          <label for="justif-pdf">Document justificatif (format: PDF, 2 Mo maximum)</label>
          <input
            id="justif-pdf"
            type="file"
            accept="application/pdf,.pdf"
            class="form-control"
            required
            @change="choisirFichier"
          />
        </div>
        <div class="flex-wrap">
          <button type="submit" class="btn-primary" :disabled="envoiJustif">
            {{ envoiJustif ? 'Envoi...' : 'Envoyer la justification' }}
          </button>
          <button type="button" class="btn-secondary" @click="seanceCible = null">Annuler</button>
        </div>
      </form>
    </div>
  </section>
</template>

<script setup>
import { computed, nextTick, onMounted, ref } from 'vue'
import { pb } from '@/lib/pb.js'
import { formatDateHeure, formatDateHeureSecondes, formatHeure } from '@/lib/format.js'
import { useAuthStore } from '@/stores/auth.js'
import { useToastStore } from '@/stores/toast.js'

const auth = useAuthStore()
const toast = useToastStore()

const seances = ref([])
const presences = ref([])
const justifications = ref([])
const chargement = ref(true)
const erreur = ref('')

const seanceCible = ref(null)
const texteJustif = ref('')
const erreurJustif = ref('')
const envoiJustif = ref(false)
const filtreModule = ref('')

function libelleJustif(s) {
  if (s === 'acceptee') return 'Acceptée'
  if (s === 'refusee') return 'Refusée'
  return 'En attente'
}

const modulesUniques = computed(() => {
  const map = new Map()
  for (const s of seances.value) {
    const m = s.expand?.module
    if (m && !map.has(m.id)) map.set(m.id, m)
  }
  return [...map.values()].sort((a, b) => String(a.code || '').localeCompare(String(b.code || ''), 'fr'))
})

const lignes = computed(() => {
  const mapP = new Map(presences.value.map((p) => [p.seance, p]))
  const mapJ = new Map(justifications.value.map((j) => [j.seance, j]))
  return seances.value
    .filter((s) => !filtreModule.value || s.module === filtreModule.value)
    .map((s) => ({
      seance: s,
      presence: mapP.get(s.id) || null,
      justification: mapJ.get(s.id) || null,
    }))
})

const absences = computed(() =>
  lignes.value.filter((l) => !l.presence && l.seance.statut === 'close'),
)
const abjCount = computed(
  () => absences.value.filter((l) => l.justification?.statut === 'acceptee').length,
)
const abiCount = computed(() => absences.value.length - abjCount.value)

async function charger() {
  chargement.value = true
  erreur.value = ''
  try {
    const filtreSeances = auth.user?.groupeId ? `groupe = "${auth.user.groupeId}"` : ''
    const [resSeances, resPres, resJust] = await Promise.all([
      pb.collection('seances').getFullList({
        ...(filtreSeances ? { filter: filtreSeances } : {}),
        sort: '-debut',
        expand: 'module',
      }),
      pb.collection('presences').getFullList({
        filter: `etudiant = "${auth.user.id}"`,
      }),
      pb.collection('justifications').getFullList({
        filter: `etudiant = "${auth.user.id}"`,
      }),
    ])
    seances.value = resSeances
    presences.value = resPres
    justifications.value = resJust
  } catch (err) {
    erreur.value = err.message || 'Impossible de charger votre historique.'
  } finally {
    chargement.value = false
  }
}
function dateLimite(seance) {
  const debut = new Date(seance.debut.replace(' ', 'T')).getTime()
  return new Date(debut + 3 * 24 * 60 * 60 * 1000).toISOString()
}

function dansLeDelai(seance) {
  return Date.now() <= new Date(dateLimite(seance)).getTime()
}
const formJustif = ref(null)

async function ouvrirJustification(seance) {
  seanceCible.value = seance
  texteJustif.value = ''
  erreurJustif.value = ''
  await nextTick()
  formJustif.value?.scrollIntoView({ behavior: 'smooth', block: 'start' })
}

const fichierJustif = ref(null)

function choisirFichier(event) {
  erreurJustif.value = ''
  const f = event.target.files[0] || null
  if (f && f.type !== 'application/pdf') {
    erreurJustif.value = 'Le document doit être un fichier PDF.'
    event.target.value = ''
    fichierJustif.value = null
  } else if (f && f.size > 2 * 1024 * 1024) {
    erreurJustif.value = 'Le document dépasse 2 Mo.'
    event.target.value = ''
    fichierJustif.value = null
  } else {
    fichierJustif.value = f
  }
}

async function envoyerJustification() {
  erreurJustif.value = ''
  if (!fichierJustif.value) {
    erreurJustif.value = 'Joignez un document PDF.'
    return
  }
  envoiJustif.value = true
  try {
    await pb.collection('justifications').create({
      seance: seanceCible.value.id,
      etudiant: auth.user.id,
      texte: texteJustif.value.trim(),
      statut: 'en_attente',
      piece: fichierJustif.value,
    })
    fichierJustif.value = null
    texteJustif.value = ''
    toast.push('Justification enregistrée.', 'success')
    seanceCible.value = null
    await charger()
  } catch (err) {
    erreurJustif.value = err.message || 'Impossible d’enregistrer la justification.'
  } finally {
    envoiJustif.value = false
  }
}

onMounted(charger)
</script>

<style scoped>
.absence-summary {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 1rem;
  flex-wrap: wrap;
  border-left: 4px solid var(--color-danger);
}
.absence-label {
  font-size: 0.92rem;
  color: var(--color-text-muted);
}
.absence-values {
  font-family: var(--font-serif);
  font-size: 1.55rem;
  font-weight: 700;
  color: var(--color-navy);
}
.absence-legend {
  font-size: 0.88rem;
}
.btn-sm {
  min-height: 40px;
  padding: 0.4rem 0.75rem;
  font-size: 0.86rem;
}

.history-filter {
  min-width: 220px;
}

@media (max-width: 640px) {
  .history-filter {
    width: 100%;
    min-width: 0;
  }
}
</style>
