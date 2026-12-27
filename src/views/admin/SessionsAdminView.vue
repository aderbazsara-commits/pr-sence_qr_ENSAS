<template>
  <section>
    <div class="flex-between" style="margin-bottom: 1rem">
      <div>
        <h1 style="margin: 0">Consultation des séances et présences</h1>
        <p class="text-muted" style="margin: 0.25rem 0 0">
          Suivi global des séances par filière, année, option, groupe et enseignant.
        </p>
      </div>
      <router-link to="/enseignant/seances" class="btn btn-primary">
        Créer une séance
      </router-link>
    </div>

    <div v-if="erreur" class="alert alert-error" role="alert">{{ erreur }}</div>

    <div class="card" style="margin-bottom: 1rem">
      <div class="filtres">
        <select v-model="filtreFiliere" class="form-control" aria-label="Filtrer par filière">
          <option value="">Toutes les filières</option>
          <option v-for="f in filieres" :key="f" :value="f">{{ f }}</option>
        </select>

        <select v-model="filtreAnnee" class="form-control" aria-label="Filtrer par année">
          <option value="">Toutes les années</option>
          <option v-for="a in annees" :key="a" :value="String(a)">{{ libelleAnnee(a) }}</option>
        </select>

        <select v-model="filtreOption" class="form-control" aria-label="Filtrer par option">
          <option value="">Toutes les options</option>
          <option v-for="o in options" :key="o" :value="o">{{ libelleOption(o) }}</option>
          <option :value="AUCUNE">Sans option</option>
        </select>

        <select v-model="filtreGroupe" class="form-control" aria-label="Filtrer par groupe">
          <option value="">Tous les groupes</option>
          <option v-for="g in groupesFiltresSelect" :key="g.id" :value="g.id">{{ g.nom }}</option>
        </select>

        <select v-model="filtreEnseignant" class="form-control" aria-label="Filtrer par enseignant">
          <option value="">Tous les enseignants</option>
          <option v-for="e in enseignants" :key="e.id" :value="e.id">{{ e.nom }}</option>
        </select>

        <select v-model="filtreStatut" class="form-control" aria-label="Filtrer par statut">
          <option value="">Tous les statuts</option>
          <option value="planifiee">Planifiée</option>
          <option value="ouverte">Ouverte</option>
          <option value="close">Close</option>
        </select>

        <button v-if="filtresActifs" type="button" class="btn-secondary" @click="reinitialiser">
          Réinitialiser
        </button>
      </div>
    </div>

    <div class="card">
      <div v-if="chargement" class="text-muted">Chargement des séances...</div>
      <div v-else-if="seancesFiltrees.length === 0" class="text-muted">
        Aucune séance ne correspond aux critères.
      </div>
      <template v-else>
        <p class="text-muted" style="margin-top: 0">{{ seancesFiltrees.length }} séance(s)</p>
        <div class="table-responsive">
          <table>
            <thead>
              <tr>
                <th>Horaires</th>
                <th>Module</th>
                <th>Groupe</th>
                <th>Enseignant</th>
                <th>Présences</th>
                <th>Statut</th>
                <th>Consultation</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="s in seancesFiltrees" :key="s.id">
                <td>{{ formatDateHeure(s.debut) }} → {{ formatHeure(s.fin) }}</td>
                <td>
                  <strong class="mono">{{ s.expand?.module?.code || '—' }}</strong>
                  <div class="text-muted" style="font-size: 0.84rem">
                    {{ s.expand?.module?.intitule }}
                  </div>
                </td>
                <td>
                  <strong>{{ s.expand?.groupe?.nom || '—' }}</strong>
                  <span
                    v-if="s.expand?.groupe?.option"
                    class="badge badge-info"
                    style="margin-left: 0.35rem"
                  >
                    {{ s.expand.groupe.option }}
                  </span>
                </td>
                <td>{{ s.expand?.enseignant?.nom || '—' }}</td>
                <td>
                  <span class="badge badge-neutral">{{ presencesParSeance.get(s.id) || 0 }}</span>
                </td>
                <td>
                  <span v-if="s.statut === 'ouverte'" class="badge badge-success">Ouverte</span>
                  <span v-else-if="s.statut === 'planifiee'" class="badge badge-info">Planifiée</span>
                  <span v-else class="badge badge-neutral">Close</span>
                </td>
                <td>
                  <div class="flex-wrap">
                    <router-link
                      :to="`/enseignant/seances/${s.id}/feuille`"
                      class="btn btn-secondary btn-sm"
                    >
                      Feuille & présences
                    </router-link>
                    <router-link
                      v-if="s.statut === 'ouverte'"
                      :to="`/enseignant/seances/${s.id}/direct`"
                      class="btn btn-primary btn-sm"
                    >
                      Direct
                    </router-link>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </template>
    </div>
  </section>
