<template>
  <section>
    <div class="flex-between" style="margin-bottom: 1rem">
      <h1 style="margin: 0">Mes séances</h1>
      <button type="button" class="btn-primary" @click="afficherForm = !afficherForm">
        {{ afficherForm ? 'Fermer le formulaire' : 'Nouvelle séance' }}
      </button>
    </div>

    <div v-if="erreur" class="alert alert-error" role="alert">{{ erreur }}</div>

    <div v-if="afficherForm" class="card" style="margin-bottom: 1rem">
      <h2 style="margin-top: 0">Créer une séance</h2>
      <form @submit.prevent="creerSeance">
        <!-- Première ligne : Module et Groupe côte à côte -->
        <div class="session-row-2">
          <div class="form-group">
            <label for="s-mod">Module</label>
            <select id="s-mod" v-model="form.module" class="form-control" required>
              <option value="" disabled>
                {{ modulesAutorises.length === 0 ? 'Aucun module affecté' : 'Choisir un module' }}
              </option>
              <option v-for="m in modulesAutorises" :key="m.id" :value="m.id">
                {{ m.code }}: {{ m.intitule }}
              </option>
            </select>
          </div>

          <div class="form-group">
            <label for="s-grp">Groupe</label>
            <select
              id="s-grp"
              v-model="form.groupe"
              class="form-control"
              :disabled="!form.module || groupesDisponibles.length === 0"
              required
            >
              <option value="" disabled>
                {{
                  !form.module
                    ? 'Sélectionnez d’abord un module'
                    : groupesDisponibles.length === 0
                      ? 'Aucun groupe affecté'
                      : 'Choisir un groupe'
                }}
              </option>
              <option v-for="g in groupesDisponibles" :key="g.id" :value="g.id">
                {{ g.nom }}
              </option>
            </select>
          </div>
        </div>

        <div v-if="moduleSelectionne" class="context-module text-muted">
          <span v-if="moduleSelectionne.filiere">{{ moduleSelectionne.filiere }}</span>
          <span v-if="moduleSelectionne.annee"> · {{ libelleAnnee(moduleSelectionne.annee) }}</span>
          <span v-if="moduleSelectionne.option"> · Option {{ moduleSelectionne.option }}</span>
          <span v-else-if="Number(moduleSelectionne.annee) > 1"> · Tronc commun</span>
        </div>

        <div
          v-if="form.module && groupesDisponibles.length === 0"
          class="alert alert-warning"
          role="alert"
        >
          Aucun groupe compatible ne vous est affecté pour ce module. Veuillez contacter
          l’administration.
        </div>

        <!-- Deuxième ligne : Date et heure de début / Date et heure de fin -->
        <div class="session-row-2">
          <div class="form-group">
            <label for="s-debut">Date et heure de début</label>
            <input
              id="s-debut"
              v-model="form.debutLocal"
              type="datetime-local"
              class="form-control"
              required
            />
          </div>

          <div class="form-group">
            <label for="s-fin">Date et heure de fin</label>
            <input
              id="s-fin"
              v-model="form.finLocal"
              type="datetime-local"
              class="form-control"
              required
            />
          </div>
        </div>

        <!-- Troisième ligne : Autres paramètres de la séance -->
        <div class="session-row-2">
          <div class="form-group">
            <label for="s-retard">Seuil de retard (minutes)</label>
            <input
              id="s-retard"
              v-model.number="form.seuilRetardMin"
              type="number"
              min="0"
              max="180"
              class="form-control"
              required
            />
          </div>

          <div class="form-group">
            <label for="s-sem">Récurrence hebdomadaire (nombre de semaines)</label>
            <input
              id="s-sem"
              v-model.number="form.semaines"
              type="number"
              min="1"
              max="16"
              class="form-control"
            />
          </div>
        </div>

        <div style="margin-top: 0.25rem">
          <button
            type="submit"
            class="btn-primary"
            :disabled="creationEnCours || !form.module || !form.groupe"
          >
            {{ creationEnCours ? 'Création...' : 'Enregistrer la séance' }}
          </button>
        </div>
      </form>
    </div>

    <div class="card">
      <div v-if="chargement" class="text-muted">Chargement des séances...</div>
      <div v-else-if="seances.length === 0" class="text-muted">
        Aucune séance créée pour le moment.
      </div>
      <div v-else class="table-responsive">
        <table>
          <thead>
            <tr>
              <th>Module</th>
              <th>Groupe</th>
              <th>Horaires</th>
              <th>Statut</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="s in seances" :key="s.id">
              <td>
                <strong>{{ s.expand?.module?.code || '—' }}</strong>
                <div class="text-muted" style="font-size: 0.85rem">
                  {{ s.expand?.module?.intitule }}
                </div>
              </td>
              <td>
                <span>{{ s.expand?.groupe?.nom || '—' }}</span>
                <span
                  v-if="s.expand?.groupe?.option"
                  class="badge badge-neutral"
                  style="margin-left: 0.35rem"
                >
                  {{ s.expand.groupe.option }}
                </span>
              </td>
              <td>{{ formatDateHeure(s.debut) }} → {{ formatHeure(s.fin) }}</td>
              <td>
                <span v-if="s.statut === 'ouverte'" class="badge badge-success">Ouverte</span>
                <span v-else-if="s.statut === 'planifiee'" class="badge badge-info">Planifiée</span>
                <span v-else class="badge badge-neutral">Close</span>
              </td>
              <td>
                <div class="flex-wrap">
                  <button
                    v-if="s.statut !== 'ouverte' && s.statut !== 'close'"
                    type="button"
                    class="btn-success btn-sm"
                    @click="ouvrirEtProjeter(s)"
                  >
                    Ouvrir et projeter QR
                  </button>
                  <router-link
                    v-if="s.statut === 'ouverte'"
                    :to="`/enseignant/seances/${s.id}/direct`"
                    class="btn btn-primary btn-sm"
                  >
                    Direct / QR
                  </router-link>
                  <button
                    v-if="s.statut === 'ouverte'"
                    type="button"
                    class="btn-danger btn-sm"
                    @click="cloturer(s)"
                  >
                    Clôturer
                  </button>
                  <router-link
                    :to="`/enseignant/seances/${s.id}/feuille`"
                    class="btn btn-secondary btn-sm"
                  >
                    Feuille
                  </router-link>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </section>