</template>

<script setup>
import { computed, onMounted, ref } from 'vue'
import { pb } from '@/lib/pb.js'
import { formatDateHeure, formatHeure } from '@/lib/format.js'
import { AUCUNE, libelleAnnee } from '@/logic/utilisateurs.js'
import { extraireAnnees, extraireFilieres, extraireOptions, libelleOption } from '@/logic/referentiel.js'

const seances = ref([])
const groupes = ref([])
const modules = ref([])
const enseignants = ref([])
const presences = ref([])
const chargement = ref(true)
const erreur = ref('')

const filtreFiliere = ref('')
const filtreAnnee = ref('')
const filtreOption = ref('')
const filtreGroupe = ref('')
const filtreEnseignant = ref('')
const filtreStatut = ref('')

const filieres = computed(() => extraireFilieres(groupes.value, modules.value))
const annees = computed(() => extraireAnnees(groupes.value, modules.value))
const options = computed(() => extraireOptions(groupes.value, modules.value))

const groupesFiltresSelect = computed(() =>
  groupes.value
    .filter((g) => !filtreFiliere.value || g.filiere === filtreFiliere.value)
    .filter((g) => !filtreAnnee.value || String(g.annee) === filtreAnnee.value)
    .filter((g) => {
      if (!filtreOption.value) return true
      if (filtreOption.value === AUCUNE) return !g.option
      return g.option === filtreOption.value
    })
    .sort((a, b) => a.nom.localeCompare(b.nom, 'fr')),
)

const presencesParSeance = computed(() => {
  const map = new Map()
  for (const p of presences.value) {
    map.set(p.seance, (map.get(p.seance) || 0) + 1)
  }
  return map
})

const seancesFiltrees = computed(() =>
  seances.value.filter((s) => {
    const grp = s.expand?.groupe
    const mod = s.expand?.module
    const fil = grp?.filiere || mod?.filiere || ''
    const an = grp?.annee || mod?.annee || ''
    const opt = grp?.option || mod?.option || ''

    if (filtreFiliere.value && fil !== filtreFiliere.value) return false
    if (filtreAnnee.value && String(an) !== filtreAnnee.value) return false
    if (filtreOption.value === AUCUNE && opt) return false
    if (filtreOption.value && filtreOption.value !== AUCUNE && opt !== filtreOption.value) return false
    if (filtreGroupe.value && s.groupe !== filtreGroupe.value) return false
    if (filtreEnseignant.value && s.enseignant !== filtreEnseignant.value) return false
    if (filtreStatut.value && s.statut !== filtreStatut.value) return false
    return true
  }),
)

const filtresActifs = computed(() =>
  Boolean(
    filtreFiliere.value ||
      filtreAnnee.value ||
      filtreOption.value ||
      filtreGroupe.value ||
      filtreEnseignant.value ||
      filtreStatut.value,
  ),
)

function reinitialiser() {
  filtreFiliere.value = ''
  filtreAnnee.value = ''
  filtreOption.value = ''
  filtreGroupe.value = ''
  filtreEnseignant.value = ''
  filtreStatut.value = ''
}

onMounted(async () => {
  chargement.value = true
  erreur.value = ''
  try {
    const [resSeances, resGroupes, resModules, resEns, resPres] = await Promise.all([
      pb.collection('seances').getFullList({
        sort: '-debut',
        expand: 'module,groupe,enseignant',
      }),
      pb.collection('groupes').getFullList({ sort: 'nom' }),
      pb.collection('modules').getFullList({ sort: 'code' }),
      pb.collection('users').getFullList({ filter: "role = 'enseignant'", sort: 'nom' }),
      pb.collection('presences').getFullList({ fields: 'id,seance' }),
    ])
    seances.value = resSeances
    groupes.value = resGroupes
    modules.value = resModules
    enseignants.value = resEns
    presences.value = resPres
  } catch (err) {
    erreur.value = err.message || 'Impossible de charger les séances.'
  } finally {
    chargement.value = false
  }
})
</script>

<style scoped>
.filtres {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 170px), 1fr));
  gap: 0.5rem;
  align-items: center;
}

.btn-sm {
  min-height: 36px;
  padding: 0.35rem 0.7rem;
  font-size: 0.85rem;
}
</style>