</template>

<script setup>
import { computed, onMounted, reactive, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { pb } from '@/lib/pb.js'
import { apiRequest } from '@/lib/api.js'
import { formatDateHeure, formatHeure, toInputDatetimeLocal } from '@/lib/format.js'
import { groupesPourEnseignantEtModule } from '@/logic/referentiel.js'
import { libelleAnnee } from '@/logic/utilisateurs.js'
import { useAuthStore } from '@/stores/auth.js'
import { useToastStore } from '@/stores/toast.js'

const auth = useAuthStore()
const toast = useToastStore()
const router = useRouter()

const seances = ref([])
const modulesAutorises = ref([])
const rattachements = ref([])
const groupes = ref([])
const chargement = ref(true)
const afficherForm = ref(false)
const creationEnCours = ref(false)
const erreur = ref('')

const now = new Date()
const plus2h = new Date(now.getTime() + 120 * 60000)

const form = reactive({
  module: '',
  groupe: '',
  debutLocal: toInputDatetimeLocal(now.toISOString()),
  finLocal: toInputDatetimeLocal(plus2h.toISOString()),
  seuilRetardMin: 15,
  semaines: 1,
})

const moduleSelectionne = computed(
  () => modulesAutorises.value.find((m) => m.id === form.module) || null,
)

const rattachementSelectionne = computed(
  () => rattachements.value.find((r) => r.module === form.module) || null,
)

const groupesDisponibles = computed(() =>
  groupesPourEnseignantEtModule(
    moduleSelectionne.value,
    groupes.value,
    rattachementSelectionne.value,
    auth.estAdmin,
  ),
)

// Actualisation automatique des groupes quand le module change
watch(
  () => form.module,
  () => {
    const disponibles = groupesDisponibles.value
    if (disponibles.length === 1) {
      form.groupe = disponibles[0].id
    } else if (!disponibles.some((g) => g.id === form.groupe)) {
      form.groupe = ''
    }
  },
)

async function charger() {
  chargement.value = true
  erreur.value = ''
  try {
    const seancesOpts = {
      sort: '-debut',
      expand: 'module,groupe',
    }
    if (!auth.estAdmin) {
      seancesOpts.filter = `enseignant = "${auth.user.id}"`
    }

    const [resSeances, resGroupes, resMods] = await Promise.all([
      pb.collection('seances').getList(1, 100, seancesOpts),
      pb.collection('groupes').getFullList({ sort: 'nom' }),
      auth.estAdmin
        ? pb.collection('modules').getFullList({ sort: 'code' })
        : pb
            .collection('enseignants_modules')
            .getFullList({ filter: `enseignant = "${auth.user.id}"`, expand: 'module' }),
    ])

    seances.value = resSeances.items
    groupes.value = resGroupes
    if (auth.estAdmin) {
      rattachements.value = []
      modulesAutorises.value = resMods
    } else {
      rattachements.value = resMods
      modulesAutorises.value = resMods
        .map((r) => r.expand?.module)
        .filter(Boolean)
        .sort((a, b) => String(a.code || '').localeCompare(String(b.code || ''), 'fr'))
    }
  } catch (err) {
    erreur.value = err.message || 'Impossible de charger les séances.'
  } finally {
    chargement.value = false
  }
}

async function creerSeance() {
  erreur.value = ''
  if (!form.module || !form.groupe) {
    erreur.value = 'Veuillez sélectionner un module et un groupe compatible.'
    return
  }
  if (!groupesDisponibles.value.some((g) => g.id === form.groupe)) {
    erreur.value = 'Le groupe sélectionné est incompatible avec ce module ou non affecté.'
    form.groupe = ''
    return
  }

  const debutIso = new Date(form.debutLocal).toISOString()
  const finIso = new Date(form.finLocal).toISOString()
  if (Number.isNaN(Date.parse(debutIso)) || Number.isNaN(Date.parse(finIso)) || Date.parse(finIso) <= Date.parse(debutIso)) {
    erreur.value = 'La date de fin doit être postérieure à la date de début.'
    return
  }

  creationEnCours.value = true
  try {
    if (form.semaines > 1) {
      await apiRequest('/api/presenceqr/seances/recurrence', {
        method: 'POST',
        body: {
          module: form.module,
          groupe: form.groupe,
          debut: debutIso,
          fin: finIso,
          seuilRetardMin: form.seuilRetardMin,
          semaines: form.semaines,
        },
      })
      toast.push(`${form.semaines} séances créées.`, 'success')
    } else {
      await pb.collection('seances').create({
        module: form.module,
        groupe: form.groupe,
        enseignant: auth.user.id,
        debut: debutIso,
        fin: finIso,
        seuilRetardMin: form.seuilRetardMin,
        statut: 'planifiee',
      })
      toast.push('Séance créée.', 'success')
    }
    afficherForm.value = false
    await charger()
  } catch (err) {
    erreur.value = err.message || 'Erreur lors de la création.'
  } finally {
    creationEnCours.value = false
  }
}

async function ouvrirEtProjeter(s) {
  erreur.value = ''
  try {
    await apiRequest(`/api/presenceqr/seance/${s.id}/ouvrir`, { method: 'POST' })
    await router.push(`/enseignant/seances/${s.id}/direct`)
  } catch (err) {
    erreur.value = err.message || 'Impossible d’ouvrir la séance.'
  }
}

async function cloturer(s) {
  erreur.value = ''
  try {
    await apiRequest(`/api/presenceqr/seance/${s.id}/cloturer`, { method: 'POST' })
    toast.push('Séance clôturée.', 'info')
    await charger()
  } catch (err) {
    erreur.value = err.message || 'Erreur lors de la clôture.'
  }
}

onMounted(charger)
</script>

<style scoped>
.btn-sm {
  min-height: 40px;
  padding: 0.4rem 0.75rem;
  font-size: 0.86rem;
}

.session-row-2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 1rem;
}

.context-module {
  font-size: 0.88rem;
  margin: -0.35rem 0 0.9rem;
}

@media (max-width: 640px) {
  .session-row-2 {
    grid-template-columns: 1fr;
    gap: 0;
  }
}
</style>
